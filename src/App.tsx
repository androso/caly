import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { CalendarGrid } from "./components/CalendarGrid";
import { EventInspector } from "./components/EventInspector";
import { PARTICIPANTS } from "./domain/participants";
import {
  addDays,
  dateAtMinutes,
  formatWeekRange,
  getCoverageForParticipants,
  isSameLocalDate,
  startOfWeek
} from "./domain/time";
import type { CalendarEvent } from "./domain/types";
import { useEvents } from "./hooks/useEvents";

const FALLBACK_TIMEZONE = "UTC";

export default function App() {
  const weekStart = startOfWeek(new Date());
  const organizerTimezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_TIMEZONE;
  const [events, setEvents] = useEvents();
  const visibleEvents = events.filter((event) =>
    isEventInCurrentWeek(event, weekStart)
  );
  const [activeEventId, setActiveEventId] = useActiveEventId(visibleEvents);
  const activeEvent =
    events.find((event) => event.id === activeEventId) ?? null;
  const coverage = activeEvent
    ? getCoverageForParticipants(activeEvent, PARTICIPANTS)
    : [];

  function createEvent(dayIndex: number, startMinute: number, endMinute: number) {
    const day = addDays(weekStart, dayIndex);
    const start = dateAtMinutes(day, startMinute);
    const end = dateAtMinutes(day, endMinute);
    const now = new Date().toISOString();
    const event: CalendarEvent = {
      id: createId(),
      title: "Event title",
      startUtc: start.toISOString(),
      endUtc: end.toISOString(),
      createdAt: now,
      updatedAt: now
    };

    setEvents((current) => [event, ...current]);
    setActiveEventId(event.id);
  }

  function updateEvent(updatedEvent: CalendarEvent) {
    setEvents((current) =>
      current.map((event) =>
        event.id === updatedEvent.id ? updatedEvent : event
      )
    );
  }

  function deleteEvent(eventId: string) {
    setEvents((current) => current.filter((event) => event.id !== eventId));
    setActiveEventId(null);
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Caly timezone planner</p>
          <h1>Pick a time that actually works across continents.</h1>
        </div>
        <div className="week-pill">
          <span>Current week</span>
          <strong>{formatWeekRange(weekStart)}</strong>
        </div>
      </section>

      <section className="workspace">
        <CalendarGrid
          activeEventId={activeEventId}
          events={visibleEvents}
          onCreateEvent={createEvent}
          onDeleteEvent={deleteEvent}
          onSelectEvent={setActiveEventId}
          onUpdateEvent={updateEvent}
          weekStart={weekStart}
        />
        <EventInspector
          event={activeEvent}
          coverage={coverage}
          onDeleteEvent={deleteEvent}
          onUpdateEvent={updateEvent}
          organizerTimezone={organizerTimezone}
        />
      </section>
    </main>
  );
}

function useActiveEventId(events: CalendarEvent[]): [
  string | null,
  Dispatch<SetStateAction<string | null>>
] {
  const [activeEventId, setActiveEventId] = useState<string | null>(
    events[0]?.id ?? null
  );

  useEffect(() => {
    if (activeEventId && events.some((event) => event.id === activeEventId)) {
      return;
    }

    setActiveEventId(events[0]?.id ?? null);
  }, [activeEventId, events]);

  return [activeEventId, setActiveEventId];
}

function isEventInCurrentWeek(event: CalendarEvent, weekStart: Date): boolean {
  const start = new Date(event.startUtc);
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)).some((day) =>
    isSameLocalDate(start, day)
  );
}

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `event-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
