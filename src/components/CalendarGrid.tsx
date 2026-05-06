import { useEffect, useRef, useState } from "react";
import {
  addDays,
  dateAtMinutes,
  formatClockFromMinutes,
  formatDayHeader,
  formatLocalClock,
  isSameLocalDate,
  minutesSinceLocalMidnight,
  normalizeMinuteRange,
  snapMinutes
} from "../domain/time";
import type { CalendarEvent } from "../domain/types";

type DragRange = {
  dayIndex: number;
  anchorMinute: number;
  currentMinute: number;
};

type ResizeEdge = "start" | "end";

type ResizeRange = {
  event: CalendarEvent;
  dayIndex: number;
  edge: ResizeEdge;
  startMinute: number;
  endMinute: number;
};

type MoveRange = {
  event: CalendarEvent;
  dayIndex: number;
  startMinute: number;
  endMinute: number;
  grabOffsetMinute: number;
  hasMoved: boolean;
};

type ContextMenuState = {
  event: CalendarEvent;
  x: number;
  y: number;
};

type RenderedRange = {
  startMinute: number;
  endMinute: number;
};

type CalendarGridProps = {
  weekStart: Date;
  events: CalendarEvent[];
  activeEventId: string | null;
  onCreateEvent: (dayIndex: number, startMinute: number, endMinute: number) => void;
  onSelectEvent: (eventId: string) => void;
  onUpdateEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (eventId: string) => void;
};

const DAY_COUNT = 7;
const HOUR_MARKS = Array.from({ length: 13 }, (_, index) => index * 2);
const MINUTES_PER_DAY = 24 * 60;
const MIN_EVENT_MINUTES = 15;

