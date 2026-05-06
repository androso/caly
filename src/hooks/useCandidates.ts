import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { CandidateEvent } from "../domain/types";

const STORAGE_KEY = "caly.candidates.v1";

export function useCandidates(): [CandidateEvent[], Dispatch<SetStateAction<CandidateEvent[]>>] {
  const [candidates, setCandidates] = useState<CandidateEvent[]>(() => readStoredCandidates());

  useEffect(() => {
    writeStoredCandidates(candidates);
  }, [candidates]);

  return [candidates, setCandidates];
}

function readStoredCandidates(): CandidateEvent[] {
  if (typeof window === "undefined") {
    return [];
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(isCandidateEvent);
  } catch {
    return [];
  }
}

function writeStoredCandidates(candidates: CandidateEvent[]) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(candidates));
}

function isCandidateEvent(value: unknown): value is CandidateEvent {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.startUtc === "string" &&
    typeof candidate.endUtc === "string" &&
    typeof candidate.createdAt === "string" &&
    typeof candidate.updatedAt === "string"
  );
}
