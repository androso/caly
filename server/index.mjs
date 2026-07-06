import crypto from "node:crypto";
import http from "node:http";
import { URL } from "node:url";
import pg from "pg";

const { Pool } = pg;
const PORT = Number(process.env.API_PORT ?? 5174);
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://caly:caly@localhost:5432/caly";

const pool = new Pool({ connectionString: DATABASE_URL });

// Idle clients in the pool can emit errors (e.g. the database dropping the
// connection). Without a listener pg escalates these to an uncaught exception
// that crashes the process, so surface them explicitly instead.
pool.on("error", (error) => {
  console.error("Unexpected error on idle PostgreSQL client", error);
});

const server = http.createServer(async (request, response) => {
  try {
    await route(request, response);
  } catch (error) {
    if (error?.status) {
      sendJson(response, error.status, { error: error.message });
      return;
    }

    console.error(error);
    sendJson(response, 500, { error: "Internal server error" });
  }
});

server.listen(PORT, () => {
  console.log(`Caly API listening on http://localhost:${PORT}`);
});

server.on("error", (error) => {
  console.error("Caly API server error", error);
  process.exit(1);
});

async function route(request, response) {
  const url = new URL(request.url ?? "/", `http://${request.headers.host}`);

  if (request.method === "GET" && url.pathname === "/api/health") {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/events") {
    const body = await readJson(request);
    const event = await createEvent(body);
    sendJson(response, 201, serializeEventLinks(event));
    return;
  }

  const publicEventMatch = url.pathname.match(/^\/api\/events\/([^/]+)$/);
  if (request.method === "GET" && publicEventMatch) {
    const event = await getEventByShareToken(publicEventMatch[1]);
    if (!event) {
      sendJson(response, 404, { error: "Event not found" });
      return;
    }

    sendJson(response, 200, { event: serializePublicEvent(event) });
    return;
  }

  const responseMatch = url.pathname.match(/^\/api\/events\/([^/]+)\/responses$/);
  if (request.method === "POST" && responseMatch) {
    const event = await getEventByShareToken(responseMatch[1]);
    if (!event) {
      sendJson(response, 404, { error: "Event not found" });
      return;
    }

    const body = await readJson(request);
    const savedResponse = await saveAvailabilityResponse(event.id, body);
    sendJson(response, 200, { response: serializeResponse(savedResponse) });
    return;
  }

  const adminMatch = url.pathname.match(/^\/api\/admin\/events\/([^/]+)$/);
  if (request.method === "GET" && adminMatch) {
    const adminEvent = await getAdminEvent(adminMatch[1]);
    if (!adminEvent) {
      sendJson(response, 404, { error: "Event not found" });
      return;
    }

    sendJson(response, 200, {
      event: serializeAdminEvent(adminEvent.event),
      responses: adminEvent.responses.map(serializeResponse)
    });
    return;
  }

  sendJson(response, 404, { error: "Not found" });
}

async function createEvent(body) {
  const title = cleanText(body.title, "Untitled event");
  const targetDate = cleanDate(body.targetDate);
  const durationMinutes = cleanDuration(body.durationMinutes);
  const plannerTimezone = cleanText(body.plannerTimezone, "UTC");
  const shareToken = createToken();
  const adminToken = createToken();

  const result = await pool.query(
    `INSERT INTO events (
      title,
      target_date,
      duration_minutes,
      planner_timezone,
      share_token,
      admin_token
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *`,
    [title, targetDate, durationMinutes, plannerTimezone, shareToken, adminToken]
  );

  return result.rows[0];
}

async function getEventByShareToken(shareToken) {
  const result = await pool.query("SELECT * FROM events WHERE share_token = $1", [
    shareToken
  ]);
  return result.rows[0] ?? null;
}

async function getAdminEvent(adminToken) {
  const eventResult = await pool.query("SELECT * FROM events WHERE admin_token = $1", [
    adminToken
  ]);
  const event = eventResult.rows[0] ?? null;
  if (!event) {
    return null;
  }

  const responseResult = await pool.query(
    `SELECT * FROM availability_responses
     WHERE event_id = $1
     ORDER BY created_at ASC`,
    [event.id]
  );

  return {
    event,
    responses: responseResult.rows
  };
}

async function saveAvailabilityResponse(eventId, body) {
  const participantName = cleanText(body.participantName, "");
  const timezone = cleanText(body.timezone, "UTC");
  const ranges = Array.isArray(body.ranges) ? body.ranges.map(cleanRange).filter(Boolean) : [];

  if (!participantName) {
    throw httpError(400, "Participant name is required");
  }

  if (ranges.length === 0) {
    throw httpError(400, "At least one availability range is required");
  }

  const result = await pool.query(
    `INSERT INTO availability_responses (
      event_id,
      participant_name,
      timezone,
      availability_ranges_json
    )
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (event_id, participant_name)
    DO UPDATE SET
      timezone = EXCLUDED.timezone,
      availability_ranges_json = EXCLUDED.availability_ranges_json,
      updated_at = now()
    RETURNING *`,
    [eventId, participantName, timezone, JSON.stringify(ranges)]
  );

  return result.rows[0];
}

function cleanRange(range) {
  const startMinute = Number(range?.startMinute);
  const endMinute = Number(range?.endMinute);
  if (
    !Number.isInteger(startMinute) ||
    !Number.isInteger(endMinute) ||
    startMinute < 0 ||
    endMinute > 1440 ||
    endMinute <= startMinute
  ) {
    return null;
  }

  return { startMinute, endMinute };
}

function serializeEventLinks(event) {
  return {
    event: serializeAdminEvent(event),
    inviteUrl: `/event/${event.share_token}`,
    adminUrl: `/admin/${event.admin_token}`
  };
}

function serializePublicEvent(event) {
  return {
    id: event.id,
    title: event.title,
    targetDate: toDateKey(event.target_date),
    durationMinutes: event.duration_minutes,
    plannerTimezone: event.planner_timezone,
    shareToken: event.share_token,
    createdAt: event.created_at,
    updatedAt: event.updated_at
  };
}

function serializeAdminEvent(event) {
  return {
    ...serializePublicEvent(event),
    adminToken: event.admin_token
  };
}

function serializeResponse(response) {
  return {
    id: response.id,
    participantName: response.participant_name,
    timezone: response.timezone,
    ranges: response.availability_ranges_json,
    createdAt: response.created_at,
    updatedAt: response.updated_at
  };
}

function toDateKey(value) {
  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  return value.toISOString().slice(0, 10);
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw httpError(400, "Request body must be valid JSON");
  }
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(payload));
}

function cleanText(value, fallback) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function cleanDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw httpError(400, "targetDate must be YYYY-MM-DD");
  }

  return value;
}

function cleanDuration(value) {
  const duration = Number(value);
  if (!Number.isInteger(duration) || duration < 15 || duration > 1440) {
    throw httpError(400, "durationMinutes must be between 15 and 1440");
  }

  return duration;
}

function createToken() {
  return crypto.randomBytes(18).toString("base64url");
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

async function shutdown() {
  server.close(async () => {
    try {
      await pool.end();
    } catch (error) {
      console.error("Error closing PostgreSQL pool", error);
      process.exit(1);
    }

    process.exit(0);
  });
}
