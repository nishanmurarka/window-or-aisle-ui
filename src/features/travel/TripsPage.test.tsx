// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ItineraryResponse } from "@/types/travel";
import type * as TravelApi from "./api";
import { TripsPage } from "./TripsPage";

const fetchItinerariesMock = vi.fn<() => Promise<ItineraryResponse[]>>();
const patchPreferencesMock = vi.fn();

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof TravelApi>("./api");
  return {
    ...actual,
    fetchAirports: vi.fn().mockResolvedValue([]),
    fetchItineraries: () => fetchItinerariesMock(),
    patchItineraryPreferences: (...args: unknown[]) =>
      patchPreferencesMock(...args),
  };
});

afterEach(() => {
  cleanup();
  fetchItinerariesMock.mockReset();
  patchPreferencesMock.mockReset();
});

function renderTrips() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <TripsPage userId="u-1" />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("TripsPage", () => {
  it("splits upcoming open trips from closed/past/cancelled history, hides discover CTA on closed trips, and allows hiding past trips", async () => {
    const items: ItineraryResponse[] = [
      {
        id: 1,
        flightId: 11,
        flightNumber: "6E930",
        departureDate: "2099-12-25",
        originAirport: "DEL",
        destinationAirport: "CCU",
        departureAt: "2099-12-25T06:00:00Z",
        verificationStatus: "DOCUMENT_MATCHED",
        verificationMethod: "BARCODE",
        itineraryStatus: "ACTIVE",
        isVisible: true,
        intentions: ["AIRPORT_COFFEE"],
        discoveryClosesAt: "2099-12-25T06:00:00Z",
        discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
        discoveryOpen: true,
        visibleTravellerCount: 3,
      },
      {
        id: 2,
        flightId: 12,
        flightNumber: "AI9533",
        departureDate: "2099-12-28",
        originAirport: "BLR",
        destinationAirport: "CCU",
        verificationStatus: "UNVERIFIED",
        itineraryStatus: "ACTIVE",
        isVisible: false,
        intentions: [],
        discoveryClosesAt: "2099-12-27T18:30:00Z",
        discoveryCutoffBasis: "DATE_ONLY",
        discoveryOpen: true,
        visibleTravellerCount: 1,
      },
      {
        id: 3,
        flightId: 13,
        flightNumber: "IX1131",
        departureDate: "2026-11-01",
        originAirport: "BOM",
        destinationAirport: "DEL",
        verificationStatus: "DOCUMENT_MATCHED",
        itineraryStatus: "ACTIVE",
        isVisible: true,
        intentions: [],
        discoveryClosesAt: "2026-10-31T18:30:00Z",
        discoveryCutoffBasis: "DATE_ONLY",
        discoveryOpen: false,
        visibleTravellerCount: 0,
      },
      {
        id: 4,
        flightId: 14,
        flightNumber: "6E5191",
        departureDate: "2026-10-15",
        originAirport: "DEL",
        destinationAirport: "BLR",
        verificationStatus: "DOCUMENT_MATCHED",
        verificationMethod: "BARCODE",
        itineraryStatus: "COMPLETED",
        isVisible: false,
        intentions: [],
        discoveryClosesAt: "2026-10-15T05:00:00Z",
        discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
        discoveryOpen: false,
        visibleTravellerCount: 0,
      },
    ];
    fetchItinerariesMock.mockResolvedValue(items);
    patchPreferencesMock.mockResolvedValueOnce({ ...items[2], isVisible: false });

    renderTrips();

    expect(
      await screen.findByRole(
        "heading",
        { name: "Upcoming trips" },
        { timeout: 4000 },
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Past, closed & cancelled" }),
    ).toBeTruthy();

    // Prominent Add a flight button in header.
    expect(
      screen.getByRole("link", { name: /Add a flight/i }).getAttribute("href"),
    ).toBe("/travel");

    // Only upcoming open trips expose /travel deep links (never closed history trips).
    const seeLinks = screen.getAllByRole("link", {
      name: /See who's flying/i,
    });
    expect(seeLinks).toHaveLength(1);
    expect(seeLinks[0].getAttribute("href")).toContain("/travel?");
    expect(seeLinks[0].getAttribute("href")).toContain("flightNumber=6E930");

    const viewFlightLinks = screen.getAllByRole("link", { name: /View flight/i });
    expect(viewFlightLinks).toHaveLength(1);
    expect(viewFlightLinks[0].getAttribute("href")).toContain("flightNumber=AI9533");

    // Sentence-case status pill; no "{n} vibes selected" clutter on compact trip card.
    expect(screen.getByText("Completed")).toBeTruthy();
    expect(screen.queryByText(/vibes? selected/i)).toBeNull();

    // Closed visible trip does not claim to be visible to others.
    expect(screen.queryByText("Private on this flight")).toBeNull();
    expect(screen.queryByText(/Visibility is separate from verification/i)).toBeNull();

    // Date-only closed trip uses accurate phrasing, never "Departed".
    expect(
      screen.getAllByText(/Discovery closed \/ timing unavailable/i).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Departed/i)).toBeNull();

    // Hiding a visible past/closed trip remains allowed.
    const hideButtons = screen.getAllByRole("button", { name: "Hide my trip" });
    expect(hideButtons).toHaveLength(2);
    fireEvent.click(hideButtons[1]);
    await waitFor(() => {
      expect(patchPreferencesMock).toHaveBeenCalledWith(3, { isVisible: false });
    });
  });

  it("shows an error state and retries fetching itineraries", async () => {
    fetchItinerariesMock
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce([]);

    renderTrips();

    expect(
      await screen.findByRole("alert", undefined, { timeout: 4000 }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(screen.getByText("No trips yet")).toBeTruthy();
    });
    expect(fetchItinerariesMock).toHaveBeenCalledTimes(2);
  });
});
