import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { SavedTripRecord } from "@/types/travel";
import {
  Button,
  Card,
  EmptyState,
  Icon,
  Problem,
  TravellerSkeletonGrid,
} from "@/components";
import {
  buildExploreDeepLink,
  formatCountdown,
  formatDepartureSchedule,
  getAirportCity,
  getFirstName,
  splitTrips,
} from "@/features/travel/journey";
import { TravelIntentionsEditor } from "@/features/travel/TravelIntentionsEditor";
import { useAirports } from "@/features/travel/useAirports";
import { useSavedTrips } from "@/features/travel/useSavedTrips";
import {
  canUnlockTravellers,
  isFlightIdentityMatched,
} from "@/features/travel/verification";
import { VerificationStatusBadge } from "@/features/travel/VerificationStatusBadge";
import { VerifyTripDialog } from "@/features/travel/VerifyTripDialog";
import { VisibilityToggleControl } from "@/features/travel/VisibilityToggleControl";

function formatRouteEndpoint(
  city: string | null,
  code: string,
): { code: string; city: string | null } {
  return { code, city };
}

export function HomePage({
  userId,
  name,
}: {
  userId: string;
  name: string | null;
}) {
  const tripsQuery = useSavedTrips(userId);
  const airportsQuery = useAirports();
  const airports = airportsQuery.data ?? [];
  const trips = tripsQuery.data ?? [];

  const [verifyingTrip, setVerifyingTrip] = useState<SavedTripRecord | null>(
    null,
  );

  const firstName = getFirstName(name);
  const { upcoming } = useMemo(() => splitTrips(trips), [trips]);
  const heroTrip = upcoming[0] ?? null;
  const otherUpcoming = upcoming.slice(1);

  const heroFlightIdentity = heroTrip
    ? {
        flightNumber: heroTrip.flightNumber,
        originAirport: heroTrip.originAirport,
        destinationAirport: heroTrip.destinationAirport,
        departureDate: heroTrip.departureDate,
      }
    : null;

  return (
    <section className="page-section page-section--tight">
      <div className="container stack-md">
        <header className="home-greeting">
          <div className="home-greeting__copy">
            <span className="eyebrow">Home</span>
            <h1 className="travel-hero__title">
              {firstName ? `Welcome back, ${firstName}` : "Your journeys"}
            </h1>
            <p className="section-subtitle" style={{ maxWidth: "56ch" }}>
              See your next trip, set what you&apos;re up for, and connect with
              eligible fellow travellers on the same flight.
            </p>
          </div>

          <div className="home-greeting__actions">
            <Link to="/travel" className="btn btn--secondary btn--sm">
              <Icon name="compass" size={15} />
              <span>Add a trip</span>
            </Link>
          </div>
        </header>

        {tripsQuery.isLoading ? (
          <div className="stack-md" aria-live="polite" aria-busy="true">
            <Card paddedLarge>
              <div className="stack-sm">
                <div className="skeleton" style={{ width: 160, height: 14 }} />
                <div className="skeleton" style={{ width: "55%", height: 32 }} />
                <div className="skeleton" style={{ width: "42%", height: 16 }} />
              </div>
            </Card>
            <TravellerSkeletonGrid />
          </div>
        ) : tripsQuery.isError ? (
          <div className="stack-sm">
            <Problem
              error={tripsQuery.error}
              message="Could not load your trips right now. Please retry."
            />
            <div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void tripsQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          </div>
        ) : !heroTrip ? (
          <EmptyState
            title="Start with your next flight"
            description="Search for your flight on Explore, match your boarding pass barcode, and see eligible fellow travellers heading the same way before departure."
            action={
              <Link to="/travel" className="btn btn--primary btn--lg">
                <Icon name="takeoff" size={16} />
                <span>Find your flight</span>
              </Link>
            }
          />
        ) : (
          <>
            {(() => {
              const origin = formatRouteEndpoint(
                getAirportCity(airports, heroTrip.originAirport),
                heroTrip.originAirport,
              );
              const destination = formatRouteEndpoint(
                getAirportCity(airports, heroTrip.destinationAirport),
                heroTrip.destinationAirport,
              );
              const schedule = formatDepartureSchedule(heroTrip, airports);
              const countdown = formatCountdown(heroTrip.departureAt);
              const matched = canUnlockTravellers(heroTrip);
              const exploreLink = buildExploreDeepLink(heroTrip);
              const travellerCount =
                typeof heroTrip.visibleTravellerCount === "number"
                  ? heroTrip.visibleTravellerCount
                  : undefined;

              return (
                <Card paddedLarge className="hero-journey">
                  <div className="hero-journey__top">
                    <div className="hero-journey__route-block">
                      <div className="hero-journey__badges">
                        <span className="pill pill--window mono">
                          {heroTrip.flightNumber}
                        </span>
                        <VerificationStatusBadge
                          status={heroTrip.verificationStatus}
                        />
                        <span className="pill">
                          {heroTrip.isVisible ? "Visible" : "Private"}
                        </span>
                        {countdown && (
                          <span className="pill pill--aisle mono">
                            <Icon name="clock" size={11} />
                            <span>{countdown}</span>
                          </span>
                        )}
                      </div>

                      <h2 className="hero-journey__route">
                        <span>{origin.code}</span>
                        <span
                          className="hero-journey__arrow"
                          aria-hidden="true"
                        >
                          →
                        </span>
                        <span>{destination.code}</span>
                      </h2>

                      {(origin.city || destination.city) && (
                        <p className="hero-journey__cities">
                          {origin.city ?? origin.code} to{" "}
                          {destination.city ?? destination.code}
                        </p>
                      )}

                      <p
                        className={
                          schedule.isDateOnly
                            ? "hero-journey__schedule"
                            : "hero-journey__schedule mono"
                        }
                      >
                        {schedule.label}
                      </p>
                    </div>

                    <div className="hero-journey__count-box">
                      {travellerCount !== undefined ? (
                        <>
                          <span className="hero-journey__count mono">
                            {travellerCount}
                          </span>
                          <span className="hero-journey__count-label">
                            {travellerCount === 1
                              ? "fellow traveller"
                              : "fellow travellers"}
                          </span>
                        </>
                      ) : (
                        <span className="hero-journey__count-label">
                          Count unavailable
                        </span>
                      )}
                    </div>
                  </div>

                  {travellerCount === 0 && (
                    <p className="hero-journey__empty-note">
                      No other eligible travellers are visible on this flight
                      yet. You can set your intentions now or explore other
                      upcoming flights.
                    </p>
                  )}

                  <div className="hero-journey__ctas">
                    {matched ? (
                      <Link to={exploreLink} className="btn btn--primary btn--lg">
                        <Icon name="users" size={16} />
                        <span>Meet fellow travellers</span>
                      </Link>
                    ) : (
                      <>
                        <Button
                          variant="primary"
                          size="lg"
                          onClick={() => setVerifyingTrip(heroTrip)}
                        >
                          <Icon name="ticket" size={16} />
                          <span>Match your ticket</span>
                        </Button>
                        <Link
                          to={exploreLink}
                          className="btn btn--secondary btn--lg"
                        >
                          <Icon name="lock" size={15} />
                          <span>View traveller count</span>
                        </Link>
                      </>
                    )}
                  </div>

                  <div className="hero-journey__divider" aria-hidden="true" />

                  <VisibilityToggleControl
                    userId={userId}
                    itineraryId={heroTrip.itineraryId}
                    flight={heroFlightIdentity!}
                    isVisible={heroTrip.isVisible}
                    isMatched={isFlightIdentityMatched(
                      heroTrip.verificationStatus,
                    )}
                    discoveryOpen={heroTrip.discoveryOpen}
                  />

                  <div className="hero-journey__divider" aria-hidden="true" />

                  <TravelIntentionsEditor
                    userId={userId}
                    itineraryId={heroTrip.itineraryId}
                    flight={heroFlightIdentity!}
                    savedIntentions={heroTrip.intentions}
                    closed={heroTrip.discoveryOpen === false}
                    heading="What are you up for?"
                  />
                </Card>
              );
            })()}

            <section className="home-upcoming">
              <div className="home-upcoming__head">
                <h2 className="trips-section__title">
                  {otherUpcoming.length > 0
                    ? "Other upcoming trips"
                    : "Manage your journeys"}
                </h2>
                <div className="home-upcoming__links">
                  <Link to="/trips" className="text-link">
                    <span>View all trips</span>
                    <Icon name="arrow-right" size={14} />
                  </Link>
                </div>
              </div>

              {otherUpcoming.length > 0 && (
                <div className="grid-3">
                  {otherUpcoming.map((trip) => {
                    const originCity = getAirportCity(
                      airports,
                      trip.originAirport,
                    );
                    const destCity = getAirportCity(
                      airports,
                      trip.destinationAirport,
                    );
                    const schedule = formatDepartureSchedule(trip, airports);
                    const matched = canUnlockTravellers(trip);
                    return (
                      <Card key={trip.itineraryId} interactive>
                        <div className="compact-trip">
                          <div className="compact-trip__head">
                            <span className="ledger-cell__primary">
                              {trip.originAirport} → {trip.destinationAirport}
                            </span>
                            <VerificationStatusBadge
                              status={trip.verificationStatus}
                            />
                          </div>
                          {(originCity || destCity) && (
                            <span className="compact-trip__cities">
                              {originCity ?? trip.originAirport} to{" "}
                              {destCity ?? trip.destinationAirport}
                            </span>
                          )}
                          <span className="ledger-cell__secondary">
                            {trip.flightNumber} · {schedule.label}
                          </span>
                          <div className="compact-trip__foot">
                            {typeof trip.visibleTravellerCount === "number" ? (
                              <span className="pill mono">
                                {trip.visibleTravellerCount}{" "}
                                {trip.visibleTravellerCount === 1
                                  ? "traveller"
                                  : "travellers"}
                              </span>
                            ) : (
                              <span className="pill">
                                {trip.isVisible ? "Visible" : "Private"}
                              </span>
                            )}
                            <Link
                              to={buildExploreDeepLink(trip)}
                              className="btn btn--secondary btn--sm"
                            >
                              <span>
                                {matched ? "Meet travellers" : "View count"}
                              </span>
                              <Icon name="arrow-right" size={13} />
                            </Link>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>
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
