import { describe, expect, it } from "vitest";
import type { Airport } from "@/types/travel";
import {
  MAX_AIRPORT_SUGGESTIONS,
  formatAirportDisplay,
  searchAirports,
} from "./airportSearch";

const SAMPLE_AIRPORTS: Airport[] = [
  {
    id: 1,
    iataCode: "BLR",
    name: "Kempegowda International Airport",
    city: "Bengaluru",
    countryCode: "IN",
  },
  {
    id: 2,
    iataCode: "DEL",
    name: "Indira Gandhi International Airport",
    city: "Delhi",
    countryCode: "IN",
  },
  {
    id: 3,
    iataCode: "CCU",
    name: "Netaji Subhas Chandra Bose Intl Airport",
    city: "Kolkata",
    countryCode: "IN",
  },
  {
    id: 4,
    iataCode: "BOM",
    name: "Chhatrapati Shivaji Maharaj International Airport",
    city: "Mumbai",
    countryCode: "IN",
  },
  {
    id: 5,
    iataCode: "MAA",
    name: "Chennai International Airport",
    city: "Chennai",
    countryCode: "IN",
  },
  {
    id: 6,
    iataCode: "ADE",
    name: "Aden International Airport",
    city: "Aden",
    countryCode: "YE",
  },
  {
    id: 7,
    iataCode: "DLP",
    name: "Delport Airport",
    city: "Delport",
    countryCode: "US",
  },
  {
    id: 8,
    iataCode: "XDL",
    name: "Middle Dell Field",
    city: "Oakridge",
    countryCode: "US",
  },
  {
    id: 9,
    iataCode: "ZRH",
    name: "Zürich Airport",
    city: "Zürich",
    countryCode: "CH",
  },
  {
    id: 10,
    iataCode: "AGP",
    name: "Málaga-Costa del Sol Airport",
    city: "Málaga",
    countryCode: "ES",
  },
  {
    id: 11,
    iataCode: "JFK",
    name: "John F. Kennedy International Airport",
    city: "New York",
    countryCode: "US",
  },
];

describe("searchAirports", () => {
  it("returns no suggestions for queries shorter than two characters", () => {
    expect(searchAirports(SAMPLE_AIRPORTS, "")).toEqual([]);
    expect(searchAirports(SAMPLE_AIRPORTS, " ")).toEqual([]);
    expect(searchAirports(SAMPLE_AIRPORTS, "b")).toEqual([]);
  });

  it("prioritizes exact IATA, then IATA prefix, then city/alias, then name/partial", () => {
    const results = searchAirports(SAMPLE_AIRPORTS, "del");
    expect(results.map((airport) => airport.iataCode)).toEqual([
      "DEL", // exact IATA
      "DLP", // city prefix ("Delport")
      "AGP", // word prefix ("del" in "Costa del Sol")
      "XDL", // word prefix ("Dell" in "Middle Dell Field")
    ]);

    const prefixResults = searchAirports(SAMPLE_AIRPORTS, "de");
    expect(prefixResults[0].iataCode).toBe("DEL");
  });

  it("supports case-insensitive, diacritic-insensitive, and common city alias matches", () => {
    expect(searchAirports(SAMPLE_AIRPORTS, "bangalore")[0]?.iataCode).toBe("BLR");
    expect(searchAirports(SAMPLE_AIRPORTS, "BOMBAY")[0]?.iataCode).toBe("BOM");
    expect(searchAirports(SAMPLE_AIRPORTS, "Calcutta")[0]?.iataCode).toBe("CCU");
    expect(searchAirports(SAMPLE_AIRPORTS, "madras")[0]?.iataCode).toBe("MAA");
    expect(searchAirports(SAMPLE_AIRPORTS, "nyc")[0]?.iataCode).toBe("JFK");
    expect(searchAirports(SAMPLE_AIRPORTS, "malaga")[0]?.iataCode).toBe("AGP");
    expect(searchAirports(SAMPLE_AIRPORTS, "zurich")[0]?.iataCode).toBe("ZRH");
  });

  it("excludes the opposite selected airport and limits results to 10", () => {
    expect(
      searchAirports(SAMPLE_AIRPORTS, "BLR", { excludeIataCode: "BLR" }),
    ).toEqual([]);

    const manyAirports: Airport[] = Array.from({ length: 25 }, (_, index) => ({
      id: 100 + index,
      iataCode: `A${String(index).padStart(2, "0")}`,
      name: `Alpha Airport ${index}`,
      city: `Alpha City ${index}`,
      countryCode: "IN",
    }));

    expect(searchAirports(manyAirports, "alpha")).toHaveLength(
      MAX_AIRPORT_SUGGESTIONS,
    );
  });

  it("formats selected display text cleanly", () => {
    expect(formatAirportDisplay(SAMPLE_AIRPORTS[0])).toBe("Bengaluru (BLR)");
  });
});
