import type { CSSProperties } from "react";
import { geoGraticule10, geoPath } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import worldCountries from "world-atlas/countries-110m.json";
import {
  formatDuration,
  formatLocalClock,
  formatTimezoneName
} from "../domain/time";
import {
  createWorldProjection,
  getTimezoneMapPosition,
  MAP_HEIGHT,
  MAP_WIDTH
} from "../domain/timezoneMap";
import type { CalendarEvent, CoverageResult, MapPosition } from "../domain/types";

type EventInspectorProps = {
  event: CalendarEvent | null;
  coverage: CoverageResult[];
  organizerTimezone: string;
  onUpdateEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (eventId: string) => void;
};

export function EventInspector({
  event,
  coverage,
  organizerTimezone,
  onUpdateEvent,
  onDeleteEvent
}: EventInspectorProps) {
  if (!event) {
    return (
      <aside className="inspector inspector-empty">
        <p className="eyebrow">No event selected</p>
        <h2>Drag on the calendar to create an event link.</h2>
        <p>
          Select a block in the current week. The panel will use that day and
          duration for the shared invite.
        </p>
      </aside>
    );
  }

  const availableCount = coverage.filter((result) => result.covered).length;
  const positionedCoverage = coverage.map((result) => ({
    ...result,
    mapPosition: getTimezoneMapPosition(result.participant.timezone, WORLD_PROJECTION)
  }));
  const coverageLinePath = getCoverageLinePath(positionedCoverage);
  const coverageZonePath = getCoverageZonePath(coverageLinePath);
  const start = new Date(event.startUtc);
  const end = new Date(event.endUtc);

  return (
    <aside className="inspector">
      <label className="title-field">
        <span>Event title</span>
        <input
          aria-label="Event title"
          onChange={(changeEvent) =>
            onUpdateEvent({
              ...event,
              title: changeEvent.target.value,
              updatedAt: new Date().toISOString()
            })
          }
          placeholder="Event title"
          value={event.title}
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
        <span>{formatDuration(event.startUtc, event.endUtc)}</span>
      </div>

      <p className="organizer-zone">
        Organizer timezone: {formatTimezoneName(organizerTimezone)}
      </p>

      <div className="map-card" aria-label="Participant availability map">
        <div className="map-stage">
          <svg
            className="world-map"
            viewBox="0 0 640 260"
            preserveAspectRatio="none"
            role="img"
            aria-label={`Coverage map: ${availableCount} of ${coverage.length} participants available, placed by timezone`}
          >
            <path
              aria-hidden="true"
              className="map-grid-line"
              d={GRATICULE_PATH}
            />
            <path
              aria-hidden="true"
              className="land"
              d={COUNTRIES_PATH}
            />
            <path
              aria-hidden="true"
              className="country-borders"
              d={COUNTRY_BORDERS_PATH}
            />
            <path
              className="coverage-zone"
              d={coverageZonePath}
            />
            <path
              aria-hidden="true"
              className="coverage-shadow"
              d={coverageZonePath}
            />
            <path
              className="coverage-curve"
              d={coverageLinePath}
            />
          </svg>

          {positionedCoverage.map((result) => (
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
                left: formatPercent(result.mapPosition.xPercent),
                top: formatPercent(result.mapPosition.yPercent)
              } as CSSProperties}
              title={`${result.participant.name}, ${result.participant.locationLabel} (${formatTimezoneName(result.participant.timezone)})`}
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
        <span className="saved-chip">Draft event</span>
      </div>

      {coverage.length === 0 ? (
        <div className="participant-list">
          <div className="participant-row">
            <div className="participant-copy">
              <strong>No responses yet</strong>
              <small>Generate a link and invite people to submit availability.</small>
            </div>
          </div>
        </div>
      ) : (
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
              style={{ "--avatar-color": result.participant.color } as CSSProperties}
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
      )}

      <button
        className="delete-button"
        onClick={() => onDeleteEvent(event.id)}
        type="button"
      >
        Delete event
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

type PositionedCoverageResult = CoverageResult & {
  mapPosition: MapPosition;
};

const CURVE_START_X = -24;
const CURVE_END_X = 664;
const SAMPLE_XS = [-24, 40, 104, 168, 232, 296, 360, 424, 488, 552, 616, 664];
const WORLD_PROJECTION = createWorldProjection();
const WORLD_PATH = geoPath(WORLD_PROJECTION);
const WORLD_TOPOLOGY = worldCountries as unknown as Topology<{
  countries: GeometryCollection;
}>;
const COUNTRIES_FEATURE = feature(WORLD_TOPOLOGY, WORLD_TOPOLOGY.objects.countries);
const COUNTRY_BORDERS = mesh(
  WORLD_TOPOLOGY,
  WORLD_TOPOLOGY.objects.countries,
  (a, b) => a !== b
);
const COUNTRIES_PATH = WORLD_PATH(COUNTRIES_FEATURE) ?? "";
const COUNTRY_BORDERS_PATH = WORLD_PATH(COUNTRY_BORDERS) ?? "";
const GRATICULE_PATH = WORLD_PATH(geoGraticule10()) ?? "";

function getCoverageLinePath(coverage: PositionedCoverageResult[]): string {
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

function getCoverageLineY(x: number, coverage: PositionedCoverageResult[]): number {
  const baseY = 136 + Math.sin((x / MAP_WIDTH) * Math.PI * 2 - 0.85) * 26;
  let weightedY = baseY;
  let totalWeight = 1;

  coverage.forEach((result) => {
    const markerX = (result.mapPosition.xPercent / 100) * MAP_WIDTH;
    const markerY = (result.mapPosition.yPercent / 100) * MAP_HEIGHT;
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

function formatPercent(value: number): string {
  return `${Number(value.toFixed(2))}%`;
}

function formatNumber(value: number): string {
  return Number(value.toFixed(1)).toString();
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
