import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CandidateEvent, CoverageResult } from "../domain/types";
import { EventInspector } from "./EventInspector";

const candidate: CandidateEvent = {
  id: "candidate-1",
  title: "Event title",
  startUtc: "2026-05-06T16:15:00.000Z",
  endUtc: "2026-05-06T18:00:00.000Z",
  createdAt: "2026-05-06T15:00:00.000Z",
  updatedAt: "2026-05-06T15:00:00.000Z"
};

const coverage: CoverageResult[] = [
  {
    participant: {
      id: "elona",
      name: "Elona",
      email: "elona@example.com",
      timezone: "America/New_York",
      locationLabel: "New York",
      preferredStart: "07:00",
      preferredEnd: "20:00",
      color: "#ff4c7d",
      map: { xPercent: 25, yPercent: 42 }
    },
    covered: true,
    reason: "Available in this window"
  },
  {
    participant: {
      id: "tim",
      name: "Tim",
      email: "tim@example.com",
      timezone: "Europe/Berlin",
      locationLabel: "Berlin",
      preferredStart: "09:00",
      preferredEnd: "18:00",
      color: "#b9bec8",
      map: { xPercent: 51, yPercent: 36 }
    },
    covered: false,
    reason: "Unavailable in this window"
  }
];

describe("EventInspector", () => {
  it("reshapes the map coverage line when covered participants change", () => {
    const { container, rerender } = render(
      <EventInspector
        candidate={candidate}
        coverage={coverage}
        onDeleteCandidate={vi.fn()}
        onUpdateCandidate={vi.fn()}
        organizerTimezone="America/El_Salvador"
      />
    );

    const firstPath = container.querySelector(".coverage-curve")?.getAttribute("d");
    expect(screen.getByText("1/2 available")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tim is unavailable" })).not.toBeInTheDocument();

    rerender(
      <EventInspector
        candidate={candidate}
        coverage={[
          { ...coverage[0], covered: false },
          { ...coverage[1], covered: true }
        ]}
        onDeleteCandidate={vi.fn()}
        onUpdateCandidate={vi.fn()}
        organizerTimezone="America/El_Salvador"
      />
    );

    expect(container.querySelector(".coverage-curve")?.getAttribute("d")).not.toBe(firstPath);
  });
});
