import { useEffect, useMemo, useState } from "react";
import {
  getAdminSharedEvent,
  getPublicSharedEvent,
  saveAvailabilityResponse
} from "../api/sharedEvents";
import {
  findBestTimeSuggestion,
  formatZonedDateTime
} from "../domain/sharedScheduling";
import { formatClockFromMinutes, formatTimezoneName } from "../domain/time";
import type {
  AvailabilityRange,
  AvailabilityResponse,
  BestTimeSuggestion,
  SharedEvent
} from "../domain/types";

const FALLBACK_TIMEZONE = "UTC";
const SLOT_MINUTES = 15;
const MINUTES_PER_DAY = 24 * 60;
const AVAILABILITY_SLOTS = Array.from(
  { length: MINUTES_PER_DAY / SLOT_MINUTES },
  (_, index) => index * SLOT_MINUTES
);

type SharedEventPageProps = {
  mode: "invite" | "admin";
  token: string;
};

export function SharedEventPage({ mode, token }: SharedEventPageProps) {
  const timezone = useMemo(() => detectTimezone(), []);
  const [event, setEvent] = useState<SharedEvent | null>(null);
  const [responses, setResponses] = useState<AvailabilityResponse[]>([]);
  const [participantName, setParticipantName] = useState("");
  const [selectedSlots, setSelectedSlots] = useState<Set<number>>(
    () => new Set(AVAILABILITY_SLOTS.filter((minute) => minute >= 9 * 60 && minute < 17 * 60))
  );
  const [paintMode, setPaintMode] = useState<"available" | "unavailable" | null>(null);
  const [status, setStatus] = useState("Loading...");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        if (mode === "admin") {
          const payload = await getAdminSharedEvent(token);
          if (!cancelled) {
            setEvent(payload.event);
            setResponses(payload.responses);
            setStatus("");
          }
          return;
        }

        const payload = await getPublicSharedEvent(token);
        if (!cancelled) {
          setEvent(payload);
          setStatus("");
        }
      } catch (error) {
        if (!cancelled) {
          setStatus(error instanceof Error ? error.message : "Event not found.");
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [mode, token]);

  useEffect(() => {
    if (!paintMode) {
      return;
    }

    function stopPainting() {
      setPaintMode(null);
    }

    window.addEventListener("pointerup", stopPainting);
    window.addEventListener("pointercancel", stopPainting);

    return () => {
      window.removeEventListener("pointerup", stopPainting);
      window.removeEventListener("pointercancel", stopPainting);
    };
  }, [paintMode]);

  async function submitResponse(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const ranges = selectedSlotsToRanges(selectedSlots);

    if (ranges.length === 0) {
      setStatus("Choose at least one available time.");
      return;
    }

    setStatus("Saving availability...");

    try {
      await saveAvailabilityResponse(token, {
        participantName,
        timezone,
        ranges
      });
      setStatus("Availability saved.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save availability.");
    }
  }

  function paintSlot(minute: number, mode = paintMode) {
    if (!mode) {
      return;
    }

    setSelectedSlots((current) => {
      const next = new Set(current);
      if (mode === "available") {
        next.add(minute);
      } else {
        next.delete(minute);
      }
      return next;
    });
  }

  function startPainting(minute: number, event: React.PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    const mode = selectedSlots.has(minute) ? "unavailable" : "available";
    setPaintMode(mode);
    paintSlot(minute, mode);
  }

  function selectWorkday() {
    setSelectedSlots(
      new Set(AVAILABILITY_SLOTS.filter((minute) => minute >= 9 * 60 && minute < 17 * 60))
    );
  }

  function clearAvailability() {
    setSelectedSlots(new Set());
  }

  const suggestion =
    event && mode === "admin" ? findBestTimeSuggestion(event, responses) : null;

  if (!event) {
    return (
      <main className="shared-page">
        <section className="shared-panel">
          <p className="eyebrow">Shared event</p>
          <h1>{status || "Loading event..."}</h1>
        </section>
      </main>
    );
  }

  return (
    <main className="shared-page">
      <section className={`shared-panel shared-panel-${mode}`}>
        <p className="eyebrow">{mode === "admin" ? "Planner view" : "Invite link"}</p>
        <h1>{event.title}</h1>
        <p className="shared-meta">
          {event.targetDate} - {event.durationMinutes}m - Planner timezone{" "}
          {formatTimezoneName(event.plannerTimezone)}
        </p>

        {mode === "admin" ? (
          <PlannerResponses
            event={event}
            responses={responses}
            suggestion={suggestion}
          />
        ) : (
          <form className="availability-form" onSubmit={submitResponse}>
            <label>
              <span>Your name</span>
              <input
                aria-label="Your name"
                onChange={(event) => setParticipantName(event.target.value)}
                required
                value={participantName}
              />
            </label>

            <p className="shared-meta">
              Timezone detected as {formatTimezoneName(timezone)}.
            </p>

            <AvailabilityCalendar
              event={event}
              onStartPainting={startPainting}
              onPaintSlot={paintSlot}
              selectedSlots={selectedSlots}
            />

            <div className="shared-actions">
              <button onClick={selectWorkday} type="button">
                Select 9-5
              </button>
              <button onClick={clearAvailability} type="button">
                Clear
              </button>
              <button type="submit">Submit availability</button>
            </div>
          </form>
        )}

        {status ? <p className="shared-status">{status}</p> : null}
      </section>
    </main>
  );
}

