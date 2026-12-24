import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-error";
import {
  MAX_TICKET_FILE_BYTES,
  buildFlightIdentityKey,
  canUnlockTravellers,
  formatMismatchSummary,
  isFlightIdentityMatched,
  isFullTravellerSummary,
  mapVerifyErrorMessage,
  mergeServerItineraries,
  upsertSavedTrip,
  validateTicketFile,
} from "./verification";

describe("verification helpers", () => {
  it("validates PDF, JPG, PNG files and rejects empty, oversized, or unsupported types", () => {
    expect(validateTicketFile(null)).toBeTruthy();

    const empty = new File([], "ticket.pdf", { type: "application/pdf" });
    expect(validateTicketFile(empty)).toMatch(/empty/i);

    const huge = new File(
      [new Uint8Array(MAX_TICKET_FILE_BYTES + 1)],
      "ticket.pdf",
      { type: "application/pdf" },
    );
    expect(validateTicketFile(huge)).toMatch(/5 MB/i);

    const bad = new File(["hello"], "ticket.txt", { type: "text/plain" });
    expect(validateTicketFile(bad)).toMatch(/unsupported/i);

    const validPdf = new File(["%PDF"], "pass.pdf", { type: "application/pdf" });
    const validJpg = new File(["jpg"], "pass.jpg", { type: "image/jpeg" });
    const validPng = new File(["png"], "pass.png", { type: "image/png" });
    expect(validateTicketFile(validPdf)).toBeNull();
    expect(validateTicketFile(validJpg)).toBeNull();
    expect(validateTicketFile(validPng)).toBeNull();
  });

  it("treats only DOCUMENT_MATCHED and VERIFIED as matched and locks unknown statuses", () => {
    expect(isFlightIdentityMatched("DOCUMENT_MATCHED")).toBe(true);
    expect(isFlightIdentityMatched("VERIFIED")).toBe(true);
    expect(isFlightIdentityMatched("UNVERIFIED")).toBe(false);
    expect(isFlightIdentityMatched("PENDING")).toBe(false);
    expect(isFlightIdentityMatched("REJECTED")).toBe(false);
    expect(isFlightIdentityMatched(undefined)).toBe(false);
  });

  it("allows unlocking travellers only for ACTIVE matched itineraries", () => {
    expect(
      canUnlockTravellers({
        itineraryStatus: "ACTIVE",
        verificationStatus: "DOCUMENT_MATCHED",
      }),
    ).toBe(true);
    expect(
      canUnlockTravellers({
        itineraryStatus: "ACTIVE",
        verificationStatus: "VERIFIED",
      }),
    ).toBe(true);
    expect(
      canUnlockTravellers({
        itineraryStatus: "COMPLETED",
        verificationStatus: "DOCUMENT_MATCHED",
      }),
    ).toBe(false);
    expect(
      canUnlockTravellers({
        itineraryStatus: "CANCELLED",
        verificationStatus: "VERIFIED",
      }),
    ).toBe(false);
    expect(
      canUnlockTravellers({
        itineraryStatus: "ACTIVE",
        verificationStatus: "UNVERIFIED",
      }),
    ).toBe(false);
    expect(canUnlockTravellers(null)).toBe(false);
  });

  it("distinguishes full TravellerSummary from LimitedTravellerSummary by userId", () => {
    expect(
      isFullTravellerSummary({
        userId: "11111111-1111-1111-1111-111111111111",
        name: "Neha Sharma",
        age: 24,
        profession: "Engineer",
        gender: "Female",
        verificationStatus: "DOCUMENT_MATCHED",
      }),
    ).toBe(true);

    expect(
      isFullTravellerSummary({
        name: "Neha Sharma",
        age: 24,
        profession: "Engineer",
      }),
    ).toBe(false);

    expect(
      isFullTravellerSummary({
        userId: "  ",
        name: "Neha Sharma",
        age: 24,
        profession: "Engineer",
        verificationStatus: "UNVERIFIED",
      }),
    ).toBe(false);
  });

  it("builds normalized canonical flight identity keys", () => {
    expect(
      buildFlightIdentityKey({
        originAirport: "blr",
        destinationAirport: "ccu",
        flightNumber: "6e3451",
        departureDate: "2026-12-25",
      }),
    ).toBe("BLR|CCU|6E3451|2026-12-25");
  });

  it("formats mismatch details without personal or PNR data", () => {
    expect(
      formatMismatchSummary({
        mismatchedFields: ["flightNumber", "departureDate"],
        reasonCode: null,
      }),
    ).toBe("Mismatched details: flight number, departure date.");
    expect(
      formatMismatchSummary({
        mismatchedFields: [],
        reasonCode: "NO_BARCODE_FOUND",
      }),
    ).toMatch(/readable barcode/i);
  });

  it("maps HTTP verification errors to actionable messages", () => {
    expect(mapVerifyErrorMessage(new ApiError(409, "cancelled"))).toMatch(
      /cancelled/i,
    );
    expect(mapVerifyErrorMessage(new ApiError(413, "too large"))).toMatch(
      /5 MB/i,
    );
    expect(mapVerifyErrorMessage(new ApiError(415, "bad type"))).toMatch(
      /unsupported/i,
    );
    expect(mapVerifyErrorMessage(new ApiError(429, "slow down"))).toMatch(
      /too many/i,
    );
    expect(mapVerifyErrorMessage(new ApiError(503, "busy"))).toMatch(/busy/i);
    expect(mapVerifyErrorMessage(new Error("offline"))).toMatch(
      /could not reach/i,
    );
  });

  it("upserts persisted trips without duplicates and never downgrades an existing match", () => {
    const first = upsertSavedTrip([], {
      itineraryId: 501,
      flightId: 101,
      flightNumber: "6E3451",
      originAirport: "BLR",
      destinationAirport: "CCU",
      departureDate: "2026-12-25",
      verificationStatus: "UNVERIFIED",
      itineraryStatus: "ACTIVE",
      isVisible: false,
      alreadyRegistered: false,
      verificationOutcome: "REJECTED",
      mismatchedFields: ["flightNumber"],
    });
    expect(first).toHaveLength(1);
    expect(first[0].verificationStatus).toBe("UNVERIFIED");

    // Promote same itineraryId on match
    const promoted = upsertSavedTrip(first, {
      itineraryId: 501,
      flightId: 101,
      flightNumber: "6E3451",
      originAirport: "BLR",
      destinationAirport: "CCU",
      departureDate: "2026-12-25",
      verificationStatus: "DOCUMENT_MATCHED",
      verificationMethod: "BARCODE",
      itineraryStatus: "ACTIVE",
      isVisible: true,
      alreadyRegistered: true,
      verificationOutcome: "DOCUMENT_MATCHED",
    });
    expect(promoted).toHaveLength(1);
    expect(promoted[0].verificationStatus).toBe("DOCUMENT_MATCHED");
    expect(promoted[0].isVisible).toBe(true);

    // Failed retry must not locally downgrade an existing match
    const afterFailedRetry = upsertSavedTrip(promoted, {
      itineraryId: 501,
      flightId: 101,
      flightNumber: "6E3451",
      originAirport: "BLR",
      destinationAirport: "CCU",
      departureDate: "2026-12-25",
      verificationStatus: "UNVERIFIED",
      itineraryStatus: "ACTIVE",
      isVisible: false,
      alreadyRegistered: true,
      verificationOutcome: "REJECTED",
    });
    expect(afterFailedRetry).toHaveLength(1);
    expect(afterFailedRetry[0].verificationStatus).toBe("DOCUMENT_MATCHED");
    expect(afterFailedRetry[0].isVisible).toBe(true);
  });

  it("merges GET /api/v1/itineraries responses while retaining mismatch hints only until matched", () => {
    const previous = upsertSavedTrip([], {
      itineraryId: 501,
      flightId: 101,
      flightNumber: "6E3451",
      originAirport: "BLR",
      destinationAirport: "CCU",
      departureDate: "2026-12-25",
      verificationStatus: "UNVERIFIED",
      itineraryStatus: "ACTIVE",
      isVisible: false,
      alreadyRegistered: false,
      verificationOutcome: "REJECTED",
      reasonCode: "NO_BARCODE_FOUND",
      mismatchedFields: ["flightNumber"],
    });

    const stillUnverified = mergeServerItineraries(
      [
        {
          id: 501,
          flightId: 101,
          flightNumber: "6e3451",
          departureDate: "2026-12-25",
          originAirport: "blr",
          destinationAirport: "ccu",
          departureAt: "2026-12-25T07:05:00Z",
          arrivalAt: "2026-12-25T09:40:00Z",
          verificationStatus: "UNVERIFIED",
          itineraryStatus: "ACTIVE",
          isVisible: false,
        },
      ],
      previous,
    );

    expect(stillUnverified).toHaveLength(1);
    expect(stillUnverified[0]).toMatchObject({
      itineraryId: 501,
      flightNumber: "6E3451",
      originAirport: "BLR",
      destinationAirport: "CCU",
      departureAt: "2026-12-25T07:05:00Z",
      lastReasonCode: "NO_BARCODE_FOUND",
      lastMismatchedFields: ["flightNumber"],
    });

    const nowMatched = mergeServerItineraries(
      [
        {
          id: 501,
          flightId: 101,
          flightNumber: "6E3451",
          departureDate: "2026-12-25",
          originAirport: "BLR",
          destinationAirport: "CCU",
          verificationStatus: "DOCUMENT_MATCHED",
          verificationMethod: "BARCODE",
          itineraryStatus: "ACTIVE",
          isVisible: true,
        },
      ],
      stillUnverified,
    );

    expect(nowMatched[0]).toMatchObject({
      verificationStatus: "DOCUMENT_MATCHED",
      isVisible: true,
      lastReasonCode: undefined,
      lastMismatchedFields: [],
    });
  });
});
