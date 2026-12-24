# Flight Search Response Contract (`GET /api/v1/flights/search`)

This document describes the exact JSON response shapes that the Window or Aisle frontend parses from `GET /api/v1/flights/search`. It is intended for keeping `MockFlightProvider` (and any future flight provider) aligned with the frontend's parsers.

## Request Modes

| Mode | Query Parameters |
| --- | --- |
| Route search | `originAirport=BLR&destinationAirport=CCU&departureDate=2026-12-25` |
| Flight-number search | `airlineCode=AI&flightNumber=9533&departureDate=2026-12-25` |

## Response Envelope & Parser Selection

The backend returns `LookupResult`:

```json
{
  "source": "FLIGHT_ROUTE_OPTIONS | FLIGHT_DETAILS | MOCK",
  "data": {}
}
```

Before parsing, the frontend unwraps up to 3 nested `.data` objects (so `{ source, data: inner }`, `{ source, data: { data: inner } }`, and direct `inner` are all accepted) and then selects **one** parser using this check order (it does **not** fall back to another parser if the chosen branch has malformed fields):

1. **Flat Mock format** (`parseMockFlights`): selected if `inner.mock === true` and `inner.flights` is an array, **or** if `inner.flights` is non-empty and `inner.flights[0]` has `carrierCode` or `flightDigits` without a nested `carrier` object.
2. **Flight details** (`parseFlightDetails`): selected if `source === "FLIGHT_DETAILS"`, **or** `inner` contains `"resultHeader"` or `"flightId"`.
3. **Route options** (`parseRouteOptions`): default fallback.

To make `MockFlightProvider` behave identically to the third-party production provider, return **Format 1** for route searches and **Format 2** for flight-number searches (without `"mock": true`).

---

## 1. Route Search (`FLIGHT_ROUTE_OPTIONS`)

Recommended for `originAirport` + `destinationAirport` + `departureDate` lookups.

### Example Payload

```json
{
  "source": "FLIGHT_ROUTE_OPTIONS",
  "data": {
    "header": {
      "date": "25-Dec-2026",
      "title": "(BLR) Bengaluru Kempegowda International Airport - (CCU) Kolkata Netaji Subhas Chandra Bose Intl Airport",
      "departureAirport": {
        "fs": "BLR",
        "iata": "BLR",
        "city": "Bengaluru",
        "name": "Bengaluru Kempegowda International Airport",
        "timeZoneRegionName": "Asia/Kolkata"
      },
      "arrivalAirport": {
        "fs": "CCU",
        "iata": "CCU",
        "city": "Kolkata",
        "name": "Kolkata Netaji Subhas Chandra Bose Intl Airport",
        "timeZoneRegionName": "Asia/Kolkata"
      }
    },
    "flights": [
      {
        "sortTime": "2026-12-25T01:35:00.000Z",
        "departureTime": { "time24": "07:05", "timeAMPM": "7:05AM" },
        "arrivalTime": { "time24": "09:40", "timeAMPM": "9:40AM" },
        "carrier": {
          "fs": "6E",
          "name": "IndiGo",
          "flightNumber": "930"
        },
        "operatedBy": null,
        "url": "/flight-tracker/6E/930?year=2026&month=12&date=25&flightId=1000000001",
        "isCodeshare": false
      },
      {
        "sortTime": "2026-12-25T01:35:00.000Z",
        "departureTime": { "time24": "07:05", "timeAMPM": "7:05AM" },
        "arrivalTime": { "time24": "09:40", "timeAMPM": "9:40AM" },
        "carrier": {
          "fs": "AA",
          "name": "American Airlines",
          "flightNumber": "9177"
        },
        "operatedBy": "Operated by IndiGo 930",
        "url": "/flight-tracker/AA/9177?year=2026&month=12&date=25&flightId=1000000001",
        "isCodeshare": true
      }
    ]
  }
}
```

### Field Requirements (`data`)

