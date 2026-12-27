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

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof TravelApi>("./api");
  return {
    ...actual,
    fetchAirports: vi.fn().mockResolvedValue([]),
    fetchItineraries: vi.fn().mockResolvedValue([]),
    discoverTravellers: (...args: unknown[]) => discoverMock(...args),
  };
});

afterEach(() => {
  cleanup();
  discoverMock.mockReset();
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

    expect(await screen.findByText("Best matches first")).toBeTruthy();
    expect(screen.getAllByText("3 travellers").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Also looking for airport coffee")).toBeTruthy();
    expect(screen.getByText("1 shared interest")).toBeTruthy();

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
    expect(headings).toEqual(["Z,29", "A,25", "M,31"]);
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
    expect(await screen.findByText("2 eligible travellers are on this flight")).toBeTruthy();
    expect(screen.queryByText("H,30")).toBeNull();
    expect(screen.queryByText("Best matches first")).toBeNull();
    view.unmount();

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
      await screen.findByText("Discovery has closed for this flight"),
    ).toBeTruthy();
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
    expect(await screen.findByRole("heading", { name: "F,28" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("heading", { name: "S,27" })).toBeTruthy();
    expect(screen.getByText(/The list was refreshed/i)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "F,28" })).toBeNull();
    expect(discoverMock).toHaveBeenCalledTimes(3);

    // Second stale error in same recovery cycle surfaces retry instead of looping infinitely.
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(
      await screen.findByText(/Traveller availability kept changing/i),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });
});