export function CalendarGrid({
  weekStart,
  events,
  activeEventId,
  onCreateEvent,
  onSelectEvent,
  onUpdateEvent,
  onDeleteEvent
}: CalendarGridProps) {
  const [dragRange, setDragRange] = useState<DragRange | null>(null);
  const [resizeRange, setResizeRange] = useState<ResizeRange | null>(null);
  const [moveRange, setMoveRange] = useState<MoveRange | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const suppressNextClickRef = useRef(false);
  const days = Array.from({ length: DAY_COUNT }, (_, index) => addDays(weekStart, index));

  useEffect(() => {
    if (!contextMenu) {
      return;
    }

    function closeContextMenu() {
      setContextMenu(null);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setContextMenu(null);
      }
    }

    window.addEventListener("pointerdown", closeContextMenu);
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      window.removeEventListener("pointerdown", closeContextMenu);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [contextMenu]);

  function handlePointerDown(dayIndex: number, event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) {
      return;
    }

    const minute = pointerMinute(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragRange({ dayIndex, anchorMinute: minute, currentMinute: minute });
  }

  function handlePointerMove(dayIndex: number, event: React.PointerEvent<HTMLDivElement>) {
    if (!dragRange || dragRange.dayIndex !== dayIndex) {
      return;
    }

    setDragRange({
      ...dragRange,
      currentMinute: pointerMinute(event)
    });
  }

  function handlePointerUp(dayIndex: number, event: React.PointerEvent<HTMLDivElement>) {
    if (!dragRange || dragRange.dayIndex !== dayIndex) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const range = normalizeMinuteRange(dragRange.anchorMinute, pointerMinute(event));
    setDragRange(null);
    onCreateEvent(dayIndex, range.startMinute, range.endMinute);
  }

  function handlePointerCancel() {
    setDragRange(null);
  }

  function handleResizePointerDown(
    edge: ResizeEdge,
    dayIndex: number,
    calendarEvent: CalendarEvent,
    range: RenderedRange,
    event: React.PointerEvent<HTMLElement>
  ) {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    onSelectEvent(calendarEvent.id);
    setResizeRange({
      event: calendarEvent,
      dayIndex,
      edge,
      startMinute: range.startMinute,
      endMinute: range.endMinute
    });
  }

  function handleResizePointerMove(event: React.PointerEvent<HTMLElement>) {
    if (!resizeRange) {
      return;
    }

    const dayElement = event.currentTarget.closest<HTMLDivElement>(".calendar-day");
    if (!dayElement) {
      return;
    }

    const minute = pointerMinuteFromElement(event, dayElement);
    setResizeRange((current) => {
      if (!current) {
        return null;
      }

      if (current.edge === "start") {
        return {
          ...current,
          startMinute: Math.min(minute, current.endMinute - MIN_EVENT_MINUTES)
        };
      }

      return {
        ...current,
        endMinute: Math.max(minute, current.startMinute + MIN_EVENT_MINUTES)
      };
    });
  }

  function handleResizePointerUp(event: React.PointerEvent<HTMLElement>) {
    if (!resizeRange) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const day = days[resizeRange.dayIndex];
    const start = dateAtMinutes(day, resizeRange.startMinute);
    const end = dateAtMinutes(day, resizeRange.endMinute);
    onUpdateEvent({
      ...resizeRange.event,
      startUtc: start.toISOString(),
      endUtc: end.toISOString(),
      updatedAt: new Date().toISOString()
    });
    setResizeRange(null);
  }

  function handleResizePointerCancel() {
    setResizeRange(null);
  }

  function handleEventPointerDown(
    dayIndex: number,
    calendarEvent: CalendarEvent,
    range: RenderedRange,
    event: React.PointerEvent<HTMLButtonElement>
  ) {
    if (event.button !== 0) {
      return;
    }

    event.stopPropagation();
    setContextMenu(null);
    event.currentTarget.setPointerCapture(event.pointerId);
    onSelectEvent(calendarEvent.id);
    setMoveRange({
      event: calendarEvent,
      dayIndex,
      startMinute: range.startMinute,
      endMinute: range.endMinute,
      grabOffsetMinute: pointerMinuteFromElement(event, event.currentTarget.parentElement ?? event.currentTarget) - range.startMinute,
      hasMoved: false
    });
  }

  function handleEventPointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    if (!moveRange || resizeRange) {
      return;
    }

    const dayElement = getCalendarDayElementAtPoint(event.clientX, event.clientY);
    if (!dayElement) {
      return;
    }

    const dayIndex = Number(dayElement.dataset.dayIndex);
    if (!Number.isInteger(dayIndex)) {
      return;
    }

    const duration = moveRange.endMinute - moveRange.startMinute;
    const pointerMinuteValue = pointerMinuteFromElement(event, dayElement);
    const nextStart = clampMinute(pointerMinuteValue - moveRange.grabOffsetMinute, 0, MINUTES_PER_DAY - duration);
    const nextEnd = nextStart + duration;

    setMoveRange((current) =>
      current
        ? {
            ...current,
            dayIndex,
            startMinute: nextStart,
            endMinute: nextEnd,
            hasMoved:
              current.hasMoved ||
              dayIndex !== current.dayIndex ||
              nextStart !== current.startMinute
          }
        : null
    );
  }

  function handleEventPointerUp(event: React.PointerEvent<HTMLButtonElement>) {
    if (!moveRange) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (moveRange.hasMoved) {
      const day = days[moveRange.dayIndex];
      const start = dateAtMinutes(day, moveRange.startMinute);
      const end = dateAtMinutes(day, moveRange.endMinute);
      onUpdateEvent({
        ...moveRange.event,
        startUtc: start.toISOString(),
        endUtc: end.toISOString(),
        updatedAt: new Date().toISOString()
      });
      suppressNextClickRef.current = true;
    }

    setMoveRange(null);
  }

  function handleEventPointerCancel() {
    setMoveRange(null);
  }

  function handleEventContextMenu(
    calendarEvent: CalendarEvent,
    event: React.MouseEvent<HTMLButtonElement>
  ) {
    event.preventDefault();
    event.stopPropagation();
    onSelectEvent(calendarEvent.id);
    setContextMenu({
      event: calendarEvent,
      x: event.clientX,
      y: event.clientY
    });
  }

  function deleteContextMenuEvent() {
    if (!contextMenu) {
      return;
    }

    onDeleteEvent(contextMenu.event.id);
    setContextMenu(null);
  }

  return (
    <section className="calendar-shell" aria-label="Current week calendar">
      <div className="calendar-days-header">
        <div className="gutter-spacer" aria-hidden="true" />
        {days.map((day) => (
          <div className="day-heading" key={day.toISOString()}>
            <span>{formatDayHeader(day)}</span>
            {isSameLocalDate(day, new Date()) ? <strong>Today</strong> : null}
          </div>
        ))}
      </div>

      <div className="calendar-body">
        <div className="hour-gutter" aria-hidden="true">
          {HOUR_MARKS.map((hour) => (
            <span key={hour} style={{ top: `${(hour / 24) * 100}%` }}>
              {String(hour).padStart(2, "0")}:00
            </span>
          ))}
        </div>

        <div className="calendar-days">
          {days.map((day, dayIndex) => (
            <div
              aria-label={`Select time on ${formatDayHeader(day)}`}
              className="calendar-day"
              data-day-index={dayIndex}
              key={day.toISOString()}
              onPointerCancel={handlePointerCancel}
              onPointerDown={(event) => handlePointerDown(dayIndex, event)}
              onPointerMove={(event) => handlePointerMove(dayIndex, event)}
              onPointerUp={(event) => handlePointerUp(dayIndex, event)}
              role="button"
              tabIndex={0}
            >
              {events.map((calendarEvent) => {
                const isMovingEvent = moveRange?.event.id === calendarEvent.id;
                const range =
                  isMovingEvent && moveRange.dayIndex === dayIndex
                    ? moveRange
                    : isMovingEvent
                      ? null
                      : getRenderedRange(calendarEvent, day);
                if (!range) {
                  return null;
                }
                const renderedRange =
                  resizeRange?.event.id === calendarEvent.id &&
                  resizeRange.dayIndex === dayIndex
                    ? resizeRange
                    : range;
                const isActive = calendarEvent.id === activeEventId;

                return (
                  <button
                    className={
                      [
                        "event-block",
                        isActive ? "event-block-active" : "",
                        moveRange?.event.id === calendarEvent.id ? "event-block-moving" : ""
                      ]
                        .filter(Boolean)
                        .join(" ")
                    }
                    key={calendarEvent.id}
                    onClick={(pointerEvent) => {
                      pointerEvent.stopPropagation();
                      if (suppressNextClickRef.current) {
                        suppressNextClickRef.current = false;
                        return;
                      }
                      onSelectEvent(calendarEvent.id);
                    }}
                    onContextMenu={(event) => handleEventContextMenu(calendarEvent, event)}
                    onPointerCancel={handleEventPointerCancel}
                    onPointerDown={(event) =>
                      handleEventPointerDown(dayIndex, calendarEvent, renderedRange, event)
                    }
                    onPointerMove={handleEventPointerMove}
                    onPointerUp={handleEventPointerUp}
                    style={blockStyle(renderedRange.startMinute, renderedRange.endMinute)}
                    type="button"
                  >
                    {isActive ? (
                      <span
                        aria-label="Adjust event start time"
                        className="event-resize-handle event-resize-handle-start"
                        onPointerCancel={handleResizePointerCancel}
                        onPointerDown={(event) =>
                          handleResizePointerDown("start", dayIndex, calendarEvent, renderedRange, event)
                        }
                        onPointerMove={handleResizePointerMove}
                        onPointerUp={handleResizePointerUp}
                      />
                    ) : null}
                    <span>{calendarEvent.title || "Event title"}</span>
                    <small>
                      {resizeRange?.event.id === calendarEvent.id &&
                      resizeRange.dayIndex === dayIndex
                        ? `${formatClockFromMinutes(renderedRange.startMinute)} - ${formatClockFromMinutes(
                            renderedRange.endMinute
                          )}`
                        : moveRange?.event.id === calendarEvent.id
                          ? `${formatClockFromMinutes(renderedRange.startMinute)} - ${formatClockFromMinutes(
                              renderedRange.endMinute
                            )}`
                        : `${formatLocalClock(new Date(calendarEvent.startUtc))} - ${formatLocalClock(new Date(calendarEvent.endUtc))}`}
                    </small>
                    {isActive ? (
                      <span
                        aria-label="Adjust event end time"
                        className="event-resize-handle event-resize-handle-end"
                        onPointerCancel={handleResizePointerCancel}
                        onPointerDown={(event) =>
                          handleResizePointerDown("end", dayIndex, calendarEvent, renderedRange, event)
                        }
                        onPointerMove={handleResizePointerMove}
                        onPointerUp={handleResizePointerUp}
                      />
                    ) : null}
                  </button>
                );
              })}

              {dragRange?.dayIndex === dayIndex ? (
                <div
                  className="event-block event-block-draft"
                  style={blockStyle(
                    normalizeMinuteRange(dragRange.anchorMinute, dragRange.currentMinute).startMinute,
                    normalizeMinuteRange(dragRange.anchorMinute, dragRange.currentMinute).endMinute
                  )}
                >
                  <span>Event title</span>
                  <small>
                    {formatClockFromMinutes(
                      normalizeMinuteRange(dragRange.anchorMinute, dragRange.currentMinute).startMinute
                    )}{" "}
                    -{" "}
                    {formatClockFromMinutes(
                      normalizeMinuteRange(dragRange.anchorMinute, dragRange.currentMinute).endMinute
                    )}
                  </small>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      {contextMenu ? (
        <div
          className="calendar-context-menu"
          onPointerDown={(event) => event.stopPropagation()}
          role="menu"
          style={{
            left: contextMenu.x,
            top: contextMenu.y
          }}
        >
          <button onClick={deleteContextMenuEvent} role="menuitem" type="button">
            Delete
          </button>
        </div>
      ) : null}
    </section>
  );
}

function pointerMinute(event: React.PointerEvent<HTMLDivElement>): number {
  return pointerMinuteFromElement(event, event.currentTarget);
}

function pointerMinuteFromElement(
  event: React.PointerEvent,
  element: HTMLElement
): number {
  const rect = element.getBoundingClientRect();
  const y = event.clientY - rect.top;
  return snapMinutes((y / rect.height) * MINUTES_PER_DAY);
}

function getCalendarDayElementAtPoint(x: number, y: number): HTMLDivElement | null {
  return (
    document
      .elementsFromPoint(x, y)
      .find((element): element is HTMLDivElement =>
        element instanceof HTMLDivElement && element.classList.contains("calendar-day")
      ) ?? null
  );
}

function clampMinute(value: number, min: number, max: number): number {
  return snapMinutes(Math.min(Math.max(value, min), max));
}

function getRenderedRange(event: CalendarEvent, day: Date): RenderedRange | null {
  const start = new Date(event.startUtc);
  const end = new Date(event.endUtc);

  if (!isSameLocalDate(start, day)) {
    return null;
  }

  const startMinute = minutesSinceLocalMidnight(start);
  const endMinute = isSameLocalDate(end, day) ? minutesSinceLocalMidnight(end) : MINUTES_PER_DAY;
  return { startMinute, endMinute };
}

function blockStyle(startMinute: number, endMinute: number): React.CSSProperties {
  return {
    top: `${(startMinute / MINUTES_PER_DAY) * 100}%`,
    height: `${Math.max(((endMinute - startMinute) / MINUTES_PER_DAY) * 100, 1.25)}%`
  };
}