| Field | Required | Notes |
| --- | --- | --- |
| `header` | Optional | Falls back to the queried `originAirport` / `destinationAirport`. If included, provide `departureAirport.iata` (or `fs`) and `arrivalAirport.iata` (or `fs`). |
| `header.date` | Optional | Display string, e.g. `"25-Dec-2026"`. |
| `header.title` | Optional | Human-readable route title. |
| `header.{departure,arrival}Airport.{city,name,timeZoneRegionName}` | Optional | Airport display metadata. |
| `flights` | Yes | Array of flight items. Return `[]` when no flights match. |
| `flights[].sortTime` | **Yes** | Valid ISO-8601 timestamp (items missing or invalid `sortTime` are skipped). |
| `flights[].carrier.fs` | **Yes** | Carrier code, e.g. `"6E"`, `"AI"`, `"AKJ"` (items missing `carrier.fs` are skipped). Non-alphanumeric chars like `*` are stripped for canonical traveller/verify calls while preserved for display. |
| `flights[].carrier.flightNumber` | Recommended | **Digits only** (e.g. `"930"`, **not** `"6E930"`). |
| `flights[].carrier.name` | Optional | Airline display name. |
| `flights[].departureTime.{time24,timeAMPM}` | Optional | `time24` (`"HH:mm"`) is preferred for display, duration, and overnight `+1` detection; falls back to `timeAMPM` or `"—"`. |
| `flights[].arrivalTime.{time24,timeAMPM}` | Optional | If `arrivalTime.time24 < departureTime.time24`, the UI marks `+1` and computes overnight duration across midnight. |
| `flights[].url` | Optional | Only the `flightId` query parameter is read (e.g. `?flightId=1000000001`) to set `flightId` and group codeshares under the operating flight. |
| `flights[].isCodeshare` | Optional | Boolean (`false` by default). Codeshare rows sharing a `flightId` are grouped under the operating flight. |
| `flights[].operatedBy` | Optional | Operating carrier label (e.g. `"Operated by IndiGo 930"`). |

---

## 2. Flight-Number Search (`FLIGHT_DETAILS`)

Recommended for `airlineCode` + `flightNumber` + `departureDate` lookups. Return `"source": "FLIGHT_DETAILS"` (or ensure `data` contains `resultHeader` or `flightId`).

### Example Payload

```json
{
  "source": "FLIGHT_DETAILS",
  "data": {
    "flightId": 1000000001,
    "sortTime": "2026-12-25T01:35:00.000Z",
    "schedule": {
      "scheduledDepartureUTC": "2026-12-25T01:35:00.000Z",
      "scheduledArrivalUTC": "2026-12-25T04:10:00.000Z"
    },
    "status": {
      "status": "Scheduled",
      "statusDescription": "On time"
    },
    "resultHeader": {
      "carrier": { "fs": "AI", "name": "Air India" },
      "flightNumber": "9533",
      "status": "Scheduled",
      "statusDescription": "On time",
      "departureAirportFS": "BLR",
      "arrivalAirportFS": "CCU"
    },
    "ticketHeader": {
      "carrier": { "fs": "AI", "name": "Air India" },
      "flightNumber": "9533"
    },
    "operatedBy": null,
    "departureAirport": {
      "fs": "BLR",
      "iata": "BLR",
      "name": "Bengaluru Kempegowda International Airport",
      "city": "Bengaluru",
      "terminal": "2",
      "timeZoneRegionName": "Asia/Kolkata",
      "times": {
        "scheduled": {
          "time": "7:05",
          "ampm": "AM",
          "time24": "07:05",
          "timezone": "IST"
        }
      }
    },
    "arrivalAirport": {
      "fs": "CCU",
      "iata": "CCU",
      "name": "Kolkata Netaji Subhas Chandra Bose Intl Airport",
      "city": "Kolkata",
      "terminal": null,
      "timeZoneRegionName": "Asia/Kolkata",
      "times": {
        "scheduled": {
          "time": "9:40",
          "ampm": "AM",
          "time24": "09:40",
          "timezone": "IST"
        }
      }
    },
    "additionalFlightInfo": {
      "flightDuration": "2h 35m",
      "equipment": { "name": "Boeing 737MAX 8 Passenger" }
    }
  }
}
```

### Field Requirements (`data`)

