import type {
  AvailabilityRange,
  AvailabilityResponse,
  BestTimeSuggestion,
  SharedEvent
} from "./types";

const MINUTES_PER_DAY = 24 * 60;
const SCAN_STEP_MINUTES = 15;

type UtcRange = {
  startMs: number;
  endMs: number;
};

export function findBestTimeSuggestion(
  event: Pick<SharedEvent, "targetDate" | "durationMinutes" | "plannerTimezone">,
  responses: AvailabilityResponse[]
): BestTimeSuggestion | null {
  if (responses.length === 0) {
    return null;
  }

  const dayStart = zonedTimeToUtc(event.targetDate, 0, event.plannerTimezone);
  const durationMs = event.durationMinutes * 60_000;
  const responseRanges = responses.map((response) =>
    response.ranges.map((range) => rangeToUtc(event.targetDate, range, response.timezone))
  );

  let best: BestTimeSuggestion | null = null;

  for (
    let minute = 0;
    minute <= MINUTES_PER_DAY - event.durationMinutes;
    minute += SCAN_STEP_MINUTES
  ) {
    const start = dayStart.getTime() + minute * 60_000;
    const end = start + durationMs;
    const availableCount = responseRanges.filter((ranges) =>
      ranges.some((range) => range.startMs <= start && range.endMs >= end)
    ).length;

    if (!best || availableCount > best.availableCount) {
      best = {
        startUtc: new Date(start).toISOString(),
        endUtc: new Date(end).toISOString(),
        availableCount,
        participantCount: responses.length
      };
    }
  }

  return best;
}

export function rangeToUtc(
  dateKey: string,
  range: AvailabilityRange,
  timezone: string
): UtcRange {
  return {
    startMs: zonedTimeToUtc(dateKey, range.startMinute, timezone).getTime(),
    endMs: zonedTimeToUtc(dateKey, range.endMinute, timezone).getTime()
  };
}

export function zonedTimeToUtc(
  dateKey: string,
  minuteOfDay: number,
  timezone: string
): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  let utcMs = Date.UTC(year, month - 1, day, hour, minute);

  for (let index = 0; index < 3; index += 1) {
    const parts = getZonedParts(new Date(utcMs), timezone);
    const actualWallMs = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute
    );
    const expectedWallMs = Date.UTC(year, month - 1, day, hour, minute);
    const difference = actualWallMs - expectedWallMs;

    if (difference === 0) {
      break;
    }

    utcMs -= difference;
  }

  return new Date(utcMs);
}

export function formatZonedDateTime(value: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short"
  }).format(new Date(value));
}

function getZonedParts(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const partMap = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return {
    year: Number(partMap.year),
    month: Number(partMap.month),
    day: Number(partMap.day),
    hour: Number(partMap.hour),
    minute: Number(partMap.minute)
  };
}
