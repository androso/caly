import { describe, expect, it } from "vitest";
import {
  getTimezoneMapPosition,
  MAP_HEIGHT,
  MAP_WIDTH,
  projectGeoToMap
} from "./timezoneMap";

describe("timezoneMap - additional coverage", () => {
  describe("projectGeoToMap", () => {
    it("projects a point at the center of the map", () => {
      const result = projectGeoToMap({ latitude: 0, longitude: 0 });
      expect(result.xPercent).toBeGreaterThan(40);
      expect(result.xPercent).toBeLessThan(60);
      expect(result.yPercent).toBeGreaterThan(30);
      expect(result.yPercent).toBeLessThan(70);
    });

    it("projects extreme longitude values (wraps around)", () => {
      const result = projectGeoToMap({ latitude: 0, longitude: 200 });
      expect(result.xPercent).toBeGreaterThanOrEqual(0);
      expect(result.xPercent).toBeLessThanOrEqual(100);
    });

    it("projects negative longitude values", () => {
      const result = projectGeoToMap({ latitude: 0, longitude: -120 });
      expect(result.xPercent).toBeGreaterThanOrEqual(0);
      expect(result.xPercent).toBeLessThanOrEqual(100);
    });

    it("clamps out-of-bounds projected coordinates", () => {
      const result = projectGeoToMap({ latitude: -89, longitude: 0 });
      expect(result.yPercent).toBeLessThanOrEqual(100);
      expect(result.yPercent).toBeGreaterThanOrEqual(0);
    });
  });

  describe("getTimezoneMapPosition - fallback coordinates", () => {
    it("falls back for an unknown timezone using area and offset", () => {
      const result = getTimezoneMapPosition("Asia/Tokyo");
      expect(result.xPercent).toBeGreaterThan(50);
      expect(result.yPercent).toBeGreaterThan(0);
      expect(result.yPercent).toBeLessThan(100);
    });

    it("falls back for Europe area timezones not in the lookup", () => {
      const result = getTimezoneMapPosition("Europe/London");
      expect(result.xPercent).toBeGreaterThan(40);
      expect(result.xPercent).toBeLessThan(60);
    });

    it("falls back for Pacific area timezones", () => {
      const result = getTimezoneMapPosition("Pacific/Auckland");
      expect(result.xPercent).toBeGreaterThanOrEqual(0);
      expect(result.xPercent).toBeLessThanOrEqual(100);
    });

    it("falls back for Africa area timezones", () => {
      const result = getTimezoneMapPosition("Africa/Nairobi");
      expect(result.xPercent).toBeGreaterThan(40);
      expect(result.yPercent).toBeGreaterThan(20);
    });

    it("handles an unknown area by defaulting latitude to 0", () => {
      const result = getTimezoneMapPosition("Etc/GMT+5");
      expect(result.xPercent).toBeGreaterThanOrEqual(0);
      expect(result.xPercent).toBeLessThanOrEqual(100);
    });

    it("returns known position for America/El_Salvador", () => {
      const result = getTimezoneMapPosition("America/El_Salvador");
      expect(result.xPercent).toBeGreaterThan(20);
      expect(result.xPercent).toBeLessThan(40);
    });
  });
});
