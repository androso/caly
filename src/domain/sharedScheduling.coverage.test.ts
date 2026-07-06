import { describe, expect, it } from "vitest";
import {
  findBestTimeSuggestion,
  formatZonedDateTime,
  rangeToUtc,
  zonedTimeToUtc
} from "./sharedScheduling";
import type { AvailabilityResponse } from "./types";

describe("sharedScheduling - additional coverage", () => {
  describe("findBestTimeSuggestion", () => {
    it("returns null when there are no responses", () => {
      const result = findBestTimeSuggestion(
        { targetDate: "2026-05-06", durationMinutes: 60, plannerTimezone: "UTC" },
        []
      );
      expect(result).toBeNull();
    });

    it("returns the earliest best window when a single response covers the whole day", () => {
      const responses: AvailabilityResponse[] = [
        {
          id: "r1",
          participantName: "Alice",
          timezone: "UTC",
          ranges: [{ startMinute: 0, endMinute: 24 * 60 }],
          createdAt: "",
          updatedAt: ""
        }
      ];

      const result = findBestTimeSuggestion(
        { targetDate: "2026-05-06", durationMinutes: 60, plannerTimezone: "UTC" },
        responses
      );

      expect(result).not.toBeNull();
      expect(result!.availableCount).toBe(1);
      expect(result!.participantCount).toBe(1);
      expect(result!.startUtc).toBe("2026-05-06T00:00:00.000Z");
    });

    it("handles no overlap between participants", () => {
      const responses: AvailabilityResponse[] = [
        {
          id: "r1",
          participantName: "Morning",
          timezone: "UTC",
          ranges: [{ startMinute: 6 * 60, endMinute: 8 * 60 }],
          createdAt: "",
          updatedAt: ""
        },
        {
          id: "r2",
          participantName: "Evening",
          timezone: "UTC",
          ranges: [{ startMinute: 20 * 60, endMinute: 22 * 60 }],
          createdAt: "",
          updatedAt: ""
        }
      ];

      const result = findBestTimeSuggestion(
        { targetDate: "2026-05-06", durationMinutes: 60, plannerTimezone: "UTC" },
        responses
      );

      expect(result).not.toBeNull();
      expect(result!.availableCount).toBe(1);
      expect(result!.participantCount).toBe(2);
    });

    it("accounts for timezone differences in availability", () => {
      const responses: AvailabilityResponse[] = [
        {
          id: "r1",
          participantName: "NYC",
          timezone: "America/New_York",
          ranges: [{ startMinute: 9 * 60, endMinute: 12 * 60 }],
          createdAt: "",
          updatedAt: ""
        },
        {
          id: "r2",
          participantName: "Berlin",
          timezone: "Europe/Berlin",
          ranges: [{ startMinute: 14 * 60, endMinute: 18 * 60 }],
          createdAt: "",
          updatedAt: ""
        }
      ];

      const result = findBestTimeSuggestion(
        { targetDate: "2026-05-06", durationMinutes: 60, plannerTimezone: "UTC" },
        responses
      );

      expect(result).not.toBeNull();
      expect(result!.availableCount).toBeGreaterThanOrEqual(1);
    });
  });

  describe("rangeToUtc", () => {
    it("converts a morning range in UTC to UTC milliseconds", () => {
      const result = rangeToUtc("2026-05-06", { startMinute: 9 * 60, endMinute: 10 * 60 }, "UTC");
      expect(result.startMs).toBe(new Date("2026-05-06T09:00:00Z").getTime());
      expect(result.endMs).toBe(new Date("2026-05-06T10:00:00Z").getTime());
    });

    it("converts a range in America/New_York accounting for offset", () => {
      const result = rangeToUtc(
        "2026-05-06",
        { startMinute: 9 * 60, endMinute: 10 * 60 },
        "America/New_York"
      );
      expect(result.startMs).toBe(new Date("2026-05-06T13:00:00Z").getTime());
      expect(result.endMs).toBe(new Date("2026-05-06T14:00:00Z").getTime());
    });

    it("converts a range in Europe/Berlin", () => {
      const result = rangeToUtc(
        "2026-05-06",
        { startMinute: 14 * 60, endMinute: 16 * 60 },
        "Europe/Berlin"
      );
      expect(result.startMs).toBe(new Date("2026-05-06T12:00:00Z").getTime());
      expect(result.endMs).toBe(new Date("2026-05-06T14:00:00Z").getTime());
    });
  });

  describe("zonedTimeToUtc - edge cases", () => {
    it("converts midnight to UTC correctly", () => {
      const result = zonedTimeToUtc("2026-05-06", 0, "UTC");
      expect(result.toISOString()).toBe("2026-05-06T00:00:00.000Z");
    });

    it("converts end of day to UTC correctly", () => {
      const result = zonedTimeToUtc("2026-05-06", 23 * 60 + 45, "UTC");
      expect(result.toISOString()).toBe("2026-05-06T23:45:00.000Z");
    });

    it("handles Asia/Tokyo timezone", () => {
      const result = zonedTimeToUtc("2026-05-06", 9 * 60, "Asia/Tokyo");
      expect(result.toISOString()).toBe("2026-05-06T00:00:00.000Z");
    });
  });

  describe("formatZonedDateTime", () => {
    it("formats a UTC date in a given timezone", () => {
      const result = formatZonedDateTime("2026-05-06T14:00:00.000Z", "America/New_York");
      expect(result).toContain("10:00");
      expect(result).toContain("May");
    });

    it("formats for UTC timezone", () => {
      const result = formatZonedDateTime("2026-05-06T14:00:00.000Z", "UTC");
      expect(result).toContain("14:00");
    });

    it("formats for Europe/Berlin timezone", () => {
      const result = formatZonedDateTime("2026-05-06T14:00:00.000Z", "Europe/Berlin");
      expect(result).toContain("16:00");
    });
  });
});
