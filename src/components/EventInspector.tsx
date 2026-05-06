import {
  formatDuration,
  formatLocalClock,
  formatTimezoneName
} from "../domain/time";
import type { CandidateEvent, CoverageResult } from "../domain/types";

type EventInspectorProps = {
  candidate: CandidateEvent | null;
  coverage: CoverageResult[];
  organizerTimezone: string;
  onUpdateCandidate: (candidate: CandidateEvent) => void;
  onDeleteCandidate: (candidateId: string) => void;
};

export function EventInspector({
  candidate,
  coverage,
  organizerTimezone,
  onUpdateCandidate,
  onDeleteCandidate
}: EventInspectorProps) {
  if (!candidate) {
    return (
      <aside className="inspector inspector-empty">
        <p className="eyebrow">No event selected</p>
        <h2>Drag on the calendar to compare friend timezones.</h2>
        <p>
          Select any block in the current week. The panel will show who is
          available for that selected window.
        </p>
      </aside>
    );
  }

  const availableCount = coverage.filter((result) => result.covered).length;
  const coverageLinePath = getCoverageLinePath(coverage);
  const coverageZonePath = getCoverageZonePath(coverageLinePath);
  const start = new Date(candidate.startUtc);
  const end = new Date(candidate.endUtc);

  return (
    <aside className="inspector">
      <label className="title-field">
        <span>Event title</span>
        <input
          aria-label="Event title"
          onChange={(event) =>
            onUpdateCandidate({
              ...candidate,
              title: event.target.value,
              updatedAt: new Date().toISOString()
            })
          }
          placeholder="Event title"
          value={candidate.title}
        />
      </label>

      <div className="time-summary" aria-label="Organizer time">
        <span className="clock-icon" aria-hidden="true">
          circle
        </span>
        <strong>{formatLocalClock(start)}</strong>
        <span className="arrow" aria-hidden="true">
          -&gt;
        </span>
        <strong>{formatLocalClock(end)}</strong>
        <span>{formatDuration(candidate.startUtc, candidate.endUtc)}</span>
      </div>

      <p className="organizer-zone">
        Organizer timezone: {formatTimezoneName(organizerTimezone)}
      </p>

      <div className="map-card" aria-label="Participant availability map">
        <div className="map-stage">
          <svg
            className="world-map"
            viewBox="0 0 640 260"
            role="img"
            aria-label={`Coverage map: ${availableCount} of ${coverage.length} participants available`}
          >
            <path
              className="land"
              d="M75 86c28-35 78-44 126-35 30 6 49 25 62 50 12 22 6 43-15 58-23 17-58 17-92 12-39-6-76-20-91-48-6-12-2-25 10-37Zm224-8c18-34 64-47 105-38 33 8 60 29 66 60 5 29-13 58-45 72-34 15-75 10-105-10-31-21-38-52-21-84Zm187 51c26-27 80-30 114-9 25 15 31 40 13 60-20 22-62 31-98 20-34-10-51-43-29-71ZM386 183c25-12 56-6 73 12 16 16 11 34-12 43-24 9-58 1-72-17-11-14-6-29 11-38Z"
            />
            <path
              className="coverage-zone"
              d={coverageZonePath}
            />
            <path
              className="coverage-curve"
              d={coverageLinePath}
            />
          </svg>

          {coverage.map((result) => (
            <span
              aria-label={`${result.participant.name} is ${result.covered ? "available" : "unavailable"}`}
              className={classNames(
                "map-marker",
                result.covered ? "map-marker-available" : "map-marker-unavailable"
              )}
              key={result.participant.id}
              role="img"
              style={{
                "--marker-color": result.participant.color,
                left: `${result.participant.map.xPercent}%`,
                top: `${result.participant.map.yPercent}%`
              } as React.CSSProperties}
              title={`${result.participant.name}, ${result.participant.locationLabel}`}
            >
              {initials(result.participant.name)}
            </span>
          ))}
        </div>
      </div>

      <div className="coverage-heading">
        <div>
          <p className="eyebrow">Coverage</p>
          <h3>
            {availableCount}/{coverage.length} available
          </h3>
        </div>
        <span className="saved-chip">Saved locally</span>
      </div>

      <div className="participant-list">
        {coverage.map((result) => (
          <div
            className={classNames(
              "participant-row",
              result.covered ? "available" : "unavailable"
            )}
            key={result.participant.id}
          >
            <span
              className="avatar"
              style={{ "--avatar-color": result.participant.color } as React.CSSProperties}
            >
              {initials(result.participant.name)}
            </span>

            <div className="participant-copy">
              <strong>{result.participant.name}</strong>
              <small>{result.participant.locationLabel}</small>
            </div>

            <span className={result.covered ? "status-pill status-available" : "status-pill status-unavailable"}>
              {result.covered ? "Available" : "Unavailable"}
            </span>
          </div>
        ))}
      </div>

      <button
        className="delete-button"
        onClick={() => onDeleteCandidate(candidate.id)}
        type="button"
      >
        Delete candidate
      </button>
    </aside>
  );
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function classNames(...names: Array<string | null>): string {
  return names.filter(Boolean).join(" ");
}

type Point = {
  x: number;
  y: number;
};

const MAP_WIDTH = 640;
const MAP_HEIGHT = 260;
const CURVE_START_X = -24;
const CURVE_END_X = 664;
const SAMPLE_XS = [-24, 40, 104, 168, 232, 296, 360, 424, 488, 552, 616, 664];

function getCoverageLinePath(coverage: CoverageResult[]): string {
  return toSmoothPath(
    SAMPLE_XS.map((x) => ({
      x,
      y: getCoverageLineY(x, coverage)
    }))
  );
}

function getCoverageZonePath(linePath: string): string {
  return `${linePath} L ${CURVE_END_X} ${MAP_HEIGHT + 24} L ${CURVE_START_X} ${MAP_HEIGHT + 24} Z`;
}

function getCoverageLineY(x: number, coverage: CoverageResult[]): number {
  const baseY = 136 + Math.sin((x / MAP_WIDTH) * Math.PI * 2 - 0.85) * 26;
  let weightedY = baseY;
  let totalWeight = 1;

  coverage.forEach((result) => {
    const markerX = (result.participant.map.xPercent / 100) * MAP_WIDTH;
    const markerY = (result.participant.map.yPercent / 100) * MAP_HEIGHT;
    const targetY = result.covered
      ? Math.max(28, markerY - 42)
      : Math.min(MAP_HEIGHT - 28, markerY + 52);
    const distance = x - markerX;
    const weight = Math.exp(-(distance * distance) / (2 * 78 * 78)) * 2.35;

    weightedY += targetY * weight;
    totalWeight += weight;
  });

  return clamp(weightedY / totalWeight, 30, MAP_HEIGHT - 32);
}

function toSmoothPath(points: Point[]): string {
  if (points.length < 2) {
    return "";
  }

  const [firstPoint] = points;
  const commands = [`M ${formatNumber(firstPoint.x)} ${formatNumber(firstPoint.y)}`];

  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] ?? points[index];
    const current = points[index];
    const next = points[index + 1];
    const nextAfter = points[index + 2] ?? next;
    const controlOne = {
      x: current.x + (next.x - previous.x) / 6,
      y: current.y + (next.y - previous.y) / 6
    };
    const controlTwo = {
      x: next.x - (nextAfter.x - current.x) / 6,
      y: next.y - (nextAfter.y - current.y) / 6
    };

    commands.push(
      `C ${formatNumber(controlOne.x)} ${formatNumber(controlOne.y)}, ${formatNumber(controlTwo.x)} ${formatNumber(controlTwo.y)}, ${formatNumber(next.x)} ${formatNumber(next.y)}`
    );
  }

  return commands.join(" ");
}

function formatNumber(value: number): string {
  return Number(value.toFixed(1)).toString();
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
