import { geoEquirectangular } from "d3-geo";
import type { GeoProjection } from "d3-geo";
import type { Polygon } from "geojson";
import type { MapPosition } from "./types";

export type GeoCoordinate = {
  latitude: number;
  longitude: number;
};

export const MAP_WIDTH = 640;
export const MAP_HEIGHT = 260;

const REFERENCE_DATE = new Date("2026-01-15T12:00:00.000Z");
const VISIBLE_WORLD_FRAME: Polygon = {
  type: "Polygon",
  coordinates: [
    [
      [-180, 85],
      [180, 85],
      [180, -60],
      [-180, -60],
      [-180, 85]
    ]
  ]
};
const DEFAULT_WORLD_PROJECTION = createWorldProjection();

const AREA_LATITUDE: Record<string, number> = {
  Africa: 2,
  America: 32,
  Antarctica: -72,
  Arctic: 72,
  Asia: 34,
  Atlantic: 12,
  Australia: -25,
  Europe: 50,
  Indian: -15,
  Pacific: -12
};

const TIMEZONE_COORDINATES: Record<string, GeoCoordinate> = {
  "America/El_Salvador": { latitude: 13.6929, longitude: -89.2182 },
  "America/New_York": { latitude: 40.7128, longitude: -74.006 },
  "Europe/Berlin": { latitude: 52.52, longitude: 13.405 },
  "Europe/Istanbul": { latitude: 41.0082, longitude: 28.9784 }
};

export function createWorldProjection(): GeoProjection {
  return geoEquirectangular()
    .fitExtent(
      [[0, 0], [MAP_WIDTH, MAP_HEIGHT]],
      VISIBLE_WORLD_FRAME
    )
    .precision(0.1);
}

export function getTimezoneMapPosition(
  timezone: string,
  projection: GeoProjection = DEFAULT_WORLD_PROJECTION
): MapPosition {
  return projectGeoToMap(
    TIMEZONE_COORDINATES[timezone] ?? getFallbackTimezoneCoordinate(timezone),
    projection
  );
}

export function projectGeoToMap(
  coordinate: GeoCoordinate,
  projection: GeoProjection = DEFAULT_WORLD_PROJECTION
): MapPosition {
  const longitude = normalizeLongitude(coordinate.longitude);
  const [x, y] = projection([longitude, coordinate.latitude]) ?? [
    MAP_WIDTH / 2,
    MAP_HEIGHT / 2
  ];

  return {
    xPercent: (clamp(x, 0, MAP_WIDTH) / MAP_WIDTH) * 100,
    yPercent: (clamp(y, 0, MAP_HEIGHT) / MAP_HEIGHT) * 100
  };
}

function getFallbackTimezoneCoordinate(timezone: string): GeoCoordinate {
  const area = timezone.split("/")[0];
  const offsetMinutes = getTimezoneOffsetMinutes(timezone);

  return {
    latitude: AREA_LATITUDE[area] ?? 0,
    longitude: clamp((offsetMinutes / 60) * 15, -180, 180)
  };
}

function getTimezoneOffsetMinutes(timezone: string): number {
  try {
    const timezoneName = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      timeZoneName: "shortOffset",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    })
      .formatToParts(REFERENCE_DATE)
      .find((part) => part.type === "timeZoneName")?.value;

    const match = timezoneName?.match(/^GMT(?<sign>[+-])(?<hours>\d{1,2})(?::(?<minutes>\d{2}))?$/);

    if (!match?.groups) {
      return 0;
    }

    const direction = match.groups.sign === "+" ? 1 : -1;
    const hours = Number(match.groups.hours);
    const minutes = Number(match.groups.minutes ?? 0);

    return direction * (hours * 60 + minutes);
  } catch {
    return 0;
  }
}

function normalizeLongitude(longitude: number): number {
  return ((((longitude + 180) % 360) + 360) % 360) - 180;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
