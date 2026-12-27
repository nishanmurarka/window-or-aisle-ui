import { describe, expect, it } from "vitest";
import type { Airport, SavedTripRecord } from "@/types/travel";
import {
  TRAVEL_INTENTIONS,
  formatSharedIntentionsSummary,
  formatSharedInterestsSummary,
  getIntentionLabel,
  normalizeIntentions,
} from "./intentions";
import {
  buildExploreDeepLink,
  formatCountdown,
  formatDepartureSchedule,
  selectNearestUpcomingTrip,
  splitTrips,
} from "./journey";

const AIRPORTS: Airport[] = [
  { id: 1, iataCode: "BLR", name: "Kempegowda", city: "Bengaluru", countryCode: "IN" },
  { id: 2, iataCode: "JFK", name: "JFK", city: "New York", countryCode: "US" },
];

function makeTrip(overrides: Partial<SavedTripRecord>): SavedTripRecord {
  return {
    itineraryId: 1,
    flightId: 10,
    flightNumber: "6E100",
    departureDate: "2099-05-10",
    originAirport: "BLR",
    destinationAirport: "CCU",
    departureAt: "2099-05-10T06:00:00Z",
    arrivalAt: null,
    verificationStatus: "DOCUMENT_MATCHED",
    itineraryStatus: "ACTIVE",
    isVisible: true,
    intentions: [],
    discoveryClosesAt: "2099-05-10T06:00:00Z",
    discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
    discoveryOpen: true,
    visibleTravellerCount: 2,
    ...overrides,
  };
}

describe("intentions and journey helpers", () => {
  it("maps every TravelIntention enum code to the exact UI label", () => {
    expect(TRAVEL_INTENTIONS.map((i) => i.code)).toEqual([
      "AIRPORT_COFFEE",
      "SHARE_A_RIDE",
      "CASUAL_CONVERSATION",
      "PROFESSIONAL_NETWORKING",
      "EXPLORE_DESTINATION",
      "JUST_BROWSING",
    ]);
    expect(getIntentionLabel("AIRPORT_COFFEE")).toBe("Airport coffee");
    expect(getIntentionLabel("SHARE_A_RIDE")).toBe("Share an airport cab");
    expect(getIntentionLabel("CASUAL_CONVERSATION")).toBe("Good conversations");
    expect(getIntentionLabel("PROFESSIONAL_NETWORKING")).toBe("Networking");
    expect(getIntentionLabel("EXPLORE_DESTINATION")).toBe("Explore together");
    expect(getIntentionLabel("JUST_BROWSING")).toBe("Just looking around");
    expect(
      normalizeIntentions(["JUST_BROWSING", "AIRPORT_COFFEE", "AIRPORT_COFFEE"]),
    ).toEqual(["AIRPORT_COFFEE", "JUST_BROWSING"]);
    expect(formatSharedIntentionsSummary(["AIRPORT_COFFEE"])).toBe(
      "Also looking for airport coffee",
    );
    expect(
      formatSharedIntentionsSummary(["AIRPORT_COFFEE", "SHARE_A_RIDE"]),
    ).toBe("2 shared intentions");
    expect(formatSharedInterestsSummary(["Music", "Coffee"])).toBe(
      "2 shared interests",
    );
  });

  it("selects nearest upcoming ACTIVE open trip sorted by discoveryClosesAt, departureDate, then id", () => {
    const cancelled = makeTrip({ itineraryId: 1, itineraryStatus: "CANCELLED", discoveryClosesAt: "2099-01-01T00:00:00Z" });
    const closed = makeTrip({ itineraryId: 2, discoveryOpen: false, discoveryClosesAt: "2099-01-02T00:00:00Z" });
    const tieB = makeTrip({ itineraryId: 9, discoveryClosesAt: "2099-05-10T06:00:00Z", departureDate: "2099-05-10" });
    const tieA = makeTrip({ itineraryId: 4, discoveryClosesAt: "2099-05-10T06:00:00Z", departureDate: "2099-05-10" });
    const later = makeTrip({ itineraryId: 3, discoveryClosesAt: "2099-06-01T06:00:00Z", departureDate: "2099-06-01" });

    const { upcoming, history } = splitTrips([later, tieB, cancelled, tieA, closed]);
    expect(upcoming.map((t) => t.itineraryId)).toEqual([4, 9, 3]);
    expect(history.map((t) => t.itineraryId)).toEqual([1, 2]);
    expect(selectNearestUpcomingTrip([later, cancelled, tieB, tieA])?.itineraryId).toBe(4);
  });

  it("formats origin timezone schedules, date-only trips without fake times, countdowns, and deep links", () => {
    const ist = formatDepartureSchedule(
      makeTrip({ originAirport: "BLR", departureAt: "2099-05-10T01:30:00Z" }),
      AIRPORTS,
    );
    expect(ist.isDateOnly).toBe(false);
    expect(ist.label).toContain("07:00");

    const unknownZone = formatDepartureSchedule(
      makeTrip({ originAirport: "JFK", departureAt: "2099-05-10T06:00:00Z" }),
      AIRPORTS,
    );
    expect(unknownZone.label).toContain("UTC");

    const dateOnlyClosed = formatDepartureSchedule(
      makeTrip({ departureAt: null, discoveryOpen: false, discoveryCutoffBasis: "DATE_ONLY" }),
      AIRPORTS,
    );
    expect(dateOnlyClosed.isDateOnly).toBe(true);
    expect(dateOnlyClosed.label).toContain("Discovery closed / timing unavailable");

    expect(
      formatCountdown("2099-05-10T06:00:00Z", Date.parse("2099-05-10T03:30:00Z")),
    ).toBe("In 2h 30m");
    expect(
      formatCountdown("2099-05-10T03:00:00Z", Date.parse("2099-05-10T03:30:00Z")),
    ).toBeNull();

    expect(buildExploreDeepLink(makeTrip({}))).toBe(
      "/travel?flightNumber=6E100&departureDate=2099-05-10&originAirport=BLR&destinationAirport=CCU",
    );
  });
});
