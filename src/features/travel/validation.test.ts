import { describe, expect, it } from "vitest";
import { parseFlightSearchResponse } from "./flightParser";
import {
  buildFlightSearchQuery,
  buildTravellerDiscoveryQuery,
  flightToDiscoveryParams,
  flightToTripPayload,
  formatCanonicalFlightNumber,
  isFlightSearchFormValid,
  isValidDepartureDate,
  parseFlightNumberInput,
  toFlightSearchParams,
} from "./validation";

describe("travel validation", () => {
  it("validates departure date format while temporarily allowing past dates", () => {
    expect(isValidDepartureDate("")).toBe(false);
    expect(isValidDepartureDate("not-a-date")).toBe(false);
    expect(isValidDepartureDate("2026-12-22")).toBe(true);
    expect(isValidDepartureDate("2026-12-23")).toBe(true);
    expect(isValidDepartureDate("2026-12-25")).toBe(true);
  });

  it("validates route search mode requiring distinct airports and date", () => {
    const base = {
      mode: "route" as const,
      originAirport: "DEL",
      destinationAirport: "CCU",
      flightNumber: "",
      departureDate: "2026-12-25",
    };

    expect(isFlightSearchFormValid(base)).toBe(true);
    expect(isFlightSearchFormValid({ ...base, destinationAirport: "DEL" })).toBe(
      false,
    );
    expect(isFlightSearchFormValid({ ...base, departureDate: "" })).toBe(false);
  });

  it("parses combined airline code and flight number inputs", () => {
    expect(parseFlightNumberInput("AI9533")).toEqual({
      airlineCode: "AI",
      flightNumber: "9533",
    });
    expect(parseFlightNumberInput("ai 9533")).toEqual({
      airlineCode: "AI",
      flightNumber: "9533",
    });
    expect(parseFlightNumberInput("  AI-9533  ")).toEqual({
      airlineCode: "AI",
      flightNumber: "9533",
    });
    expect(parseFlightNumberInput("AI - 9533")).toEqual({
      airlineCode: "AI",
      flightNumber: "9533",
    });
    expect(parseFlightNumberInput("6E930")).toEqual({
      airlineCode: "6E",
      flightNumber: "930",
    });
    expect(parseFlightNumberInput("U2 1234")).toEqual({
      airlineCode: "U2",
      flightNumber: "1234",
    });
    expect(parseFlightNumberInput("9I601")).toEqual({
      airlineCode: "9I",
      flightNumber: "601",
    });
    expect(parseFlightNumberInput("S712")).toEqual({
      airlineCode: "S7",
      flightNumber: "12",
    });
    expect(parseFlightNumberInput("AKJ123")).toEqual({
      airlineCode: "AKJ",
      flightNumber: "123",
    });
    expect(parseFlightNumberInput("AKJ 123")).toEqual({
      airlineCode: "AKJ",
      flightNumber: "123",
    });
    expect(parseFlightNumberInput("6E123A")).toEqual({
      airlineCode: "6E",
      flightNumber: "123A",
    });
    expect(parseFlightNumberInput("AI1")).toEqual({
      airlineCode: "AI",
      flightNumber: "1",
    });

    expect(parseFlightNumberInput("")).toBeNull();
    expect(parseFlightNumberInput("AI")).toBeNull();
    expect(parseFlightNumberInput("6E")).toBeNull();
    expect(parseFlightNumberInput("9533")).toBeNull();
    expect(parseFlightNumberInput("AIRINDIA")).toBeNull();
    expect(parseFlightNumberInput("ABCD123")).toBeNull();
    expect(parseFlightNumberInput("A1B123")).toBeNull();
    expect(parseFlightNumberInput("12A123")).toBeNull();
    expect(parseFlightNumberInput("AI--9533")).toBeNull();
    expect(parseFlightNumberInput("AI 95 33")).toBeNull();
    expect(parseFlightNumberInput("AI 123456789")).toBeNull();
    expect(parseFlightNumberInput("AI 9533AB")).toBeNull();
    expect(parseFlightNumberInput("BZ* 102")).toBeNull();
  });

  it("validates flight number search mode from a single combined field and date", () => {
    const base = {
      mode: "flight" as const,
      originAirport: "",
      destinationAirport: "",
      flightNumber: "AI 9533",
      departureDate: "2026-12-25",
    };

    expect(isFlightSearchFormValid(base)).toBe(true);
    expect(isFlightSearchFormValid({ ...base, flightNumber: "AI9533" })).toBe(
      true,
    );
    expect(isFlightSearchFormValid({ ...base, flightNumber: "" })).toBe(false);
    expect(isFlightSearchFormValid({ ...base, flightNumber: "AI" })).toBe(false);
    expect(isFlightSearchFormValid({ ...base, flightNumber: "9533" })).toBe(
      false,
    );
    expect(isFlightSearchFormValid({ ...base, departureDate: "" })).toBe(false);
  });

  it("builds exact flight search query strings matching the API contract", () => {
    expect(
      buildFlightSearchQuery(
        toFlightSearchParams({
          mode: "flight",
          originAirport: "",
          destinationAirport: "",
          flightNumber: "ai 9533",
          departureDate: "2026-12-25",
        }),
      ),
    ).toBe("airlineCode=AI&flightNumber=9533&departureDate=2026-12-25");

    expect(
      buildFlightSearchQuery(
        toFlightSearchParams({
          mode: "flight",
          originAirport: "",
          destinationAirport: "",
          flightNumber: "AKJ123",
          departureDate: "2026-12-25",
        }),
      ),
    ).toBe("airlineCode=AKJ&flightNumber=123&departureDate=2026-12-25");

    expect(() =>
      toFlightSearchParams({
        mode: "flight",
        originAirport: "",
        destinationAirport: "",
        flightNumber: "INVALID",
        departureDate: "2026-12-25",
      }),
    ).toThrow();

    expect(
      buildFlightSearchQuery(
        toFlightSearchParams({
          mode: "route",
          originAirport: "BLR",
          destinationAirport: "CCU",
          flightNumber: "",
          departureDate: "2026-12-25",
        }),
      ),
    ).toBe("originAirport=BLR&destinationAirport=CCU&departureDate=2026-12-25");
  });

  it("converts a selected FlightOption into a TripSearchPayload", () => {
    const payload = flightToTripPayload({
      id: "6E-930-1",
      originAirport: "DEL",
      destinationAirport: "CCU",
      airlineCode: "6E",
      displayAirlineCode: "6E",
      flightNumber: "930",
      departureAt: "2026-12-24T21:30:00.000Z",
      departureTimeLabel: "03:00",
      arrivesNextDay: false,
      isCodeshare: false,
      codeshareLabels: [],
    });

    expect(payload).toEqual({
      originAirport: "DEL",
      destinationAirport: "CCU",
      airlineCode: "6E",
      flightNumber: "930",
      departureAt: "2026-12-24T21:30:00.000Z",
    });
  });

  it("formats canonical flight numbers and GET /travellers query parameters", () => {
    expect(formatCanonicalFlightNumber("6E", "930")).toBe("6E930");
    expect(formatCanonicalFlightNumber("AI", "AI9533")).toBe("AI9533");

    const params = flightToDiscoveryParams(
      {
        id: "6E-930-1",
        originAirport: "DEL",
        destinationAirport: "CCU",
        airlineCode: "6E",
        displayAirlineCode: "6E",
        flightNumber: "930",
        departureDate: "2026-12-25",
        departureAt: "2026-12-24T21:30:00.000Z",
        departureTimeLabel: "03:00",
        arrivesNextDay: false,
        isCodeshare: false,
        codeshareLabels: [],
      },
      "2026-12-24",
    );

    expect(buildTravellerDiscoveryQuery(params)).toBe(
      "flightNumber=6E930&departureDate=2026-12-25&originAirport=DEL&destinationAirport=CCU",
    );

    expect(
      buildTravellerDiscoveryQuery({
        ...params,
        limit: 20,
        afterUserId: "11111111-1111-1111-1111-111111111111",
      }),
    ).toBe(
      "flightNumber=6E930&departureDate=2026-12-25&originAirport=DEL&destinationAirport=CCU&limit=20&afterUserId=11111111-1111-1111-1111-111111111111",
    );
  });
});

