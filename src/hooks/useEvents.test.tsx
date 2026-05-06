import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { CalendarEvent } from "../domain/types";
import { useEvents } from "./useEvents";

const STORAGE_KEY = "caly.events.v1";
const LEGACY_STORAGE_KEY = "caly.candidates.v1";
const savedEvent: CalendarEvent = {
  id: "event-1",
  title: "Saved event",
  startUtc: "2026-05-06T11:00:00.000Z",
  endUtc: "2026-05-06T12:00:00.000Z",
  createdAt: "2026-05-06T10:00:00.000Z",
  updatedAt: "2026-05-06T10:00:00.000Z"
};

function EventHarness() {
  const [events, setEvents] = useEvents();

  return (
    <div>
      <span data-testid="count">{events.length}</span>
      <button onClick={() => setEvents([savedEvent])} type="button">
        Save event
      </button>
    </div>
  );
}

describe("useEvents", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reads valid stored events", () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([savedEvent]));

    render(<EventHarness />);

    expect(screen.getByTestId("count")).toHaveTextContent("1");
  });

  it("reads the previous storage format", () => {
    window.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify([savedEvent]));

    render(<EventHarness />);

    expect(screen.getByTestId("count")).toHaveTextContent("1");
  });

  it("persists event updates", async () => {
    render(<EventHarness />);

    fireEvent.click(screen.getByRole("button", { name: "Save event" }));

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(1);
    });
  });
});
