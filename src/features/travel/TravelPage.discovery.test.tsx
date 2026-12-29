// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { TravellerDiscoveryResponse } from "@/types/travel";
import { ApiError } from "@/lib/api-error";
import type * as TravelApi from "./api";
import { TravelPage } from "./TravelPage";

const discoverMock = vi.fn();
const searchFlightsMock = vi.fn();

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof TravelApi>("./api");
  return {
    ...actual,
    fetchAirports: vi.fn().mockResolvedValue([
      { id: 1, iataCode: "BLR", name: "Kempegowda", city: "Bengaluru", countryCode: "IN" },
      { id: 2, iataCode: "CCU", name: "NSCBI", city: "Kolkata", countryCode: "IN" },
    ]),
    fetchItineraries: vi.fn().mockResolvedValue([]),
    discoverTravellers: (...args: unknown[]) => discoverMock(...args),
    searchFlights: (...args: unknown[]) => searchFlightsMock(...args),
  };
});

afterEach(() => {
  cleanup();
  discoverMock.mockReset();
  searchFlightsMock.mockReset();
});

function renderDeepLink(search: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <MemoryRouter initialEntries={[`/travel${search}`]}>
      <QueryClientProvider client={client}>
        <TravelPage userId="u1" name="Alex" />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("TravelPage ranked discovery and stale-cursor recovery", () => {
  const deepLink =
    "?flightNumber=6E930&departureDate=2099-12-25&originAirport=BLR&destinationAirport=CCU";

  it("renders non-UUID-sorted pages unchanged, deduplicates on append, and keeps non-matches visible", async () => {
    const page1: TravellerDiscoveryResponse = {
      viewerAccess: "FULL",
      discoveryOpen: true,
      discoveryClosesAt: "2099-12-25T05:00:00Z",
      discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
      totalVisibleTravellers: 3,
      limit: 2,
      hasNext: true,
      nextCursor: "10000000-0000-0000-0000-000000000001",
      travellers: [
        {
          userId: "f0000000-0000-0000-0000-000000000009",
          name: "Zara",
          age: 29,
          profession: "TopShared",
          verificationStatus: "DOCUMENT_MATCHED",
          intentions: ["AIRPORT_COFFEE"],
          sharedIntentions: ["AIRPORT_COFFEE"],
          sharedInterests: ["Music"],
        },
        {
          userId: "10000000-0000-0000-0000-000000000001",
          name: "Aman",
          age: 25,
          profession: "SecondUnmatched",
          verificationStatus: "DOCUMENT_MATCHED",
          intentions: ["JUST_BROWSING"],
          sharedIntentions: [],
          sharedInterests: [],
        },
      ],
    };
    const page2: TravellerDiscoveryResponse = {
      ...page1,
      hasNext: false,
      nextCursor: null,
      travellers: [
        page1.travellers[1], // duplicate to verify defensive dedup preserving first order
        {
          userId: "a0000000-0000-0000-0000-000000000002",
          name: "Meera",
          age: 31,
          profession: "ThirdPeer",
          verificationStatus: "VERIFIED",
          intentions: [],
          sharedIntentions: [],
          sharedInterests: [],
        },
      ],
    };
    discoverMock.mockResolvedValueOnce(page1).mockResolvedValueOnce(page2);

    renderDeepLink(deepLink);

    expect(await screen.findByRole("heading", { name: "On your flight" })).toBeTruthy();
    expect(screen.getByText("Best matches first")).toBeTruthy();
    expect(screen.getByText("3 travellers")).toBeTruthy();
    expect(screen.getAllByText(/25 Dec/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/2099-12-25/)).toBeNull();
    expect(screen.getByText("Also up for coffee")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show details" }));
    expect(screen.getByText("Music")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Connect/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => {
      expect(screen.getByText("ThirdPeer")).toBeTruthy();
    });

    expect(discoverMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        afterUserId: "10000000-0000-0000-0000-000000000001",
      }),
      expect.any(AbortSignal),
    );
    const headings = screen
      .getAllByRole("heading", { level: 3 })
      .map((el) => el.textContent);
    expect(headings).toEqual(["Z, 29", "A, 25", "M, 31"]);
  });

  it("treats missing viewerAccess conservatively and renders CLOSED cleanly", async () => {
    discoverMock.mockResolvedValueOnce({
      limit: 50,
      hasNext: false,
      nextCursor: null,
      totalVisibleTravellers: 2,
      travellers: [
        {
          userId: "u-secret",
          name: "HiddenName",
          age: 30,
          profession: "Doctor",
          verificationStatus: "DOCUMENT_MATCHED",
        },
      ],
    });

    const view = renderDeepLink(deepLink);
    expect(await screen.findByText("2 people are visible on this flight.")).toBeTruthy();
    expect(screen.queryByText("H, 30")).toBeNull();
    expect(screen.queryByText("Best matches first")).toBeNull();
    view.unmount();

    // Absent/unknown PREVIEW count never invents zero or a numeric count.
    discoverMock.mockResolvedValueOnce({
      viewerAccess: "PREVIEW",
      discoveryOpen: true,
      limit: 50,
      hasNext: false,
      nextCursor: null,
      travellers: [],
    });
    const unknownView = renderDeepLink(deepLink);
    expect(
      await screen.findByRole("heading", {
        name: "Verify your ticket to see who's flying.",
      }),
    ).toBeTruthy();
    expect(screen.queryByText(/0 people/i)).toBeNull();
    expect(screen.queryByText(/Nobody here yet/i)).toBeNull();
    unknownView.unmount();

    // Confirmed 0 on PREVIEW shows Nobody here yet.
    discoverMock.mockResolvedValueOnce({
      viewerAccess: "PREVIEW",
      discoveryOpen: true,
      totalVisibleTravellers: 0,
      limit: 50,
      hasNext: false,
      nextCursor: null,
      travellers: [],
    });
    const zeroView = renderDeepLink(deepLink);
    expect(await screen.findByText("Nobody here yet.")).toBeTruthy();
    zeroView.unmount();

    discoverMock.mockResolvedValueOnce({
      viewerAccess: "CLOSED",
      discoveryOpen: false,
      discoveryClosesAt: "2020-01-01T00:00:00Z",
      discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
      totalVisibleTravellers: 0,
      limit: 50,
      hasNext: false,
      nextCursor: null,
      travellers: [],
    });
    renderDeepLink(deepLink);
    expect(
      await screen.findByText("Discovery has closed for this flight."),
    ).toBeTruthy();
  });

  it("collapses flight results into a summary card and Change flight restores results without refetching, plus handles empty flight search", async () => {
    searchFlightsMock.mockResolvedValueOnce({
      header: {
        originAirport: "BLR",
        destinationAirport: "CCU",
        date: "2099-12-25",
      },
      flights: [
        {
          id: "f1",
          originAirport: "BLR",
          destinationAirport: "CCU",
          airlineCode: "6E",
          displayAirlineCode: "6E",
          airlineName: "IndiGo",
          flightNumber: "930",
          departureDate: "2099-12-25",
          departureAt: "2099-12-25T05:00:00Z",
          departureTimeLabel: "10:30",
          arrivesNextDay: false,
          isCodeshare: false,
          codeshareLabels: [],
        },
        {
          id: "f2",
          originAirport: "BLR",
          destinationAirport: "CCU",
          airlineCode: "AI",
          displayAirlineCode: "AI",
          airlineName: "Air India",
          flightNumber: "202",
          departureDate: "2099-12-25",
          departureAt: "2099-12-25T08:00:00Z",
          departureTimeLabel: "13:30",
          arrivesNextDay: false,
          isCodeshare: true,
          codeshareLabels: [],
        },
      ],
    });
    discoverMock.mockResolvedValueOnce({
      viewerAccess: "PREVIEW",
      discoveryOpen: true,
      totalVisibleTravellers: 1,
      limit: 50,
      hasNext: false,
      nextCursor: null,
      travellers: [],
    });

    const view = renderDeepLink("");
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    fireEvent.click(screen.getByRole("tab", { name: "By flight number" }));
    fireEvent.change(screen.getByLabelText("Flight number"), {
      target: { value: "6E 930" },
    });
    expect(
      screen.getByRole("button", { name: "Today" }).getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Search flights" }));

    expect(await screen.findByText("Operating flights (1)")).toBeTruthy();
    expect(screen.getByText("All flight numbers (2)")).toBeTruthy();
    expect(screen.getByText(/same aircraft may be listed/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: /6E 930/i }));
    fireEvent.click(screen.getByRole("button", { name: "See who's flying" }));

    expect(await screen.findByRole("button", { name: "Change flight" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit search" })).toBeTruthy();
    expect(screen.queryByLabelText("Flight number")).toBeNull();
    expect(screen.queryByRole("radiogroup", { name: "Select your flight" })).toBeNull();
    expect(await screen.findByText("1 person is visible on this flight.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Change flight" }));
    expect(screen.getByRole("radiogroup", { name: "Select your flight" })).toBeTruthy();
    expect(searchFlightsMock).toHaveBeenCalledTimes(1);

    // Expanding the collapsed search form preserves the entered flight number.
    fireEvent.click(screen.getByRole("button", { name: "Edit search" }));
    expect((screen.getByLabelText("Flight number") as HTMLInputElement).value).toBe("6E 930");
    view.unmount();

    // Empty flight search renders contextual heading and Edit search action.
    searchFlightsMock.mockResolvedValueOnce({
      flights: [],
    });
    renderDeepLink("");
    fireEvent.click(screen.getByRole("tab", { name: "By flight number" }));
    fireEvent.change(screen.getByLabelText("Flight number"), {
      target: { value: "6E 999" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search flights" }));

    expect(
      await screen.findByRole("heading", {
        name: `No flights found for 6E 999 on ${todayIso}`,
      }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit search" }));
    expect(document.activeElement).toBe(screen.getByLabelText("Flight number"));
  });

  it("restarts once on 409 DISCOVERY_CURSOR_STALE and stops with retry if it repeats", async () => {
    const firstPage: TravellerDiscoveryResponse = {
      viewerAccess: "FULL",
      discoveryOpen: true,
      discoveryClosesAt: "2099-12-25T05:00:00Z",
      discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
      totalVisibleTravellers: 2,
      limit: 1,
      hasNext: true,
      nextCursor: "cursor-1",
      travellers: [
        {
          userId: "cursor-1",
          name: "First",
          age: 28,
          profession: "One",
          verificationStatus: "DOCUMENT_MATCHED",
        },
      ],
    };
    const refreshedPage: TravellerDiscoveryResponse = {
      ...firstPage,
      travellers: [
        {
          userId: "cursor-2",
          name: "Second",
          age: 27,
          profession: "Two",
          verificationStatus: "DOCUMENT_MATCHED",
        },
      ],
      nextCursor: "cursor-2",
    };

    discoverMock
      .mockResolvedValueOnce(firstPage)
      .mockRejectedValueOnce(new ApiError(409, "stale", "DISCOVERY_CURSOR_STALE"))
      .mockResolvedValueOnce(refreshedPage)
      .mockRejectedValueOnce(new ApiError(409, "stale", "DISCOVERY_CURSOR_STALE"))
      .mockRejectedValueOnce(new ApiError(409, "stale", "DISCOVERY_CURSOR_STALE"));

    renderDeepLink(deepLink);
    expect(await screen.findByRole("heading", { name: "F, 28" })).toBeTruthy();
    expect(screen.queryByText("Best matches first")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("heading", { name: "S, 27" })).toBeTruthy();
    expect(screen.getByText(/List refreshed/i)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "F, 28" })).toBeNull();
    expect(discoverMock).toHaveBeenCalledTimes(3);

    // Second stale error in same recovery cycle surfaces retry instead of looping infinitely.
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(
      await screen.findByText(/Traveller availability kept changing/i),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });
});
