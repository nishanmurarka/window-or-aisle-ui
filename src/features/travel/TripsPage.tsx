import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { SavedTripRecord } from "@/types/travel";
import {
  Button,
  EmptyState,
  Icon,
  Problem,
  TravellerSkeletonGrid,
} from "@/components";
import { splitTrips } from "./journey";
import { TripCard } from "./TripCard";
import { useAirports } from "./useAirports";
import { useSavedTrips } from "./useSavedTrips";
import { isFlightIdentityMatched } from "./verification";
import { VerifyTripDialog } from "./VerifyTripDialog";

export function TripsPage({ userId }: { userId: string }) {
  const tripsQuery = useSavedTrips(userId);
  const airportsQuery = useAirports();
  const airports = airportsQuery.data ?? [];
  const trips = tripsQuery.data ?? [];
  const [verifyingTrip, setVerifyingTrip] = useState<SavedTripRecord | null>(
    null,
  );

  const { upcoming, history } = useMemo(() => splitTrips(trips), [trips]);

  return (
    <section className="page-section page-section--tight">
      <div className="container stack-md">
        <header className="travel-hero" style={{ marginBottom: 0 }}>
          <span className="eyebrow">Itineraries</span>
          <h1 className="travel-hero__title">My Trips</h1>
          <p className="section-subtitle" style={{ maxWidth: "58ch" }}>
            Manage your upcoming journeys, trip intentions, and discovery
            visibility. Past, closed, and cancelled trips remain here for
            reference.
          </p>
        </header>

        {tripsQuery.isLoading ? (
          <TravellerSkeletonGrid />
        ) : tripsQuery.isError ? (
          <div className="stack-sm">
            <Problem
              error={tripsQuery.error}
              message="Could not load your saved trips. Please try again."
            />
            <div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void tripsQuery.refetch()}
              >
                <span>Retry</span>
              </Button>
            </div>
          </div>
        ) : trips.length === 0 ? (
          <EmptyState
            title="No trips yet"
            description="Search for a flight on Explore and match your boarding pass barcode to save your trip."
            action={
              <Link to="/travel" className="btn btn--primary">
                <Icon name="compass" size={16} />
                <span>Explore flights</span>
              </Link>
            }
          />
        ) : (
          <>
            {upcoming.length > 0 && (
              <section className="trips-section">
                <h2 className="trips-section__title">Upcoming trips</h2>
                <div className="grid-2">
                  {upcoming.map((trip) => (
                    <TripCard
                      key={trip.itineraryId}
                      userId={userId}
                      trip={trip}
                      airports={airports}
                      onVerifyClick={setVerifyingTrip}
                    />
                  ))}
                </div>
              </section>
            )}

            {history.length > 0 && (
              <section className="trips-section">
                <h2 className="trips-section__title">
                  Past, closed &amp; cancelled
                </h2>
                <div className="grid-2">
                  {history.map((trip) => (
                    <TripCard
                      key={trip.itineraryId}
                      userId={userId}
                      trip={trip}
                      airports={airports}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <VerifyTripDialog
        open={Boolean(verifyingTrip)}
        userId={userId}
        flight={
          verifyingTrip
            ? {
                flightNumber: verifyingTrip.flightNumber,
                originAirport: verifyingTrip.originAirport,
                destinationAirport: verifyingTrip.destinationAirport,
                departureDate: verifyingTrip.departureDate,
              }
            : null
        }
        alreadyMatched={isFlightIdentityMatched(
          verifyingTrip?.verificationStatus,
        )}
        onClose={() => setVerifyingTrip(null)}
      />
    </section>
  );
}
