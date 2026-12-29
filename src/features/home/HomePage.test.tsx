// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ItineraryResponse } from "@/types/travel";
import type * as TravelApi from "@/features/travel/api";
import { HomePage } from "./HomePage";

const fetchItinerariesMock = vi.fn<() => Promise<ItineraryResponse[]>>();
const patchPreferencesMock = vi.fn();

vi.mock("@/features/travel/api", async () => {
  const actual = await vi.importActual<typeof TravelApi>("@/features/travel/api");
  return {
    ...actual,
    fetchAirports: vi.fn().mockResolvedValue([
      { id: 1, iataCode: "BLR", name: "Kempegowda", city: "Bengaluru", countryCode: "IN" },
      { id: 2, iataCode: "CCU", name: "NSCBI", city: "Kolkata", countryCode: "IN" },
    ]),
    fetchItineraries: () => fetchItinerariesMock(),
    patchItineraryPreferences: (...args: unknown[]) => patchPreferencesMock(...args),
  };
});

afterEach(() => {
  cleanup();
  fetchItinerariesMock.mockReset();
  patchPreferencesMock.mockReset();
});

function renderHome() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <HomePage userId="u1" name="Alex Rivera" />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("HomePage", () => {
  it("shows empty no-trip state with Add a flight CTA", async () => {
    fetchItinerariesMock.mockResolvedValue([]);
    renderHome();

    expect(await screen.findByText("Welcome back, Alex")).toBeTruthy();
    const ctas = await screen.findAllByRole("link", { name: /Add a flight/i });
    expect(ctas.some((el) => el.getAttribute("href") === "/travel")).toBe(true);
  });

  it("never shows zero count on API failure and supports retry", async () => {
    fetchItinerariesMock
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValueOnce([]);
    renderHome();

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByText("0")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Start with your next flight")).toBeTruthy();
  });

  it("renders hero journey, hidden matched visibility action, intentions editing, and other upcoming trips", async () => {
    const hero: ItineraryResponse = {
      id: 11,
      flightId: 101,
      flightNumber: "6E930",
      departureDate: "2099-12-25",
      originAirport: "BLR",
      destinationAirport: "CCU",
      departureAt: "2099-12-25T01:30:00Z",
      verificationStatus: "DOCUMENT_MATCHED",
      verificationMethod: "BARCODE",
      itineraryStatus: "ACTIVE",
      isVisible: false,
      intentions: ["AIRPORT_COFFEE"],
      discoveryClosesAt: "2099-12-25T01:30:00Z",
      discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
      discoveryOpen: true,
      visibleTravellerCount: 0,
    };
    const second: ItineraryResponse = {
      ...hero,
      id: 12,
      flightId: 102,
      flightNumber: "AI202",
      departureDate: "2099-12-30",
      departureAt: null,
      discoveryClosesAt: "2099-12-29T18:30:00Z",
      discoveryCutoffBasis: "DATE_ONLY",
      visibleTravellerCount: 2,
    };
    fetchItinerariesMock.mockResolvedValue([second, hero]);
    patchPreferencesMock
      .mockResolvedValueOnce({ ...hero, isVisible: true })
      .mockResolvedValueOnce({ ...hero, isVisible: true, intentions: ["AIRPORT_COFFEE", "SHARE_A_RIDE"] });

    renderHome();

    expect((await screen.findAllByText("Bengaluru to Kolkata")).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole("link", { name: /See who's flying/i })[0].getAttribute("href"),
    ).toContain("flightNumber=6E930");
    expect(screen.getByText(/Nobody here yet/i)).toBeTruthy();
    expect(screen.queryByText(/notify you/i)).toBeNull();
    expect(screen.getByText("Other upcoming trips")).toBeTruthy();
    expect(screen.getByRole("link", { name: /View all trips/i }).getAttribute("href")).toBe("/trips");

    // Inline "What others see" disclosure reports actual DTO fields truthfully.
    expect(screen.getByText("What others see")).toBeTruthy();
    expect(screen.getByText(/not shown to others/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Make my trip visible" }));
    await waitFor(() => {
      expect(patchPreferencesMock).toHaveBeenCalledWith(11, { isVisible: true });
    });

    // Travel vibe starts collapsed showing saved summary; expand to edit.
    expect(screen.getByText("Airport coffee")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Share a cab" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edit vibe" }));

    fireEvent.click(screen.getByRole("button", { name: "Share a cab" }));
    fireEvent.click(screen.getByRole("button", { name: "Save vibe" }));
    await waitFor(() => {
      expect(patchPreferencesMock).toHaveBeenLastCalledWith(11, {
        intentions: ["AIRPORT_COFFEE", "SHARE_A_RIDE"],
      });
    });
    expect(screen.queryByRole("button", { name: "Share a cab" })).toBeNull();
  });
});
