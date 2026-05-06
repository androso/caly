import { describe, expect, it } from "vitest";
import { findBestTimeSuggestion, zonedTimeToUtc } from "./sharedScheduling";
import type { AvailabilityResponse, SharedEvent } from "./types";

const event: SharedEvent = {
  id: "event-1",
  title: "Planning",
  targetDate: "2026-05-06",
  durationMinutes: 60,
  plannerTimezone: "America/Guatemala",
  shareToken: "share",
  createdAt: "2026-05-01T00:00:00.000Z",
  updatedAt: "2026-05-01T00:00:00.000Z"
};

describe("shared scheduling", () => {
  it("converts a wall-clock time in a timezone to UTC", () => {
    expect(
      zonedTimeToUtc("2026-05-06", 9 * 60, "America/New_York").toISOString()
    ).toBe("2026-05-06T13:00:00.000Z");
  });

  it("chooses the earliest highest-scoring suggested window", () => {
    const responses: AvailabilityResponse[] = [
      {
        id: "one",
        participantName: "One",
        timezone: "America/Guatemala",
        ranges: [{ startMinute: 9 * 60, endMinute: 12 * 60 }],
        createdAt: "",
        updatedAt: ""
      },
      {
        id: "two",
        participantName: "Two",
        timezone: "America/New_York",
        ranges: [{ startMinute: 11 * 60, endMinute: 14 * 60 }],
        createdAt: "",
        updatedAt: ""
      }
    ];

    expect(findBestTimeSuggestion(event, responses)).toMatchObject({
      startUtc: "2026-05-06T15:00:00.000Z",
      endUtc: "2026-05-06T16:00:00.000Z",
      availableCount: 2,
      participantCount: 2
    });
  });
});
