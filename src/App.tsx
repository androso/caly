import { useState } from "react";
import { CalendarGrid } from "./components/CalendarGrid";
import { EventInspector } from "./components/EventInspector";
import { SharedEventCreator } from "./components/SharedEventCreator";
import { SharedEventPage } from "./components/SharedEventPage";
import {
  addDays,
  dateAtMinutes,
  formatTimezoneName,
  formatWeekRange,
  isSameLocalDate,
  localDateKey,
  minutesSinceLocalMidnight,
  startOfWeek
} from "./domain/time";
import type { CalendarEvent } from "./domain/types";

const FALLBACK_TIMEZONE = "UTC";

export default function App() {
  const sharedRoute = getSharedRoute(window.location.pathname);
  if (sharedRoute) {
    return <SharedEventPage mode={sharedRoute.mode} token={sharedRoute.token} />;
  }

  const organizerTimezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_TIMEZONE;
  const weekStart = startOfWeek(new Date());
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);

  return (
    <main className="app-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Caly timezone planner</p>
          <h1>Create an event link and let everyone answer in their timezone.</h1>
        </div>
        <div className="week-pill">
          <span>{formatTimezoneName(organizerTimezone)}</span>
          <strong>{formatWeekRange(weekStart)}</strong>
        </div>
      </section>

      <section className="workspace">
        <CalendarGrid
          activeEventId={selectedEvent?.id ?? null}
          events={selectedEvent ? [selectedEvent] : []}
          onCreateEvent={(dayIndex, startMinute, endMinute) =>
            setSelectedEvent(createDraftEvent(weekStart, dayIndex, startMinute, endMinute))
          }
          onDeleteEvent={() => setSelectedEvent(null)}
          onSelectEvent={() => undefined}
          onUpdateEvent={setSelectedEvent}
          weekStart={weekStart}
        />
        <aside className="inspector">
          <EventInspector
            event={selectedEvent}
            coverage={[]}
            onDeleteEvent={() => setSelectedEvent(null)}
            onUpdateEvent={setSelectedEvent}
            organizerTimezone={organizerTimezone}
          />
          {selectedEvent ? (
            <SharedEventCreator
              initialDurationMinutes={getEventDurationMinutes(selectedEvent)}
              initialTargetDate={getEventTargetDate(selectedEvent)}
              initialTitle={selectedEvent.title}
              plannerTimezone={organizerTimezone}
            />
          ) : null}
        </aside>
      </section>
    </main>
  );
}

function getSharedRoute(pathname: string):
  | { mode: "invite" | "admin"; token: string }
  | null {
  const [, mode, token] = pathname.match(/^\/(event|admin)\/([^/]+)$/) ?? [];
  if (!mode || !token) {
    return null;
  }

  return {
    mode: mode === "admin" ? "admin" : "invite",
    token
  };
}

function createDraftEvent(
  weekStart: Date,
  dayIndex: number,
  startMinute: number,
  endMinute: number
): CalendarEvent {
  const day = addDays(weekStart, dayIndex);
  const start = dateAtMinutes(day, startMinute);
  const end = dateAtMinutes(day, endMinute);
  const now = new Date().toISOString();

  return {
    id: "draft-shared-event",
    title: "Planning session",
    startUtc: start.toISOString(),
    endUtc: end.toISOString(),
    createdAt: now,
    updatedAt: now
  };
}

function getEventTargetDate(event: CalendarEvent | null): string | undefined {
  return event ? localDateKey(new Date(event.startUtc)) : undefined;
}

function getEventDurationMinutes(event: CalendarEvent | null): number | undefined {
  if (!event) {
    return undefined;
  }

  const start = new Date(event.startUtc);
  const end = new Date(event.endUtc);
  if (!isSameLocalDate(start, end)) {
    return undefined;
  }

  return Math.max(15, minutesSinceLocalMidnight(end) - minutesSinceLocalMidnight(start));
}
