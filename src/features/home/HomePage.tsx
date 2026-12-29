import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { SavedTripRecord } from "@/types/travel";
import {
  AirlineLogo,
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
import {
  getIntentionLabel,
  normalizeIntentions,
} from "@/features/travel/intentions";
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
  const [vibeExpandedForTrip, setVibeExpandedForTrip] = useState<number | null>(
    null,
  );

  const firstName = getFirstName(name);
  const { upcoming } = useMemo(() => splitTrips(trips), [trips]);
  const heroTrip = upcoming[0] ?? null;
  const otherUpcoming = upcoming.slice(1);

  return (
    <section className="page-section page-section--tight">
      <div className="container stack-md">
        <header className="home-greeting">
          <div className="home-greeting__copy">
            <h1 className="travel-hero__title">
              {firstName ? `Welcome back, ${firstName}` : "Your journeys"}
            </h1>
          </div>

          <Link to="/travel" className="btn btn--secondary btn--sm">
            <Icon name="compass" size={15} />
            <span>Add a flight</span>
          </Link>
        </header>

        {tripsQuery.isLoading ? (
          <div className="stack-md" aria-live="polite" aria-busy="true">
            <Card paddedLarge>
              <div className="stack-sm">
                <div className="skeleton" style={{ width: 120, height: 14 }} />
                <div className="skeleton" style={{ width: "48%", height: 28 }} />
              </div>
            </Card>
            <TravellerSkeletonGrid />
          </div>
        ) : tripsQuery.isError ? (
          <div className="stack-sm">
            <Problem
              error={tripsQuery.error}
              message="Could not load your trips. Please retry."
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
            description="Search for your flight and verify your ticket to see who's flying."
            action={
              <Link to="/travel" className="btn btn--primary btn--lg">
                <Icon name="takeoff" size={16} />
                <span>Add a flight</span>
              </Link>
            }
          />
        ) : (
          <>
            {(() => {
              const originCity = getAirportCity(airports, heroTrip.originAirport);
              const destCity = getAirportCity(
                airports,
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
              const flightIdentity = {
                flightNumber: heroTrip.flightNumber,
                originAirport: heroTrip.originAirport,
                destinationAirport: heroTrip.destinationAirport,
                departureDate: heroTrip.departureDate,
              };

              return (
                <Card paddedLarge className="hero-journey">
                  <div className="hero-journey__top">
                    <div className="hero-journey__route-block">
                      <div className="hero-journey__badges">
                        <AirlineLogo
                          flightNumberOrCode={heroTrip.flightNumber}
                          size={22}
                        />
                        <span className="pill pill--window mono">
                          {heroTrip.flightNumber}
                        </span>
                        <VerificationStatusBadge
                          status={heroTrip.verificationStatus}
                        />
                        {countdown && (
                          <span className="pill pill--aisle mono">
                            <Icon name="clock" size={11} />
                            <span>{countdown}</span>
                          </span>
                        )}
                      </div>

                      <h2 className="hero-journey__route">
                        <span>{heroTrip.originAirport}</span>
                        <span className="hero-journey__arrow" aria-hidden="true">
                          →
                        </span>
                        <span>{heroTrip.destinationAirport}</span>
                      </h2>

                      {(originCity || destCity) && (
                        <p className="hero-journey__cities">
                          {originCity ?? heroTrip.originAirport} to{" "}
                          {destCity ?? heroTrip.destinationAirport}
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
                  </div>

                  <div className="hero-journey__ctas">
                    {matched ? (
                      <Link to={exploreLink} className="btn btn--primary btn--lg">
                        <Icon name="users" size={16} />
                        <span>See who&apos;s flying</span>
                      </Link>
                    ) : (
                      <>
                        <Button
                          variant="primary"
                          size="lg"
                          onClick={() => setVerifyingTrip(heroTrip)}
                        >
                          <Icon name="ticket" size={16} />
                          <span>Verify your ticket</span>
                        </Button>
                        <Link
                          to={exploreLink}
                          className="btn btn--secondary btn--lg"
                        >
                          <span>View flight</span>
                        </Link>
                      </>
                    )}

                    {travellerCount !== undefined && (
                      <span
                        className={
                          travellerCount > 0
                            ? "hero-journey__presence hero-journey__presence--active"
                            : "hero-journey__presence"
                        }
                      >
                        <span className="hero-journey__dot" aria-hidden="true" />
                        <span>
                          {travellerCount === 0
                            ? "Nobody here yet"
                            : `${travellerCount} ${travellerCount === 1 ? "person" : "people"} on your flight`}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="hero-journey__divider" aria-hidden="true" />

                  <VisibilityToggleControl
                    userId={userId}
                    itineraryId={heroTrip.itineraryId}
                    flight={flightIdentity}
                    isVisible={heroTrip.isVisible}
                    isMatched={isFlightIdentityMatched(
                      heroTrip.verificationStatus,
                    )}
                    discoveryOpen={heroTrip.discoveryOpen}
                    compact
                  />

                  <div className="hero-journey__divider" aria-hidden="true" />

                  {(() => {
                    const normalizedVibes = normalizeIntentions(
                      heroTrip.intentions,
                    );
                    const vibeSummary =
                      normalizedVibes.length > 0
                        ? normalizedVibes
                            .map((code) => getIntentionLabel(code))
                            .join(", ")
                        : "Not set";
                    const vibeExpanded =
                      vibeExpandedForTrip === heroTrip.itineraryId;

                    return (
                      <div className="hero-vibe-collapse">
                        <div className="hero-vibe-collapse__head">
                          <div className="hero-vibe-collapse__copy">
                            <span className="hero-vibe-collapse__title">
                              Travel vibe
                            </span>
                            {!vibeExpanded && (
                              <span
                                className={
                                  normalizedVibes.length > 0
                                    ? "hero-vibe-collapse__summary hero-vibe-collapse__summary--set"
                                    : "hero-vibe-collapse__summary"
                                }
                              >
                                {vibeSummary}
                              </span>
                            )}
                          </div>

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-expanded={vibeExpanded}
                            onClick={() =>
                              setVibeExpandedForTrip((prev) =>
                                prev === heroTrip.itineraryId
                                  ? null
                                  : heroTrip.itineraryId,
                              )
                            }
                          >
                            <span>{vibeExpanded ? "Done" : "Edit vibe"}</span>
                            <Icon
                              name="chevron-down"
                              size={14}
                              className={
                                vibeExpanded
                                  ? "hero-vibe-collapse__chevron hero-vibe-collapse__chevron--open"
                                  : "hero-vibe-collapse__chevron"
                              }
                            />
                          </Button>
                        </div>

                        {vibeExpanded && (
                          <div className="hero-vibe-collapse__body">
                            <TravelIntentionsEditor
                              userId={userId}
                              itineraryId={heroTrip.itineraryId}
                              flight={flightIdentity}
                              savedIntentions={normalizedVibes}
                              closed={heroTrip.discoveryOpen === false}
                              heading="What's your travel vibe?"
                              compact
                              onSaved={() => setVibeExpandedForTrip(null)}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </Card>
              );
            })()}

            <section className="home-upcoming">
              <div className="home-upcoming__head">
                <h2 className="trips-section__title">
                  {otherUpcoming.length > 0 ? "Other upcoming trips" : "Trips"}
                </h2>
                <Link to="/trips" className="text-link">
                  <span>View all trips</span>
                  <Icon name="arrow-right" size={14} />
                </Link>
              </div>

              {otherUpcoming.length > 0 && (
                <div className="grid-2">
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
                      <Card key={trip.itineraryId} className="compact-trip">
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
                        <div className="compact-trip__foot">
                          <span className="inline-flight-code ledger-cell__secondary">
                            <AirlineLogo
                              flightNumberOrCode={trip.flightNumber}
                              size={18}
                            />
                            <span>
                              {trip.flightNumber} · {schedule.label}
                            </span>
                          </span>
                          <Link
                            to={buildExploreDeepLink(trip)}
                            className="btn btn--secondary btn--sm"
                          >
                            <span>{matched ? "See who's flying" : "View flight"}</span>
                          </Link>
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
