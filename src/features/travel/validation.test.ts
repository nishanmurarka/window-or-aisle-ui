import { describe, expect, it } from "vitest";
import { isFutureDeparture, isTripValid, toSearchPayload } from "./validation";

describe("travel validation", () => {
  const now = new Date("2026-01-01T00:00:00Z").getTime();

  it("checks future departure timestamps", () => {
    expect(isFutureDeparture("", now)).toBe(false);
    expect(isFutureDeparture("2025-12-31T10:00:00Z", now)).toBe(false);
    expect(isFutureDeparture("2026-01-02T10:00:00Z", now)).toBe(true);
  });

  it("validates IATA codes, distinct airports, airline code, and date", () => {
    const validTrip = {
      originAirport: "BLR",
      destinationAirport: "DEL",
      airlineCode: "6E",
      flightNumber: "214",
      departureAt: "2026-05-13T11:00",
    };

    expect(isTripValid(validTrip, now)).toBe(true);
    expect(
      isTripValid({ ...validTrip, destinationAirport: "BLR" }, now),
    ).toBe(false);
    expect(isTripValid({ ...validTrip, originAirport: "BL" }, now)).toBe(false);
    expect(isTripValid({ ...validTrip, airlineCode: "6" }, now)).toBe(false);
  });

  it("converts form values to ISO payload and omits blank flight number", () => {
    const payload = toSearchPayload({
      originAirport: "BLR",
      destinationAirport: "DEL",
      airlineCode: "6E",
      flightNumber: "",
      departureAt: "2026-05-13T11:00:00Z",
    });

    expect(payload.flightNumber).toBeUndefined();
    expect(payload.departureAt).toBe("2026-05-13T11:00:00.000Z");
  });
});
