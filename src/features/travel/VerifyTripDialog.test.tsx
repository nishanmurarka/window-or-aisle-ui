// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { SavedTripRecord, VerifyItineraryResponse } from "@/types/travel";
import { queryKeys } from "@/lib/query-client";
import type * as TravelApi from "./api";
import { VerifyTripDialog } from "./VerifyTripDialog";

const verifyMock = vi.fn();

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof TravelApi>("./api");
  return {
    ...actual,
    verifyItinerary: (...args: unknown[]) => verifyMock(...args),
  };
});

const FLIGHT = {
  flightNumber: "6E3451",
  originAirport: "BLR",
  destinationAirport: "CCU",
  departureDate: "2026-12-25",
};

afterEach(() => {
  cleanup();
  verifyMock.mockReset();
});

describe("VerifyTripDialog", () => {
  it("handles UNVERIFIED persistence and retry promotion to DOCUMENT_MATCHED", async () => {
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
    };

    const matchedRes: VerifyItineraryResponse = {
      ...unverifiedRes,
      verificationStatus: "DOCUMENT_MATCHED",
      verificationMethod: "BARCODE",
      isVisible: true,
      alreadyRegistered: true,
      verificationOutcome: "DOCUMENT_MATCHED",
      mismatchedFields: [],
    };

    verifyMock
      .mockResolvedValueOnce(unverifiedRes)
      .mockResolvedValueOnce(matchedRes);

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
    expect((submit as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(submit);

    await waitFor(() => {
      expect(
        screen.getByText("Trip saved. We couldn't match your ticket."),
      ).toBeTruthy();
    });
    expect(screen.getByText("Mismatched details: flight number.")).toBeTruthy();

    let trips = client.getQueryData<SavedTripRecord[]>(queryKeys.myTrips("u1"));
    expect(trips).toHaveLength(1);
    expect(trips?.[0].verificationStatus).toBe("UNVERIFIED");

    // Opt in to visibility and retry with matched file
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(input, { target: { files: [pdf] } });
    fireEvent.click(screen.getByRole("button", { name: "Verify ticket" }));

    await waitFor(() => {
      expect(screen.getByText("Ticket matched. Trip saved.")).toBeTruthy();
    });
    expect(verifyMock).toHaveBeenLastCalledWith(FLIGHT, pdf, true);

    trips = client.getQueryData<SavedTripRecord[]>(queryKeys.myTrips("u1"));
    expect(trips).toHaveLength(1);
    expect(trips?.[0].verificationStatus).toBe("DOCUMENT_MATCHED");
    expect(trips?.[0].isVisible).toBe(true);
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
    const bad = new File(["text"], "notes.txt", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [bad] } });

    expect(screen.getByRole("alert").textContent).toMatch(/unsupported/i);
    expect(verifyMock).not.toHaveBeenCalled();
    expect(client.getQueryData(queryKeys.myTrips("u1"))).toBeUndefined();
  });

  it("preserves existing matched status if a re-verification fails", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    verifyMock.mockResolvedValueOnce({
      itineraryId: 501,
      flightId: 101,
      ...FLIGHT,
      verificationStatus: "DOCUMENT_MATCHED",
      itineraryStatus: "ACTIVE",
      isVisible: true,
      alreadyRegistered: true,
      verificationOutcome: "REJECTED",
    });

    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <VerifyTripDialog
            open
            userId="u1"
            flight={FLIGHT}
            alreadyMatched
            onClose={() => undefined}
          />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const pdf = new File(["%PDF"], "blurry.pdf", { type: "application/pdf" });
    fireEvent.change(input, { target: { files: [pdf] } });
    fireEvent.click(screen.getByRole("button", { name: "Verify ticket" }));

    await waitFor(() => {
      expect(
        screen.getByText("Your existing ticket match is still active."),
      ).toBeTruthy();
    });
  });
});
