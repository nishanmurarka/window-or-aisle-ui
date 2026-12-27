// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { SavedTripRecord, VerifyItineraryResponse } from "@/types/travel";
import { ApiError } from "@/lib/api-error";
import { queryKeys } from "@/lib/query-client";
import type * as TravelApi from "./api";
import { VerifyTripDialog } from "./VerifyTripDialog";

const verifyMock = vi.fn();
const patchPreferencesMock = vi.fn();

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof TravelApi>("./api");
  return {
    ...actual,
    verifyItinerary: (...args: unknown[]) => verifyMock(...args),
    patchItineraryPreferences: (...args: unknown[]) =>
      patchPreferencesMock(...args),
  };
});

const FLIGHT = {
  flightNumber: "6E3451",
  originAirport: "BLR",
  destinationAirport: "CCU",
  departureDate: "2099-12-25",
};

afterEach(() => {
  cleanup();
  verifyMock.mockReset();
  patchPreferencesMock.mockReset();
});

describe("VerifyTripDialog", () => {
  it("handles UNVERIFIED persistence, retry promotion, and optional intentions save with retry on failure", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    const unverifiedRes: VerifyItineraryResponse = {
      itineraryId: 501,
      flightId: 101,
      ...FLIGHT,
      verificationStatus: "UNVERIFIED",
      itineraryStatus: "ACTIVE",
      isVisible: false,
      alreadyRegistered: false,
      verificationOutcome: "REJECTED",
      mismatchedFields: ["flightNumber"],
      discoveryOpen: true,
    };

    const matchedRes: VerifyItineraryResponse = {
      ...unverifiedRes,
      verificationStatus: "DOCUMENT_MATCHED",
      verificationMethod: "BARCODE",
      isVisible: true,
      alreadyRegistered: true,
      verificationOutcome: "DOCUMENT_MATCHED",
      mismatchedFields: [],
      intentions: [],
    };

    verifyMock
      .mockResolvedValueOnce(unverifiedRes)
      .mockResolvedValueOnce(matchedRes);
    patchPreferencesMock
      .mockRejectedValueOnce(new ApiError(503, "Temporarily unavailable"))
      .mockResolvedValueOnce({
        id: 501,
        flightId: 101,
        ...FLIGHT,
        verificationStatus: "DOCUMENT_MATCHED",
        verificationMethod: "BARCODE",
        itineraryStatus: "ACTIVE",
        isVisible: true,
        intentions: ["AIRPORT_COFFEE"],
        discoveryOpen: true,
        visibleTravellerCount: 2,
      });

    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <VerifyTripDialog
            open
            userId="u1"
            flight={FLIGHT}
            onClose={() => undefined}
          />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    const submit = screen.getByRole("button", { name: "Verify ticket" });
    expect((submit as HTMLButtonElement).disabled).toBe(true);

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const pdf = new File(["%PDF-1.4"], "ticket.pdf", { type: "application/pdf" });
    fireEvent.change(input, { target: { files: [pdf] } });
    fireEvent.click(submit);

    await waitFor(() => {
      expect(
        screen.getByText("Trip saved. We couldn't match your ticket."),
      ).toBeTruthy();
    });
    expect(screen.getByText("Mismatched details: flight number.")).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(input, { target: { files: [pdf] } });
    fireEvent.click(screen.getByRole("button", { name: "Verify ticket" }));

    await waitFor(() => {
      expect(screen.getByText("Ticket matched. Trip saved.")).toBeTruthy();
    });
    expect(verifyMock).toHaveBeenLastCalledWith(FLIGHT, pdf, true);

    // Optional intentions step: failed save preserves matched state and lets user retry.
    fireEvent.click(screen.getByRole("button", { name: "Airport coffee" }));
    fireEvent.click(screen.getByRole("button", { name: "Save intentions" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toMatch(/unavailable/i);
    });
    expect(screen.getByText("Ticket matched. Trip saved.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Save intentions" }));
    await waitFor(() => {
      expect(screen.getByText("Saved")).toBeTruthy();
    });
    expect(patchPreferencesMock).toHaveBeenCalledTimes(2);

    const trips = client.getQueryData<SavedTripRecord[]>(queryKeys.myTrips("u1"));
    expect(trips?.[0].verificationStatus).toBe("DOCUMENT_MATCHED");
    expect(trips?.[0].intentions).toEqual(["AIRPORT_COFFEE"]);
  });

  it("rejects invalid file types locally without claiming a trip was saved", () => {
    const client = new QueryClient();
    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <VerifyTripDialog
            open
            userId="u1"
            flight={FLIGHT}
            onClose={() => undefined}
          />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File(["text"], "notes.txt", { type: "text/plain" })] },
    });

    expect(screen.getByRole("alert").textContent).toMatch(/unsupported/i);
    expect(verifyMock).not.toHaveBeenCalled();
  });
});
