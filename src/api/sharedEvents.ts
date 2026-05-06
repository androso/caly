import type {
  AvailabilityRange,
  AvailabilityResponse,
  SharedEvent
} from "../domain/types";

export type CreatedSharedEvent = {
  event: SharedEvent;
  inviteUrl: string;
  adminUrl: string;
};

export async function createSharedEvent(input: {
  title: string;
  targetDate: string;
  durationMinutes: number;
  plannerTimezone: string;
}): Promise<CreatedSharedEvent> {
  return requestJson("/api/events", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function getPublicSharedEvent(shareToken: string): Promise<SharedEvent> {
  const payload = await requestJson<{ event: SharedEvent }>(`/api/events/${shareToken}`);
  return payload.event;
}

export async function getAdminSharedEvent(adminToken: string): Promise<{
  event: SharedEvent;
  responses: AvailabilityResponse[];
}> {
  return requestJson(`/api/admin/events/${adminToken}`);
}

export async function saveAvailabilityResponse(
  shareToken: string,
  input: {
    participantName: string;
    timezone: string;
    ranges: AvailabilityRange[];
  }
): Promise<AvailabilityResponse> {
  const payload = await requestJson<{ response: AvailabilityResponse }>(
    `/api/events/${shareToken}/responses`,
    {
      method: "POST",
      body: JSON.stringify(input)
    }
  );
  return payload.response;
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...init.headers
    }
  });

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => null);
    throw new Error(errorPayload?.error ?? `Request failed with ${response.status}`);
  }

  return response.json();
}
