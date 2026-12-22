import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { TripFormValues } from "@/types/travel";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Icon,
  Problem,
  TravellerSkeletonGrid,
} from "@/components";
import { queryKeys } from "@/lib/query-client";
import { searchTravellers } from "./api";
import { TravellerCard } from "./TravellerCard";
import type { SavedSessionTrip } from "./TripsPage";
import { isFutureDeparture, isTripValid, toSearchPayload } from "./validation";

const INITIAL_TRIP: TripFormValues = {
  originAirport: "",
  destinationAirport: "",
  airlineCode: "",
  departureAt: "",
  flightNumber: "",
};

export function TravelPage({
  userId,
  name,
}: {
  userId: string;
  name: string | null;
}) {
  const queryClient = useQueryClient();
  const [trip, setTrip] = useState<TripFormValues>(INITIAL_TRIP);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const searchMutation = useMutation({
    mutationFn: ({ page, values }: { page: number; values: TripFormValues }) =>
      searchTravellers(page, toSearchPayload(values)),
    onSuccess: (_data, variables) => {
      const payload = toSearchPayload(variables.values);
      const entry: SavedSessionTrip = {
        ...payload,
        searchedAt: new Date().toISOString(),
      };
      const existing =
        queryClient.getQueryData<SavedSessionTrip[]>(
          queryKeys.sessionTrips(userId),
        ) ?? [];
      const deduped = existing.filter(
        (item) =>
          !(
            item.originAirport === entry.originAirport &&
            item.destinationAirport === entry.destinationAirport &&
            item.airlineCode === entry.airlineCode &&
            item.departureAt === entry.departureAt
          ),
      );
      queryClient.setQueryData<SavedSessionTrip[]>(
        queryKeys.sessionTrips(userId),
        [entry, ...deduped],
      );
    },
  });

  const future = isFutureDeparture(trip.departureAt);
  const sameAirport =
    Boolean(trip.originAirport) && trip.originAirport === trip.destinationAirport;
  const valid = isTripValid(trip);

  function updateField(key: keyof TripFormValues, value: string) {
    setTrip((prev) => ({
      ...prev,
      [key]: key === "departureAt" ? value : value.trim().toUpperCase(),
    }));
    searchMutation.reset();
  }

  function swapAirports() {
    setTrip((prev) => ({
      ...prev,
      originAirport: prev.destinationAirport,
      destinationAirport: prev.originAirport,
    }));
    searchMutation.reset();
  }

  function runSearch(page: number) {
    if (valid && !searchMutation.isPending) {
      searchMutation.mutate({ page, values: trip });
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runSearch(0);
  }

  return (
    <section className="page-section page-section--tight">
      <div className="container">
        <header className="travel-hero">
          <span className="eyebrow">Flight board</span>
          <h1 className="travel-hero__title">
            Welcome aboard{name ? `, ${name}` : ""}
          </h1>
          <p className="section-subtitle" style={{ maxWidth: "54ch" }}>
            Save your itinerary to discover fellow travellers on a matching journey.
          </p>
        </header>

        <Card paddedLarge>
          <form className="route-console" onSubmit={handleSubmit}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <h2 style={{ fontSize: "var(--text-xl)" }}>Your travel details</h2>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>
                Searching saves your itinerary and makes it discoverable to
                travellers on a matching journey.
              </p>
            </div>

            <div className="route-pair">
              <Field
                label="Origin airport (IATA)"
                icon="takeoff"
                mono
                value={trip.originAirport}
                onChange={(e) => updateField("originAirport", e.target.value)}
                placeholder="BLR"
                maxLength={3}
                required
                disabled={searchMutation.isPending}
              />

              <button
                type="button"
                className="icon-btn swap-btn"
                aria-label="Swap airports"
                onClick={swapAirports}
                disabled={searchMutation.isPending}
              >
                <Icon name="swap" size={17} />
              </button>

              <Field
                label="Destination airport (IATA)"
                icon="landing"
                mono
                value={trip.destinationAirport}
                onChange={(e) => updateField("destinationAirport", e.target.value)}
                placeholder="DEL"
                maxLength={3}
                required
                disabled={searchMutation.isPending}
              />
            </div>

            <div className="flight-meta-row">
              <Field
                label="Airline code"
                icon="airline"
                mono
                value={trip.airlineCode}
                onChange={(e) => updateField("airlineCode", e.target.value)}
                placeholder="6E"
                maxLength={3}
                required
                disabled={searchMutation.isPending}
              />

              <Field
                label="Flight number (optional)"
                icon="ticket"
                mono
                value={trip.flightNumber}
                onChange={(e) => updateField("flightNumber", e.target.value)}
                placeholder="214"
                maxLength={12}
                disabled={searchMutation.isPending}
              />

              <Field
                label={`Departure in device time (${timezone})`}
                icon="calendar"
                type="datetime-local"
                required
                value={trip.departureAt}
                onChange={(e) => updateField("departureAt", e.target.value)}
                disabled={searchMutation.isPending}
              />
            </div>

            {sameAirport && <Problem message="Choose two different airports." />}
            {trip.departureAt && !future && (
              <Problem message="Choose a future departure." />
            )}

            <div className="route-console__footer">
              <div className="route-indicator" aria-hidden="true">
                <span>{trip.originAirport || "ORG"}</span>
                <Icon name="plane" size={15} />
                <span>{trip.destinationAirport || "DST"}</span>
                {trip.airlineCode && (
                  <span style={{ color: "var(--ink-muted)" }}>
                    · {trip.airlineCode}
                    {trip.flightNumber ? ` ${trip.flightNumber}` : ""}
                  </span>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={!valid}
                loading={searchMutation.isPending}
              >
                {!searchMutation.isPending && <Icon name="takeoff" size={16} />}
                <span>
                  {searchMutation.isPending ? "Searching…" : "Find Fellow Travelers"}
                </span>
              </Button>
            </div>
          </form>
        </Card>

        {searchMutation.error && (
          <div style={{ marginTop: "var(--space-6)" }}>
            <Problem error={searchMutation.error} />
          </div>
        )}

        {searchMutation.isPending && (
          <section className="results-section" aria-live="polite">
            <h2 style={{ fontSize: "var(--text-2xl)" }}>Searching fellow travellers…</h2>
            <TravellerSkeletonGrid />
          </section>
        )}

        {searchMutation.data && !searchMutation.isPending && (
          <section className="results-section" aria-live="polite">
            <div className="results-header">
              <h2 style={{ fontSize: "var(--text-2xl)" }}>Fellow travellers</h2>
              <span className="pill pill--window mono">
                {searchMutation.data.travellers.length} on this page
              </span>
            </div>

            {searchMutation.data.travellers.length === 0 ? (
              <EmptyState
                title="No matching travellers yet."
                description="Your itinerary is saved. As more flyers post matching routes, they'll appear right here."
              />
            ) : (
              <div className="grid-3">
                {searchMutation.data.travellers.map((traveller, index) => (
                  <TravellerCard
                    key={traveller.userId}
                    traveller={traveller}
                    index={index}
                  />
                ))}
              </div>
            )}

            {(searchMutation.data.page > 0 || searchMutation.data.hasNext) && (
              <div className="pagination">
                <div>
                  {searchMutation.data.page > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => runSearch(searchMutation.data.page - 1)}
                    >
                      Previous page
                    </Button>
                  )}
                </div>
                <span className="pagination__status">
                  Page {searchMutation.data.page + 1}
                </span>
                <div>
                  {searchMutation.data.hasNext && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => runSearch(searchMutation.data.page + 1)}
                    >
                      Next page
                    </Button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </section>
  );
}
