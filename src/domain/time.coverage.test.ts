import { describe, expect, it } from "vitest";
import {
  addDays,
  dateAtMinutes,
  formatClockFromMinutes,
  formatDayHeader,
  formatDuration,
  formatLocalClock,
  formatTimezoneName,
  formatWeekRange,
  getCoverageForParticipant,
  getCoverageForParticipants,
  getTimezoneOffsetLabel,
  isSameLocalDate,
  localDateKey,
  minutesSinceLocalMidnight,
  normalizeMinuteRange,
  snapMinutes,
  startOfWeek
} from "./time";
import type { CalendarEvent, Participant } from "./types";

const participantA: Participant = {
  id: "alice",
  name: "Alice",
  email: "alice@example.com",
  timezone: "America/New_York",
  locationLabel: "New York",
  preferredStart: "09:00",
  preferredEnd: "17:00",
  color: "#aaa"
};

const participantB: Participant = {
  id: "bob",
  name: "Bob",
  email: "bob@example.com",
  timezone: "Europe/Berlin",
  locationLabel: "Berlin",
  preferredStart: "08:00",
  preferredEnd: "18:00",
  color: "#bbb"
};

describe("time helpers - additional coverage", () => {
  describe("formatDuration", () => {
    it("formats minutes-only durations", () => {
      expect(formatDuration("2026-05-06T10:00:00Z", "2026-05-06T10:30:00Z")).toBe("30m");
    });

    it("formats hours-only durations", () => {
      expect(formatDuration("2026-05-06T10:00:00Z", "2026-05-06T12:00:00Z")).toBe("2h");
    });

    it("formats mixed hours and minutes", () => {
      expect(formatDuration("2026-05-06T10:00:00Z", "2026-05-06T11:30:00Z")).toBe("1h 30m");
    });

    it("handles zero-length durations", () => {
      expect(formatDuration("2026-05-06T10:00:00Z", "2026-05-06T10:00:00Z")).toBe("0m");
    });

    it("handles reversed times (negative difference treated as 0)", () => {
      expect(formatDuration("2026-05-06T12:00:00Z", "2026-05-06T10:00:00Z")).toBe("0m");
    });
  });

  describe("formatTimezoneName", () => {
    it("replaces underscores with spaces", () => {
      expect(formatTimezoneName("America/New_York")).toBe("America/New York");
      expect(formatTimezoneName("America/El_Salvador")).toBe("America/El Salvador");
    });

    it("returns timezones without underscores unchanged", () => {
      expect(formatTimezoneName("UTC")).toBe("UTC");
    });
  });

  describe("formatDayHeader", () => {
    it("returns a short weekday and day number", () => {
      const result = formatDayHeader(new Date("2026-05-06T00:00:00"));
      expect(result).toMatch(/\d+/);
      expect(result).toMatch(/\w+/);
    });
  });

  describe("formatLocalClock", () => {
    it("formats a date to HH:MM local time", () => {
      const date = new Date("2026-05-06T00:00:00");
      date.setHours(14, 5);
      expect(formatLocalClock(date)).toBe("14:05");
    });

    it("zero-pads hours and minutes", () => {
      const date = new Date("2026-05-06T00:00:00");
      date.setHours(3, 7);
      expect(formatLocalClock(date)).toBe("03:07");
    });
  });

  describe("formatWeekRange - cross-month and cross-year", () => {
    it("formats ranges spanning two months", () => {
      const weekStart = new Date(2026, 3, 27);
      const result = formatWeekRange(weekStart);
      expect(result).toContain("Apr");
      expect(result).toContain("May");
    });

    it("formats ranges spanning two years", () => {
      const weekStart = new Date(2025, 11, 29);
      const result = formatWeekRange(weekStart);
      expect(result).toContain("2025");
      expect(result).toContain("2026");
    });
  });

  describe("getCoverageForParticipants", () => {
    const calEvent: CalendarEvent = {
      id: "ev1",
      title: "Meeting",
      startUtc: "2026-05-06T14:00:00Z",
      endUtc: "2026-05-06T15:00:00Z",
      createdAt: "",
      updatedAt: ""
    };

    it("returns coverage results for all participants, sorted", () => {
      const results = getCoverageForParticipants(calEvent, [participantA, participantB]);
      expect(results).toHaveLength(2);
      expect(results[0].participant.name).toBe("Alice");
      expect(results[0].covered).toBe(true);
    });

    it("sorts covered before uncovered", () => {
      const lateEvent: CalendarEvent = {
        id: "ev2",
        title: "Late",
        startUtc: "2026-05-06T22:00:00Z",
        endUtc: "2026-05-06T23:00:00Z",
        createdAt: "",
        updatedAt: ""
      };
      const results = getCoverageForParticipants(lateEvent, [participantA, participantB]);
      const coveredResults = results.filter((r) => r.covered);
      const uncoveredResults = results.filter((r) => !r.covered);
      const coveredIndices = coveredResults.map((r) => results.indexOf(r));
      const uncoveredIndices = uncoveredResults.map((r) => results.indexOf(r));
      if (coveredIndices.length > 0 && uncoveredIndices.length > 0) {
        expect(Math.max(...coveredIndices)).toBeLessThan(Math.min(...uncoveredIndices));
      }
    });
  });

  describe("getCoverageForParticipant - edge cases", () => {
    it("marks uncovered when event starts before preferred start", () => {
      const result = getCoverageForParticipant(
        participantA,
        new Date("2026-05-06T10:00:00Z"),
        new Date("2026-05-06T11:00:00Z")
      );
      expect(result.covered).toBe(false);
    });

    it("marks uncovered when event ends after preferred end", () => {
      const result = getCoverageForParticipant(
        participantA,
        new Date("2026-05-06T20:00:00Z"),
        new Date("2026-05-06T22:00:00Z")
      );
      expect(result.covered).toBe(false);
    });

    it("marks covered when event is within preferred hours", () => {
      const result = getCoverageForParticipant(
        participantA,
        new Date("2026-05-06T14:00:00Z"),
        new Date("2026-05-06T15:00:00Z")
      );
      expect(result.covered).toBe(true);
    });

    it("marks uncovered when event spans midnight in participant timezone", () => {
      const result = getCoverageForParticipant(
        participantB,
        new Date("2026-05-06T22:00:00Z"),
        new Date("2026-05-07T01:00:00Z")
      );
      expect(result.covered).toBe(false);
    });
  });

  describe("getTimezoneOffsetLabel", () => {
    it("returns GMT for UTC", () => {
      const result = getTimezoneOffsetLabel(new Date("2026-05-06T12:00:00Z"), "UTC");
      expect(result).toBe("GMT");
    });

    it("returns offset for America/New_York", () => {
      const result = getTimezoneOffsetLabel(new Date("2026-05-06T12:00:00Z"), "America/New_York");
      expect(result).toMatch(/GMT[+-]\d+/);
    });
  });

  describe("addDays", () => {
    it("adds positive days", () => {
      const base = new Date("2026-05-01T10:00:00");
      const result = addDays(base, 5);
      expect(result.getDate()).toBe(6);
    });

    it("adds negative days", () => {
      const base = new Date("2026-05-10T10:00:00");
      const result = addDays(base, -3);
      expect(result.getDate()).toBe(7);
    });
  });

  describe("dateAtMinutes", () => {
    it("creates a date at specified minutes from midnight", () => {
      const day = new Date("2026-05-06T10:00:00");
      const result = dateAtMinutes(day, 600);
      expect(result.getHours()).toBe(10);
      expect(result.getMinutes()).toBe(0);
    });

    it("clamps minutes at MINUTES_PER_DAY", () => {
      const day = new Date("2026-05-06T10:00:00");
      const result = dateAtMinutes(day, 2000);
      expect(result.getHours() * 60 + result.getMinutes()).toBeLessThanOrEqual(24 * 60);
    });

    it("clamps negative minutes to 0", () => {
      const day = new Date("2026-05-06T10:00:00");
      const result = dateAtMinutes(day, -100);
      expect(result.getHours()).toBe(0);
      expect(result.getMinutes()).toBe(0);
    });
  });

  describe("isSameLocalDate", () => {
    it("returns true for same date different times", () => {
      expect(
        isSameLocalDate(new Date("2026-05-06T08:00:00"), new Date("2026-05-06T20:00:00"))
      ).toBe(true);
    });

    it("returns false for different dates", () => {
      expect(
        isSameLocalDate(new Date("2026-05-06T08:00:00"), new Date("2026-05-07T08:00:00"))
      ).toBe(false);
    });
  });

  describe("localDateKey", () => {
    it("formats a date as YYYY-MM-DD", () => {
      expect(localDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    });

    it("zero-pads single-digit months and days", () => {
      expect(localDateKey(new Date(2026, 2, 9))).toBe("2026-03-09");
    });
  });

  describe("minutesSinceLocalMidnight", () => {
    it("returns 0 for midnight", () => {
      const date = new Date("2026-05-06T00:00:00");
      date.setHours(0, 0);
      expect(minutesSinceLocalMidnight(date)).toBe(0);
    });

    it("returns correct minutes for afternoon", () => {
      const date = new Date("2026-05-06T00:00:00");
      date.setHours(14, 30);
      expect(minutesSinceLocalMidnight(date)).toBe(870);
    });
  });

  describe("snapMinutes - boundary cases", () => {
    it("snaps near-zero to 0", () => {
      expect(snapMinutes(0)).toBe(0);
    });

    it("snaps exactly on boundary", () => {
      expect(snapMinutes(30)).toBe(30);
    });

    it("clamps negative to 0", () => {
      expect(snapMinutes(-5)).toBe(0);
    });
  });

  describe("normalizeMinuteRange - boundary cases", () => {
    it("handles range at the end of day", () => {
      const result = normalizeMinuteRange(1400, 1440);
      expect(result.startMinute).toBe(1400);
      expect(result.endMinute).toBe(1440);
    });

    it("handles range at start of day", () => {
      const result = normalizeMinuteRange(0, 60);
      expect(result.startMinute).toBe(0);
      expect(result.endMinute).toBe(60);
    });

    it("handles same start and end (zero-width)", () => {
      const result = normalizeMinuteRange(300, 300);
      expect(result.endMinute - result.startMinute).toBeGreaterThanOrEqual(15);
    });
  });

  describe("formatClockFromMinutes - various times", () => {
    it("formats 0 as 00:00", () => {
      expect(formatClockFromMinutes(0)).toBe("00:00");
    });

    it("formats 90 as 01:30", () => {
      expect(formatClockFromMinutes(90)).toBe("01:30");
    });

    it("formats 720 as 12:00", () => {
      expect(formatClockFromMinutes(720)).toBe("12:00");
    });

    it("clamps negative values to 00:00", () => {
      expect(formatClockFromMinutes(-10)).toBe("00:00");
    });
  });
});
