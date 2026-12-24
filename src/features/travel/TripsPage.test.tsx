// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ItineraryResponse } from "@/types/travel";
import type * as TravelApi from "./api";
import { TripsPage } from "./TripsPage";

const fetchItinerariesMock = vi.fn<() => Promise<ItineraryResponse[]>>();

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof TravelApi>("./api");
  return {
    ...actual,
    fetchItineraries: () => fetchItinerariesMock(),
  };
});

afterEach(() => {
  cleanup();
  fetchItinerariesMock.mockReset();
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
  it("loads itineraries from GET /api/v1/itineraries and exposes View travellers for both verified and unverified active trips", async () => {
    fetchItinerariesMock.mockResolvedValue([
      {
        id: 1,
        flightId: 11,
        flightNumber: "6E930",
        departureDate: "2026-12-25",
        originAirport: "DEL",
        destinationAirport: "CCU",
        verificationStatus: "DOCUMENT_MATCHED",
        verificationMethod: "BARCODE",
        itineraryStatus: "ACTIVE",
        isVisible: true,
      },
      {
        id: 2,
        flightId: 12,
        flightNumber: "AI9533",
        departureDate: "2026-12-28",
        originAirport: "BLR",
        destinationAirport: "CCU",
        verificationStatus: "UNVERIFIED",
        itineraryStatus: "ACTIVE",
        isVisible: false,
      },
      {
        id: 3,
        flightId: 13,
        flightNumber: "IX1131",
        departureDate: "2026-11-01",
        originAirport: "BOM",
        destinationAirport: "DEL",
        verificationStatus: "UNVERIFIED",
        itineraryStatus: "CANCELLED",
        isVisible: false,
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
        isVisible: true,
      },
    ]);

    renderTrips();

    expect(
      await screen.findByRole(
        "heading",
        { name: "Upcoming trips" },
        { timeout: 4000 },
      ),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Needs verification" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Past & cancelled" })).toBeTruthy();

    const viewLinks = screen.getAllByRole("link", { name: /View travellers/i });
    expect(viewLinks).toHaveLength(3);
    expect(viewLinks[0].getAttribute("href")).toContain("flightNumber=6E930");
    expect(viewLinks[1].getAttribute("href")).toContain("flightNumber=AI9533");
    expect(viewLinks[2].getAttribute("href")).toContain("flightNumber=6E5191");
    // Only the ACTIVE matched trip uses MATCHED stub label; COMPLETED matched stays COMPLETED
    expect(screen.getAllByText("MATCHED")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Verify ticket" })).toBeTruthy();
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
      expect(
        screen.getByText("No verified or pending trips yet"),
      ).toBeTruthy();
    });
    expect(fetchItinerariesMock).toHaveBeenCalledTimes(2);
  });
});
