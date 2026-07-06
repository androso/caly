import type { AvailabilityRange, CalendarEvent, CoverageResult, Participant } from "./types";

export const SNAP_MINUTES = 15;
export const MINUTES_PER_DAY = 24 * 60;
export const FALLBACK_TIMEZONE = "UTC";

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: number;
  minute: number;
  dateKey: string;
};

export function startOfWeek(date: Date, weekStartsOn = 1): Date {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const diff = (start.getDay() - weekStartsOn + 7) % 7;
  start.setDate(start.getDate() - diff);
  return start;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function dateAtMinutes(day: Date, minutes: number): Date {
  const next = new Date(day);
  next.setHours(0, 0, 0, 0);
  next.setMinutes(clamp(minutes, 0, MINUTES_PER_DAY));
  return next;
}

export function isSameLocalDate(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function localDateKey(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

export function minutesSinceLocalMidnight(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function snapMinutes(minutes: number, interval = SNAP_MINUTES): number {
  return clamp(Math.round(minutes / interval) * interval, 0, MINUTES_PER_DAY);
}

export function normalizeMinuteRange(startMinute: number, endMinute: number): {
  startMinute: number;
  endMinute: number;
} {
  const start = clamp(Math.min(startMinute, endMinute), 0, MINUTES_PER_DAY - SNAP_MINUTES);
  const end = clamp(Math.max(startMinute, endMinute), SNAP_MINUTES, MINUTES_PER_DAY);

  if (end - start >= SNAP_MINUTES) {
    return { startMinute: start, endMinute: end };
  }

  return {
    startMinute: start,
    endMinute: clamp(start + SNAP_MINUTES, SNAP_MINUTES, MINUTES_PER_DAY)
  };
}

export function formatClockFromMinutes(minutes: number): string {
  const clamped = clamp(minutes, 0, MINUTES_PER_DAY);
  if (clamped === MINUTES_PER_DAY) {
    return "24:00";
  }

  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function formatLocalClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function formatDuration(startUtc: string, endUtc: string): string {
  const minutes = Math.max(0, Math.round((new Date(endUtc).getTime() - new Date(startUtc).getTime()) / 60000));
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  if (hours === 0) {
    return `${mins}m`;
  }

  if (mins === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${mins}m`;
}

export function formatDayHeader(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    day: "numeric"
  }).format(date);
}

export function formatWeekRange(weekStart: Date): string {
  const weekEnd = addDays(weekStart, 6);
  const sameMonth = weekStart.getMonth() === weekEnd.getMonth();
  const sameYear = weekStart.getFullYear() === weekEnd.getFullYear();
  const startMonth = new Intl.DateTimeFormat("en-US", { month: "short" }).format(weekStart);
  const endMonth = new Intl.DateTimeFormat("en-US", { month: "short" }).format(weekEnd);

  if (sameMonth && sameYear) {
    return `${startMonth} ${weekStart.getDate()} - ${weekEnd.getDate()}, ${weekStart.getFullYear()}`;
  }

  if (sameYear) {
    return `${startMonth} ${weekStart.getDate()} - ${endMonth} ${weekEnd.getDate()}, ${weekStart.getFullYear()}`;
  }

  return `${startMonth} ${weekStart.getDate()}, ${weekStart.getFullYear()} - ${endMonth} ${weekEnd.getDate()}, ${weekEnd.getFullYear()}`;
}

export function formatTimezoneName(timezone: string): string {
  return timezone.replace(/_/g, " ");
}

export function getCoverageForParticipants(
  event: CalendarEvent,
  participants: Participant[]
): CoverageResult[] {
  const start = new Date(event.startUtc);
  const end = new Date(event.endUtc);

  return participants
    .map((participant) => getCoverageForParticipant(participant, start, end))
    .sort((a, b) => {
      if (a.covered !== b.covered) {
        return a.covered ? -1 : 1;
      }

      return a.participant.name.localeCompare(b.participant.name);
    });
}

export function getCoverageForParticipant(
  participant: Participant,
  start: Date,
  end: Date
): CoverageResult {
  const startParts = getZonedParts(start, participant.timezone);
  const endParts = getZonedParts(end, participant.timezone);
  const preferredStart = parseClockTime(participant.preferredStart);
  const preferredEnd = parseClockTime(participant.preferredEnd);
  const startMinute = startParts.hour * 60 + startParts.minute;
  const endMinute = endParts.hour * 60 + endParts.minute;
  let covered = true;
  let reason = "Available in this window";

  if (startParts.dateKey !== endParts.dateKey) {
    covered = false;
    reason = "Unavailable in this window";
  } else if (startMinute < preferredStart) {
    covered = false;
    reason = "Unavailable in this window";
  } else if (endMinute > preferredEnd) {
    covered = false;
    reason = "Unavailable in this window";
  }

  return {
    participant,
    covered,
    reason
  };
}

export function getTimezoneOffsetLabel(date: Date, timezone: string): string {
  const value = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    timeZoneName: "shortOffset",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value;

  return value?.replace("GMT+0", "GMT").replace("GMT-0", "GMT") ?? "GMT";
}

export function detectTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_TIMEZONE;
}

export function formatRangeList(ranges: AvailabilityRange[]): string {
  if (ranges.length === 0) {
    return "No availability selected";
  }

  return ranges
    .map(
      (range) =>
        `${formatClockFromMinutes(range.startMinute)}-${formatClockFromMinutes(range.endMinute)}`
    )
    .join(", ");
}

export function getZonedParts(date: Date, timezone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);

  const partMap = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const year = Number(partMap.year);
  const month = Number(partMap.month);
  const day = Number(partMap.day);
  const hour = Number(partMap.hour);
  const minute = Number(partMap.minute);

  return {
    year,
    month,
    day,
    weekday: partMap.weekday,
    hour,
    minute,
    dateKey: [
      year,
      String(month).padStart(2, "0"),
      String(day).padStart(2, "0")
    ].join("-")
  };
}

function parseClockTime(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
