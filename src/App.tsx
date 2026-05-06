import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { CalendarGrid } from "./components/CalendarGrid";
import { EventInspector } from "./components/EventInspector";
import { PARTICIPANTS } from "./domain/participants";
import {
  addDays,
  dateAtMinutes,
  formatWeekRange,
  getCoverageForParticipants,
  isSameLocalDate,
  startOfWeek
} from "./domain/time";
import type { CandidateEvent } from "./domain/types";
import { useCandidates } from "./hooks/useCandidates";

const FALLBACK_TIMEZONE = "UTC";

export default function App() {
  const weekStart = startOfWeek(new Date());
  const organizerTimezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_TIMEZONE;
  const [candidates, setCandidates] = useCandidates();
  const visibleCandidates = candidates.filter((candidate) =>
    isCandidateInCurrentWeek(candidate, weekStart)
  );
  const [activeCandidateId, setActiveCandidateId] = useActiveCandidateId(visibleCandidates);
  const activeCandidate =
    candidates.find((candidate) => candidate.id === activeCandidateId) ?? null;
  const coverage = activeCandidate
    ? getCoverageForParticipants(activeCandidate, PARTICIPANTS)
    : [];

  function createCandidate(dayIndex: number, startMinute: number, endMinute: number) {
    const day = addDays(weekStart, dayIndex);
    const start = dateAtMinutes(day, startMinute);
    const end = dateAtMinutes(day, endMinute);
    const now = new Date().toISOString();
    const candidate: CandidateEvent = {
      id: createId(),
      title: "Event title",
      startUtc: start.toISOString(),
      endUtc: end.toISOString(),
      createdAt: now,
      updatedAt: now
    };

    setCandidates((current) => [candidate, ...current]);
    setActiveCandidateId(candidate.id);
  }

  function updateCandidate(updatedCandidate: CandidateEvent) {
    setCandidates((current) =>
      current.map((candidate) =>
        candidate.id === updatedCandidate.id ? updatedCandidate : candidate
      )
    );
  }

  function deleteCandidate(candidateId: string) {
    setCandidates((current) => current.filter((candidate) => candidate.id !== candidateId));
    setActiveCandidateId(null);
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Caly timezone planner</p>
          <h1>Pick a time that actually works across continents.</h1>
        </div>
        <div className="week-pill">
          <span>Current week</span>
          <strong>{formatWeekRange(weekStart)}</strong>
        </div>
      </section>

      <section className="workspace">
        <CalendarGrid
          activeCandidateId={activeCandidateId}
          candidates={visibleCandidates}
          onCreateCandidate={createCandidate}
          onSelectCandidate={setActiveCandidateId}
          weekStart={weekStart}
        />
        <EventInspector
          candidate={activeCandidate}
          coverage={coverage}
          onDeleteCandidate={deleteCandidate}
          onUpdateCandidate={updateCandidate}
          organizerTimezone={organizerTimezone}
        />
      </section>
    </main>
  );
}

function useActiveCandidateId(candidates: CandidateEvent[]): [
  string | null,
  Dispatch<SetStateAction<string | null>>
] {
  const [activeCandidateId, setActiveCandidateId] = useState<string | null>(
    candidates[0]?.id ?? null
  );

  useEffect(() => {
    if (activeCandidateId && candidates.some((candidate) => candidate.id === activeCandidateId)) {
      return;
    }

    setActiveCandidateId(candidates[0]?.id ?? null);
  }, [activeCandidateId, candidates]);

  return [activeCandidateId, setActiveCandidateId];
}

function isCandidateInCurrentWeek(candidate: CandidateEvent, weekStart: Date): boolean {
  const start = new Date(candidate.startUtc);
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)).some((day) =>
    isSameLocalDate(start, day)
  );
}

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `candidate-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