| Field | Required | Notes |
| --- | --- | --- |
| `resultHeader.carrier.fs` (or `ticketHeader.carrier.fs`) | **Yes** | Carrier code; without it the frontend returns 0 flights. |
| `sortTime` (or `schedule.scheduledDepartureUTC`) | **Yes** | Valid ISO-8601 timestamp; without it the frontend returns 0 flights. |
| Origin airport code (`departureAirport.iata`, `departureAirport.fs`, or `resultHeader.departureAirportFS`) | **Yes** | 3-letter IATA code; without it the frontend returns 0 flights. |
| Destination airport code (`arrivalAirport.iata`, `arrivalAirport.fs`, or `resultHeader.arrivalAirportFS`) | **Yes** | 3-letter IATA code; without it the frontend returns 0 flights. |
| `resultHeader.flightNumber` (or `ticketHeader.flightNumber`) | Recommended | **Digits only** (e.g. `"9533"`, **not** `"AI9533"`). |
| `flightId` | Optional | Number or string. |
| `operatedBy` | Optional | If non-empty, marks the flight as a codeshare and displays the label. |
| `{departure,arrival}Airport.terminal` | Optional | Normalized to `"T<value>"` (e.g. `"2"` → `"T2"`). |
| `{departure,arrival}Airport.times.scheduled.{time24,time,ampm}` | Optional | `time24` (`"HH:mm"`) is preferred for display and timing calculation. |
| `status.{statusDescription,status}` / `resultHeader.statusDescription` | Optional | Rendered as a status pill (e.g. `"On time"`). |
| `additionalFlightInfo.flightDuration` | Optional | Overrides calculated duration when present. |
| `additionalFlightInfo.equipment.name` | Optional | Aircraft display name. |

Note: Double-wrapping under `data.data` (matching the live third-party provider) is also supported.

---

## 3. Alternate Flat Mock Format (`MOCK`, already supported)

If `MockFlightProvider` keeps returning flat DB rows instead of mirroring Formats 1 and 2 above, this format is also supported by the current frontend for both route and flight-number lookups:

```json
{
  "source": "MOCK",
  "data": {
    "mock": true,
    "flights": [
      {
        "id": 101,
        "flightNumber": "6E930",
        "carrierCode": "6E",
        "flightDigits": "930",
        "departureDate": "2026-12-25",
        "originAirport": "BLR",
        "destinationAirport": "CCU",
        "departureAt": "2026-12-25T07:05:00+05:30",
        "arrivalAt": "2026-12-25T09:40:00+05:30"
      },
      {
        "id": 102,
        "flightNumber": "AI2705",
        "carrierCode": "AI",
        "flightDigits": "2705",
        "departureDate": "2026-12-25",
        "originAirport": "BLR",
        "destinationAirport": "CCU",
        "departureAt": "2026-12-25T22:15:00+05:30",
        "arrivalAt": "2026-12-26T00:50:00+05:30"
      }
    ]
  }
}
```

### Flat Format Notes
- Keep `"mock": true` and `"flights": [...]` under `data` (or `data.data`). Return `[]` when no flights match.
- `flightDigits` is used directly when present; otherwise `carrierCode` is stripped from `flightNumber`.
- `departureAt` / `arrivalAt` accept ISO-8601 strings; send the **local airport offset** (e.g. `+05:30`) if you want local wall-clock times displayed directly, since the parser extracts the `HH:mm` literal immediately after `T`.
- `arrivalAt` may be `null`. Cross-date arrivals automatically render `+1`.
- Duration is computed from `arrivalAt - departureAt` when both parse as valid timestamps.
- If all items share the same `originAirport` and `destinationAirport`, the frontend derives the route header automatically.

---

## Downstream Consistency

When the user selects a flight and invokes either `GET /api/v1/travellers` or `POST /api/v1/itineraries/verify`, the frontend sends the canonical flight identity:

- `flightNumber`: concatenated uppercase carrier code + digits (e.g. `6E930`, `AI9533`)
- `originAirport`: 3-letter uppercase IATA code (e.g. `BLR`)
- `destinationAirport`: 3-letter uppercase IATA code (e.g. `CCU`)
- `departureDate`: `YYYY-MM-DD` (the search form's departure date)
