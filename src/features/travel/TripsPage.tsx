import { useState } from "react";
import { Link } from "react-router-dom";
import type { SavedTripRecord } from "@/types/travel";
import {
  Button,
  EmptyState,
  Icon,
  Problem,
  TravellerSkeletonGrid,
} from "@/components";
import { TripCard } from "./TripCard";
import { useSavedTrips } from "./useSavedTrips";
import { isFlightIdentityMatched } from "./verification";
import { VerifyTripDialog } from "./VerifyTripDialog";

export function TripsPage({ userId }: { userId: string }) {
  const tripsQuery = useSavedTrips(userId);
  const trips = tripsQuery.data ?? [];
  const [verifyingTrip, setVerifyingTrip] = useState<SavedTripRecord | null>(
    null,
  );

  const upcomingMatched = trips.filter(
    (trip) =>
      trip.itineraryStatus === "ACTIVE" &&
      isFlightIdentityMatched(trip.verificationStatus),
  );
  const needsVerification = trips.filter(
    (trip) =>
      trip.itineraryStatus === "ACTIVE" &&
      !isFlightIdentityMatched(trip.verificationStatus),
  );
  const pastOrCancelled = trips.filter(
    (trip) =>
      trip.itineraryStatus === "CANCELLED" ||
      trip.itineraryStatus === "COMPLETED",
  );

  return (
    <section className="page-section page-section--tight">
      <div className="container stack-md">
        <header className="travel-hero" style={{ marginBottom: 0 }}>
          <span className="eyebrow">Itineraries</span>
          <h1 className="travel-hero__title">My Trips</h1>
          <p className="section-subtitle" style={{ maxWidth: "58ch" }}>
            Your registered and verified trips appear here. Match your ticket to
            unlock full fellow-traveller details.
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
            title="No verified or pending trips yet"
            description="Search for a flight on Explore and upload your boarding pass to match and save your trip."
            action={
              <Link to="/" className="btn btn--primary">
                <Icon name="compass" size={16} />
                <span>Explore travellers</span>
              </Link>
            }
          />
        ) : (
          <>
            {upcomingMatched.length > 0 && (
              <section className="trips-section">
                <h2 className="trips-section__title">Upcoming trips</h2>
                <div className="grid-3">
                  {upcomingMatched.map((trip) => (
                    <TripCard key={trip.itineraryId} trip={trip} />
                  ))}
                </div>
              </section>
            )}

            {needsVerification.length > 0 && (
              <section className="trips-section">
                <h2 className="trips-section__title">Needs verification</h2>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>
                  Privately saved itineraries whose ticket didn&apos;t match yet.
                  Other travellers cannot see these trips, and fellow-traveller
                  details remain locked until verified.
                </p>
                <div className="grid-3">
                  {needsVerification.map((trip) => (
                    <TripCard
                      key={trip.itineraryId}
                      trip={trip}
                      onVerifyClick={setVerifyingTrip}
                    />
                  ))}
                </div>
              </section>
            )}

            {pastOrCancelled.length > 0 && (
              <section className="trips-section">
                <h2 className="trips-section__title">Past &amp; cancelled</h2>
                <div className="grid-3">
                  {pastOrCancelled.map((trip) => (
                    <TripCard key={trip.itineraryId} trip={trip} />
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
