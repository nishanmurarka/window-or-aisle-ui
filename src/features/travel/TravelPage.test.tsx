// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { Airport } from "@/types/travel";
import { queryKeys } from "@/lib/query-client";
import { AIRPORTS_STALE_TIME_MS } from "./api";
import type * as TravelApi from "./api";
import { TravelPage } from "./TravelPage";

const MOCK_AIRPORTS: Airport[] = [
  {
    id: 1,
    iataCode: "DEL",
    name: "Indira Gandhi International Airport",
    city: "Delhi",
    countryCode: "IN",
  },
  {
    id: 2,
    iataCode: "CCU",
    name: "Netaji Subhas Chandra Bose Intl Airport",
    city: "Kolkata",
    countryCode: "IN",
  },
  {
    id: 3,
    iataCode: "BLR",
    name: "Kempegowda International Airport",
    city: "Bengaluru",
    countryCode: "IN",
  },
];

const fetchAirportsMock = vi.fn().mockResolvedValue(MOCK_AIRPORTS);

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof TravelApi>("./api");
  return {
    ...actual,
    fetchAirports: () => fetchAirportsMock(),
    fetchItineraries: vi.fn().mockResolvedValue([]),
    searchFlights: vi.fn().mockResolvedValue({ flights: [] }),
    discoverTravellers: vi.fn().mockResolvedValue({
      travellers: [],
      limit: 50,
      hasNext: false,
      nextCursor: null,
    }),
  };
});

afterEach(() => {
  cleanup();
  fetchAirportsMock.mockClear();
});

describe("TravelPage airport autocomplete & caching", () => {
  it("fetches airports once, configures 24h staleTime / Infinity gcTime, and reuses cache on typing & remount", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    const view = render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <TravelPage userId="u1" name="Alex" />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(fetchAirportsMock).toHaveBeenCalledTimes(1);
    });

    const queryState = client.getQueryCache().find({ queryKey: queryKeys.airports });
    expect(queryState?.options.gcTime).toBe(Infinity);
    expect(
      (queryState?.options as { staleTime?: number } | undefined)?.staleTime,
    ).toBe(AIRPORTS_STALE_TIME_MS);

    // Typing across both fields generates zero extra API requests
    const originInput = screen.getByRole("combobox", { name: "Origin airport" });
    const destinationInput = screen.getByRole("combobox", {
      name: "Destination airport",
    });

    fireEvent.change(originInput, { target: { value: "de" } });
    fireEvent.change(originInput, { target: { value: "del" } });
    fireEvent.click(screen.getByRole("option", { name: /DEL/ }));

    fireEvent.change(destinationInput, { target: { value: "calcutta" } });
    fireEvent.click(screen.getByRole("option", { name: /CCU/ }));

    expect(fetchAirportsMock).toHaveBeenCalledTimes(1);

    // Search flights stays disabled until date is provided
    const searchBtn = screen.getByRole("button", { name: "Search flights" });
    expect((searchBtn as HTMLButtonElement).disabled).toBe(true);

    // Modifying selected airport disables submission again
    fireEvent.change(originInput, { target: { value: "Delhi (DE" } });
    fireEvent.change(screen.getByLabelText("Departure date"), {
      target: { value: "2099-12-25" },
    });
    expect((searchBtn as HTMLButtonElement).disabled).toBe(true);

    // Re-mounting TravelPage reuses the cached dataset with zero extra requests
    view.unmount();
    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <TravelPage userId="u1" name="Alex" />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    const newOrigin = screen.getByRole("combobox", { name: "Origin airport" });
    fireEvent.change(newOrigin, { target: { value: "blr" } });
    expect(screen.getByRole("option", { name: /BLR/ })).toBeTruthy();
    expect(fetchAirportsMock).toHaveBeenCalledTimes(1);
  });
});
