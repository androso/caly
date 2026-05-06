import { describe, expect, it } from "vitest";
import { getTimezoneMapPosition } from "./timezoneMap";

describe("timezone map projection", () => {
  it("places known participant timezones near their representative cities", () => {
    expect(getTimezoneMapPosition("America/New_York")).toEqual({
      xPercent: expect.closeTo(29.44, 2),
      yPercent: expect.closeTo(30.71, 2)
    });
    expect(getTimezoneMapPosition("Europe/Berlin")).toEqual({
      xPercent: expect.closeTo(53.72, 2),
      yPercent: expect.closeTo(22.64, 2)
    });
    expect(getTimezoneMapPosition("Europe/Istanbul")).toEqual({
      xPercent: expect.closeTo(58.05, 2),
      yPercent: expect.closeTo(30.51, 2)
    });
  });
});
