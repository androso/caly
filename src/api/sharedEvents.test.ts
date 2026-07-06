import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createSharedEvent,
  getAdminSharedEvent,
  getPublicSharedEvent,
  saveAvailabilityResponse
} from "./sharedEvents";

function mockFetch(body: unknown, ok = true, status = 200) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    json: () => Promise.resolve(body)
  });
}

describe("sharedEvents API", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch({}));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("createSharedEvent", () => {
    it("sends a POST to /api/events with JSON body", async () => {
      const payload = {
        event: { id: "e1", title: "Meeting", targetDate: "2026-05-10", durationMinutes: 60, plannerTimezone: "UTC", shareToken: "abc", createdAt: "", updatedAt: "" },
        inviteUrl: "/invite/abc",
        adminUrl: "/admin/xyz"
      };
      vi.stubGlobal("fetch", mockFetch(payload));

      const result = await createSharedEvent({
        title: "Meeting",
        targetDate: "2026-05-10",
        durationMinutes: 60,
        plannerTimezone: "UTC"
      });

      expect(fetch).toHaveBeenCalledWith("/api/events", {
        method: "POST",
        body: JSON.stringify({
          title: "Meeting",
          targetDate: "2026-05-10",
          durationMinutes: 60,
          plannerTimezone: "UTC"
        }),
        headers: { "content-type": "application/json" }
      });
      expect(result.inviteUrl).toBe("/invite/abc");
      expect(result.adminUrl).toBe("/admin/xyz");
    });
  });

  describe("getPublicSharedEvent", () => {
    it("fetches a shared event by share token", async () => {
      const event = { id: "e1", title: "Standup", targetDate: "2026-05-10", durationMinutes: 30, plannerTimezone: "UTC", shareToken: "tok1", createdAt: "", updatedAt: "" };
      vi.stubGlobal("fetch", mockFetch({ event }));

      const result = await getPublicSharedEvent("tok1");

      expect(fetch).toHaveBeenCalledWith("/api/events/tok1", {
        headers: { "content-type": "application/json" }
      });
      expect(result.title).toBe("Standup");
    });
  });

  describe("getAdminSharedEvent", () => {
    it("fetches admin event details with responses", async () => {
      const payload = {
        event: { id: "e1", title: "Retro", targetDate: "2026-05-10", durationMinutes: 45, plannerTimezone: "UTC", shareToken: "s1", adminToken: "a1", createdAt: "", updatedAt: "" },
        responses: [{ id: "r1", participantName: "Alice", timezone: "UTC", ranges: [], createdAt: "", updatedAt: "" }]
      };
      vi.stubGlobal("fetch", mockFetch(payload));

      const result = await getAdminSharedEvent("a1");

      expect(fetch).toHaveBeenCalledWith("/api/admin/events/a1", {
        headers: { "content-type": "application/json" }
      });
      expect(result.event.title).toBe("Retro");
      expect(result.responses).toHaveLength(1);
    });
  });

  describe("saveAvailabilityResponse", () => {
    it("posts availability ranges for a participant", async () => {
      const responsePayload = {
        response: { id: "r1", participantName: "Bob", timezone: "America/New_York", ranges: [{ startMinute: 540, endMinute: 720 }], createdAt: "", updatedAt: "" }
      };
      vi.stubGlobal("fetch", mockFetch(responsePayload));

      const result = await saveAvailabilityResponse("tok1", {
        participantName: "Bob",
        timezone: "America/New_York",
        ranges: [{ startMinute: 540, endMinute: 720 }]
      });

      expect(fetch).toHaveBeenCalledWith("/api/events/tok1/responses", {
        method: "POST",
        body: JSON.stringify({
          participantName: "Bob",
          timezone: "America/New_York",
          ranges: [{ startMinute: 540, endMinute: 720 }]
        }),
        headers: { "content-type": "application/json" }
      });
      expect(result.participantName).toBe("Bob");
    });
  });

  describe("error handling", () => {
    it("throws with error message from response body", async () => {
      vi.stubGlobal("fetch", mockFetch({ error: "Event not found" }, false, 404));

      await expect(getPublicSharedEvent("bad-token")).rejects.toThrow("Event not found");
    });

    it("throws with status code when body has no error field", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 500,
          json: () => Promise.resolve({})
        })
      );

      await expect(getPublicSharedEvent("bad")).rejects.toThrow("Request failed with 500");
    });

    it("throws with status code when body parsing fails", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 502,
          json: () => Promise.reject(new Error("parse error"))
        })
      );

      await expect(getPublicSharedEvent("bad")).rejects.toThrow("Request failed with 502");
    });
  });
});
