import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { CalendarEvent } from "../domain/types";

const STORAGE_KEY = "caly.events.v1";
const LEGACY_STORAGE_KEY = "caly.candidates.v1";

export function useEvents(): [CalendarEvent[], Dispatch<SetStateAction<CalendarEvent[]>>] {
  const [events, setEvents] = useState<CalendarEvent[]>(() => readStoredEvents());

  useEffect(() => {
    writeStoredEvents(events);
  }, [events]);

  return [events, setEvents];
}

function readStoredEvents(): CalendarEvent[] {
  if (typeof window === "undefined") {
    return [];
  }

  const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(isCalendarEvent);
  } catch {
    return [];
  }
}

function writeStoredEvents(events: CalendarEvent[]) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

function isCalendarEvent(value: unknown): value is CalendarEvent {
  if (!value || typeof value !== "object") {
    return false;
  }

  const event = value as Record<string, unknown>;
  return (
    typeof event.id === "string" &&
    typeof event.title === "string" &&
    typeof event.startUtc === "string" &&
    typeof event.endUtc === "string" &&
    typeof event.createdAt === "string" &&
    typeof event.updatedAt === "string"
  );
}