function AvailabilityCalendar({
  event,
  onPaintSlot,
  onStartPainting,
  selectedSlots
}: {
  event: SharedEvent;
  onPaintSlot: (minute: number) => void;
  onStartPainting: (
    minute: number,
    event: React.PointerEvent<HTMLButtonElement>
  ) => void;
  selectedSlots: Set<number>;
}) {
  const selectedRanges = selectedSlotsToRanges(selectedSlots);

  return (
    <div className="availability-calendar">
      <div className="availability-calendar-header">
        <div>
          <span>Availability for</span>
          <strong>{formatEventDate(event.targetDate)}</strong>
        </div>
        <small>
          {selectedRanges.length > 0
            ? selectedRanges
                .map(
                  (range) =>
                    `${formatClockFromMinutes(range.startMinute)}-${formatClockFromMinutes(
                      range.endMinute
                    )}`
                )
                .join(", ")
            : "No availability selected"}
        </small>
      </div>

      <div className="availability-calendar-body">
        <div className="availability-hour-gutter" aria-hidden="true">
          {Array.from({ length: 25 }, (_, hour) => (
            <span key={hour} style={{ top: `${(hour / 24) * 100}%` }}>
              {String(hour).padStart(2, "0")}:00
            </span>
          ))}
        </div>
        <div
          aria-label="Choose your available times"
          className="availability-day-grid"
          role="grid"
        >
          {AVAILABILITY_SLOTS.map((minute) => {
            const selected = selectedSlots.has(minute);
            return (
              <button
                aria-label={`${selected ? "Available" : "Unavailable"} at ${formatClockFromMinutes(
                  minute
                )}`}
                aria-pressed={selected}
                className={selected ? "availability-slot selected" : "availability-slot"}
                key={minute}
                onClick={(event) => event.preventDefault()}
                onPointerDown={(pointerEvent) => onStartPainting(minute, pointerEvent)}
                onPointerEnter={() => onPaintSlot(minute)}
                role="gridcell"
                style={{
                  gridRow: `${minute / SLOT_MINUTES + 1} / span 1`
                }}
                type="button"
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PlannerResponses({
  event,
  responses,
  suggestion
}: {
  event: SharedEvent;
  responses: AvailabilityResponse[];
  suggestion: BestTimeSuggestion | null;
}) {
  return (
    <div className="planner-responses">
      <div className="suggestion-card">
        <span>Best suggestion</span>
        {suggestion ? (
          <>
            <strong>
              {formatZonedDateTime(suggestion.startUtc, event.plannerTimezone)} -{" "}
              {formatZonedDateTime(suggestion.endUtc, event.plannerTimezone)}
            </strong>
            <small>
              {suggestion.availableCount}/{suggestion.participantCount} available
            </small>
          </>
        ) : (
          <strong>No responses yet</strong>
        )}
      </div>

      <div className="response-list">
        {responses.map((response) => (
          <div className="response-row" key={response.id}>
            <strong>{response.participantName}</strong>
            <span>{formatTimezoneName(response.timezone)}</span>
            <small>
              {response.ranges
                .map(
                  (range) =>
                    `${formatClockFromMinutes(range.startMinute)}-${formatClockFromMinutes(
                      range.endMinute
                    )}`
                )
                .join(", ")}
            </small>
          </div>
        ))}
      </div>
    </div>
  );
}

function detectTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_TIMEZONE;
}

function selectedSlotsToRanges(selectedSlots: Set<number>): AvailabilityRange[] {
  const sortedSlots = Array.from(selectedSlots).sort((a, b) => a - b);
  const ranges: AvailabilityRange[] = [];

  for (const minute of sortedSlots) {
    const lastRange = ranges[ranges.length - 1];
    if (lastRange && lastRange.endMinute === minute) {
      lastRange.endMinute = minute + SLOT_MINUTES;
      continue;
    }

    ranges.push({ startMinute: minute, endMinute: minute + SLOT_MINUTES });
  }

  return ranges;
}

function formatEventDate(dateKey: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric"
  }).format(new Date(`${dateKey}T00:00:00`));
}
