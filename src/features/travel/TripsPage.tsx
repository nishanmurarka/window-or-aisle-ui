import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import type { TripSearchPayload } from "@/types/travel";
import { BoardingPass, EmptyState, Icon } from "@/components";
import { queryKeys } from "@/lib/query-client";

export interface SavedSessionTrip extends TripSearchPayload {
  searchedAt: string;
}

export function TripsPage({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const trips =
    queryClient.getQueryData<SavedSessionTrip[]>(queryKeys.sessionTrips(userId)) ??
    [];

  return (
    <section className="page-section page-section--tight">
      <div className="container stack-md">
        <header className="travel-hero" style={{ marginBottom: 0 }}>
          <span className="eyebrow">Itineraries</span>
          <h1 className="travel-hero__title">My Trips</h1>
          <p className="section-subtitle" style={{ maxWidth: "56ch" }}>
            Routes you search on Explore are saved to your account. Trips searched
            in this browser session appear below.
          </p>
        </header>

        {trips.length === 0 ? (
          <EmptyState
            title="No trips searched yet this session"
            description="Search for a flight on Explore to save your itinerary and spot fellow travellers."
            action={
              <Link to="/" className="btn btn--primary">
                <Icon name="compass" size={16} />
                <span>Explore travellers</span>
              </Link>
            }
          />
        ) : (
          <div className="grid-3">
            {trips.map((trip, index) => (
              <BoardingPass
                key={`${trip.originAirport}-${trip.destinationAirport}-${trip.departureAt}-${index}`}
                body={
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div className="ledger-cell__primary" style={{ fontSize: "1.1rem" }}>
                      {trip.originAirport} → {trip.destinationAirport}
                    </div>
                    <div className="ledger-cell__secondary">
                      {trip.airlineCode}
                      {trip.flightNumber ? ` ${trip.flightNumber}` : ""}
                    </div>
                    <div className="ledger-cell__secondary">
                      {new Date(trip.departureAt).toLocaleString()}
                    </div>
                  </div>
                }
                stub={
                  <>
                    <span className="pass-flight mono">SAVED</span>
                    <Link to="/" className="text-link" style={{ minHeight: 0 }}>
                      <span>Search again</span>
                      <Icon name="arrow-right" size={13} />
                    </Link>
                  </>
                }
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
