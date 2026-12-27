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
const searchFlightsMock = vi.fn().mockResolvedValue({ flights: [] });

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof TravelApi>("./api");
  return {
    ...actual,
    fetchAirports: () => fetchAirportsMock(),
    fetchItineraries: vi.fn().mockResolvedValue([]),
    searchFlights: (params: Parameters<typeof TravelApi.searchFlights>[0]) =>
      searchFlightsMock(params),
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
  searchFlightsMock.mockClear();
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

describe("TravelPage flight number search", () => {
  it("accepts a single flight number field and splits it into airlineCode and flightNumber for the API", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <TravelPage userId="u1" name="Alex" />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("tab", { name: "By flight number" }));

    expect(screen.queryByLabelText("Airline code")).toBeNull();
    const flightInput = screen.getByLabelText("Flight number") as HTMLInputElement;
    const dateInput = screen.getByLabelText("Departure date");
    const searchBtn = screen.getByRole("button", {
      name: "Search flights",
    }) as HTMLButtonElement;

    fireEvent.change(dateInput, { target: { value: "2099-12-25" } });

    // Incomplete input keeps submit disabled and reports an error on blur
    fireEvent.change(flightInput, { target: { value: "ai" } });
    expect(flightInput.value).toBe("AI");
    expect(searchBtn.disabled).toBe(true);
    fireEvent.blur(flightInput);
    expect(
      screen.getByText("Enter airline code and flight number, e.g. AI 9533."),
    ).toBeTruthy();

    // Spaces are preserved while typing and split before calling searchFlights
    fireEvent.change(flightInput, { target: { value: "ai 9533" } });
    expect(flightInput.value).toBe("AI 9533");
    expect(searchBtn.disabled).toBe(false);
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(searchFlightsMock).toHaveBeenCalledWith({
        mode: "flight",
        airlineCode: "AI",
        flightNumber: "9533",
        departureDate: "2099-12-25",
      });
    });

    // 3-letter ICAO airline codes without a space are split cleanly
    fireEvent.change(flightInput, { target: { value: "AKJ123" } });
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(searchFlightsMock).toHaveBeenLastCalledWith({
        mode: "flight",
        airlineCode: "AKJ",
        flightNumber: "123",
        departureDate: "2099-12-25",
      });
    });
  });
});