describe("parseFlightSearchResponse", () => {
  it("parses header airports, operating flights, codeshare grouping, BZ*, and overnight rollover", () => {
    const result = parseFlightSearchResponse({
      data: {
        header: {
          date: "25-Dec-2026",
          title:
            "(DEL) Delhi Indira Gandhi International Airport - (CCU) Kolkata Netaji Subhas Chandra Bose Intl Airport",
          departureAirport: {
            fs: "DEL",
            iata: "DEL",
            city: "Delhi",
            name: "Delhi Indira Gandhi International Airport",
            timeZoneRegionName: "Asia/Kolkata",
          },
          arrivalAirport: {
            fs: "CCU",
            iata: "CCU",
            city: "Kolkata",
            name: "Kolkata Netaji Subhas Chandra Bose Intl Airport",
            timeZoneRegionName: "Asia/Kolkata",
          },
        },
        flights: [
          {
            sortTime: "2026-12-24T21:30:00.000Z",
            departureTime: { timeAMPM: "3:00AM", time24: "03:00" },
            arrivalTime: { timeAMPM: "5:10AM", time24: "05:10" },
            carrier: { fs: "6E", name: "IndiGo", flightNumber: "930" },
            operatedBy: null,
            url: "/flight-tracker/6E/930?year=2026&month=12&date=25&flightId=1426851177",
          },
          {
            sortTime: "2026-12-24T21:30:00.000Z",
            departureTime: { timeAMPM: "3:00AM", time24: "03:00" },
            arrivalTime: { timeAMPM: "5:10AM", time24: "05:10" },
            carrier: { fs: "AA", name: "American Airlines", flightNumber: "9177" },
            operatedBy: "Operated by IndiGo 930",
            url: "/flight-tracker/AA/9177?year=2026&month=12&date=25&flightId=1426851177",
            isCodeshare: true,
          },
          {
            sortTime: "2026-12-25T00:55:00.000Z",
            departureTime: { timeAMPM: "6:25AM", time24: "06:25" },
            arrivalTime: { timeAMPM: "8:35AM", time24: "08:35" },
            carrier: { fs: "BZ*", name: "Blue Dart Aviation", flightNumber: "102" },
            operatedBy: null,
            url: "/flight-tracker/BZ*/102?year=2026&month=12&date=25&flightId=1426869281",
          },
          {
            sortTime: "2026-12-25T16:45:00.000Z",
            departureTime: { timeAMPM: "10:15PM", time24: "22:15" },
            arrivalTime: { timeAMPM: "12:25AM", time24: "00:25" },
            carrier: { fs: "6E", name: "IndiGo", flightNumber: "389" },
            operatedBy: null,
            url: "/flight-tracker/6E/389?year=2026&month=12&date=25&flightId=1426849540",
          },
        ],
      },
    });

    expect(result.header).toMatchObject({
      date: "25-Dec-2026",
      originAirport: "DEL",
      originCity: "Delhi",
      destinationAirport: "CCU",
      destinationCity: "Kolkata",
    });

    expect(result.flights).toHaveLength(4);

    // Operating IndiGo 930 collects its codeshare partner
    expect(result.flights[0]).toMatchObject({
      originAirport: "DEL",
      destinationAirport: "CCU",
      airlineCode: "6E",
      airlineName: "IndiGo",
      flightNumber: "930",
      flightId: "1426851177",
      departureTimeLabel: "03:00",
      arrivalTimeLabel: "05:10",
      arrivesNextDay: false,
      durationLabel: "2h 10m",
      isCodeshare: false,
      codeshareLabels: ["AA 9177"],
    });

    // Codeshare row preserved with unique ID
    expect(result.flights[1].isCodeshare).toBe(true);
    expect(result.flights[1].operatedBy).toBe("Operated by IndiGo 930");
    expect(result.flights[1].id).not.toBe(result.flights[0].id);

    // BZ* sanitized for traveller search payload while preserving display code
    expect(result.flights[2]).toMatchObject({
      displayAirlineCode: "BZ*",
      airlineCode: "BZ",
      flightNumber: "102",
    });

    // Midnight rollover handled accurately
    expect(result.flights[3]).toMatchObject({
      departureTimeLabel: "22:15",
      arrivalTimeLabel: "00:25",
      arrivesNextDay: true,
      durationLabel: "2h 10m",
    });
  });

  it("unwraps double-nested { source, data: { data } } FLIGHT_ROUTE_OPTIONS", () => {
    const result = parseFlightSearchResponse({
      source: "FLIGHT_ROUTE_OPTIONS",
      data: {
        data: {
          header: {
            date: "25-Dec-2026",
            departureAirport: { fs: "DEL", iata: "DEL", city: "Delhi" },
            arrivalAirport: { fs: "CCU", iata: "CCU", city: "Kolkata" },
          },
          flights: [
            {
              sortTime: "2026-12-24T21:30:00.000Z",
              departureTime: { timeAMPM: "3:00AM", time24: "03:00" },
              arrivalTime: { timeAMPM: "5:10AM", time24: "05:10" },
              carrier: { fs: "6E", name: "IndiGo", flightNumber: "930" },
              operatedBy: null,
              url: "/flight-tracker/6E/930?flightId=1426851177",
            },
          ],
        },
      },
    });

    expect(result.header?.originAirport).toBe("DEL");
    expect(result.flights).toHaveLength(1);
    expect(result.flights[0].flightNumber).toBe("930");
  });

  it("parses double-nested FLIGHT_DETAILS response from flight number search", () => {
    const result = parseFlightSearchResponse({
      source: "FLIGHT_DETAILS",
      data: {
        data: {
          flightId: 1426891733,
          sortTime: "2026-12-25T01:35:00.000Z",
          status: { status: "Scheduled", statusDescription: "On time" },
          resultHeader: {
            statusDescription: "On time",
            carrier: { name: "Air India", fs: "AI" },
            flightNumber: "9533",
            departureAirportFS: "BLR",
            arrivalAirportFS: "CCU",
          },
          operatedBy: "Operated by Air India Express 1131",
          departureAirport: {
            iata: "BLR",
            city: "Bengaluru",
            terminal: "2",
            times: {
              scheduled: { time: "7:05", ampm: "AM", time24: "07:05" },
            },
          },
          arrivalAirport: {
            iata: "CCU",
            city: "Kolkata",
            terminal: null,
            times: {
              scheduled: { time: "9:40", ampm: "AM", time24: "09:40" },
            },
          },
          additionalFlightInfo: {
            equipment: { name: "Boeing 737MAX 8 Passenger" },
            flightDuration: "2h 35m",
          },
        },
      },
    });

    expect(result.header).toMatchObject({
      originAirport: "BLR",
      originCity: "Bengaluru",
      destinationAirport: "CCU",
      destinationCity: "Kolkata",
    });
    expect(result.flights).toHaveLength(1);
    expect(result.flights[0]).toMatchObject({
      flightId: "1426891733",
      originAirport: "BLR",
      originTerminal: "T2",
      destinationAirport: "CCU",
      airlineCode: "AI",
      airlineName: "Air India",
      flightNumber: "9533",
      departureTimeLabel: "07:05",
      arrivalTimeLabel: "09:40",
      durationLabel: "2h 35m",
      statusLabel: "On time",
      aircraftName: "Boeing 737MAX 8 Passenger",
      isCodeshare: true,
      operatedBy: "Operated by Air India Express 1131",
    });
  });

  it("handles empty or invalid payloads gracefully", () => {
    expect(parseFlightSearchResponse(null)).toEqual({ flights: [] });
    expect(parseFlightSearchResponse({ data: { flights: [{}] } })).toEqual({
      flights: [],
    });
  });
});
