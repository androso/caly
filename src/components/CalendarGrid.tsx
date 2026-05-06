import { useState } from "react";
import {
  addDays,
  formatClockFromMinutes,
  formatDayHeader,
  formatLocalClock,
  isSameLocalDate,
  minutesSinceLocalMidnight,
  normalizeMinuteRange,
  snapMinutes
} from "../domain/time";
import type { CandidateEvent } from "../domain/types";

type DragRange = {
  dayIndex: number;
  anchorMinute: number;
  currentMinute: number;
};

type RenderedRange = {
  startMinute: number;
  endMinute: number;
};

type CalendarGridProps = {
  weekStart: Date;
  candidates: CandidateEvent[];
  activeCandidateId: string | null;
  onCreateCandidate: (dayIndex: number, startMinute: number, endMinute: number) => void;
  onSelectCandidate: (candidateId: string) => void;
};

const DAY_COUNT = 7;
const HOUR_MARKS = Array.from({ length: 13 }, (_, index) => index * 2);

export function CalendarGrid({
  weekStart,
  candidates,
  activeCandidateId,
  onCreateCandidate,
  onSelectCandidate
}: CalendarGridProps) {
  const [dragRange, setDragRange] = useState<DragRange | null>(null);
  const days = Array.from({ length: DAY_COUNT }, (_, index) => addDays(weekStart, index));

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
    onCreateCandidate(dayIndex, range.startMinute, range.endMinute);
  }

  function handlePointerCancel() {
    setDragRange(null);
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
              key={day.toISOString()}
              onPointerCancel={handlePointerCancel}
              onPointerDown={(event) => handlePointerDown(dayIndex, event)}
              onPointerMove={(event) => handlePointerMove(dayIndex, event)}
              onPointerUp={(event) => handlePointerUp(dayIndex, event)}
              role="button"
              tabIndex={0}
            >
              {candidates.map((candidate) => {
                const range = getRenderedRange(candidate, day);
                if (!range) {
                  return null;
                }

                return (
                  <button
                    className={
                      candidate.id === activeCandidateId
                        ? "event-block event-block-active"
                        : "event-block"
                    }
                    key={candidate.id}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectCandidate(candidate.id);
                    }}
                    onPointerDown={(event) => event.stopPropagation()}
                    style={blockStyle(range.startMinute, range.endMinute)}
                    type="button"
                  >
                    <span>{candidate.title || "Event title"}</span>
                    <small>
                      {formatLocalClock(new Date(candidate.startUtc))} - {formatLocalClock(new Date(candidate.endUtc))}
                    </small>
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
    </section>
  );
}

function pointerMinute(event: React.PointerEvent<HTMLDivElement>): number {
  const rect = event.currentTarget.getBoundingClientRect();
  const y = event.clientY - rect.top;
  return snapMinutes((y / rect.height) * 24 * 60);
}

function getRenderedRange(candidate: CandidateEvent, day: Date): RenderedRange | null {
  const start = new Date(candidate.startUtc);
  const end = new Date(candidate.endUtc);

  if (!isSameLocalDate(start, day)) {
    return null;
  }

  const startMinute = minutesSinceLocalMidnight(start);
  const endMinute = isSameLocalDate(end, day) ? minutesSinceLocalMidnight(end) : 24 * 60;
  return { startMinute, endMinute };
}

function blockStyle(startMinute: number, endMinute: number): React.CSSProperties {
  return {
    top: `${(startMinute / (24 * 60)) * 100}%`,
    height: `${Math.max(((endMinute - startMinute) / (24 * 60)) * 100, 1.25)}%`
  };
}
