import { describe, expect, it } from "vitest";
import {
  formatClockFromMinutes,
  formatWeekRange,
  getCoverageForParticipant,
  getTimezoneOffsetLabel,
  normalizeMinuteRange,
  snapMinutes,
  startOfWeek
} from "./time";
import type { Participant } from "./types";

const istanbulParticipant: Participant = {
  id: "mikk",
  name: "Mikk",
  email: "mikk@example.com",
  timezone: "Europe/Istanbul",
  locationLabel: "Istanbul",
  preferredStart: "09:00",
  preferredEnd: "22:00",
  color: "#ff6f3f",
  map: { xPercent: 57, yPercent: 39 }
};

const elonaParticipant: Participant = {
  id: "elona",
  name: "Elona",
  email: "elona@example.com",
  timezone: "America/New_York",
  locationLabel: "New York",
  preferredStart: "07:00",
  preferredEnd: "20:00",
  color: "#ff4c7d",
  map: { xPercent: 25, yPercent: 42 }
};

describe("time helpers", () => {
  it("starts weeks on Monday", () => {
    expect(startOfWeek(new Date("2026-05-06T12:00:00")).getDay()).toBe(1);
  });

  it("formats same-month week ranges deterministically", () => {
    expect(formatWeekRange(new Date(2026, 4, 4))).toBe("May 4 - 10, 2026");
  });

  it("snaps minutes to 15-minute increments", () => {
    expect(snapMinutes(7)).toBe(0);
    expect(snapMinutes(8)).toBe(15);
    expect(snapMinutes(1438)).toBe(1440);
  });

  it("normalizes tiny or reversed ranges to at least 15 minutes", () => {
    expect(normalizeMinuteRange(600, 605)).toEqual({
      startMinute: 600,
      endMinute: 615
    });
    expect(normalizeMinuteRange(720, 660)).toEqual({
      startMinute: 660,
      endMinute: 720
    });
  });

  it("formats midnight boundary as 24:00", () => {
    expect(formatClockFromMinutes(1440)).toBe("24:00");
  });

  it("marks participants covered when the full event is inside preferred local hours", () => {
    const result = getCoverageForParticipant(
      istanbulParticipant,
      new Date("2026-05-06T11:00:00Z"),
      new Date("2026-05-06T12:00:00Z")
    );

    expect(result.covered).toBe(true);
    expect(result.reason).toBe("Available in this window");
  });

  it("marks evening local times available when they fit the availability window", () => {
    const result = getCoverageForParticipant(
      istanbulParticipant,
      new Date("2026-05-06T16:15:00Z"),
      new Date("2026-05-06T18:00:00Z")
    );

    expect(result.covered).toBe(true);
    expect(result.reason).toBe("Available in this window");
  });

  it("keeps midday local times as available", () => {
    const result = getCoverageForParticipant(
      elonaParticipant,
      new Date("2026-05-06T16:15:00Z"),
      new Date("2026-05-06T18:00:00Z")
    );

    expect(result.covered).toBe(true);
    expect(result.reason).toBe("Available in this window");
  });

  it("marks participants conflicted when the event spans local midnight", () => {
    const result = getCoverageForParticipant(
      istanbulParticipant,
      new Date("2026-05-06T20:30:00Z"),
      new Date("2026-05-06T22:30:00Z")
    );

    expect(result.covered).toBe(false);
    expect(result.reason).toBe("Unavailable in this window");
  });

  it("uses short GMT offset labels", () => {
    expect(getTimezoneOffsetLabel(new Date("2026-05-06T12:00:00Z"), "Europe/Istanbul")).toBe("GMT+3");
  });
});
