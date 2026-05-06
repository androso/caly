import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { CandidateEvent } from "../domain/types";
import { useCandidates } from "./useCandidates";

const STORAGE_KEY = "caly.candidates.v1";
const savedCandidate: CandidateEvent = {
  id: "candidate-1",
  title: "Saved event",
  startUtc: "2026-05-06T11:00:00.000Z",
  endUtc: "2026-05-06T12:00:00.000Z",
  createdAt: "2026-05-06T10:00:00.000Z",
  updatedAt: "2026-05-06T10:00:00.000Z"
};

function CandidateHarness() {
  const [candidates, setCandidates] = useCandidates();

  return (
    <div>
      <span data-testid="count">{candidates.length}</span>
      <button onClick={() => setCandidates([savedCandidate])} type="button">
        Save candidate
      </button>
    </div>
  );
}

describe("useCandidates", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reads valid stored candidates", () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([savedCandidate]));

    render(<CandidateHarness />);

    expect(screen.getByTestId("count")).toHaveTextContent("1");
  });

  it("persists candidate updates", async () => {
    render(<CandidateHarness />);

    fireEvent.click(screen.getByRole("button", { name: "Save candidate" }));

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(1);
    });
  });
});
