import type { RefObject } from "react";
import { Link } from "react-router-dom";
import type {
  DiscoveryCutoffBasis,
  FlightIdentity,
  SavedTripRecord,
  TravellerView,
  ViewerAccess,
} from "@/types/travel";
import { Button, EmptyState, Icon, Problem } from "@/components";
import { TravellerCard } from "./TravellerCard";
import { TravellerPreviewCard } from "./TravellerPreviewCard";
import { TripVerificationBanner } from "./TripVerificationBanner";
import { isFullTravellerSummary } from "./verification";

interface TravellerResultsProps {
  sectionRef: RefObject<HTMLElement | null>;
  flight: FlightIdentity | null;
  trip: SavedTripRecord | null;
  viewerAccess: ViewerAccess | undefined;
  discoveryCutoffBasis: DiscoveryCutoffBasis | null;
  totalVisibleTravellers: number | undefined;
  travellers: TravellerView[];
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMoreError: Error | null;
  listRefreshedNotice: boolean;
  onLoadMore: () => void;
  onVerifyClick: () => void;
}

export function TravellerResults({
  sectionRef,
  flight,
  trip,
  viewerAccess,
  discoveryCutoffBasis,
  totalVisibleTravellers,
  travellers,
  hasMore,
  isLoadingMore,
  loadMoreError,
  listRefreshedNotice,
  onLoadMore,
  onVerifyClick,
}: TravellerResultsProps) {
  // Treat missing viewerAccess conservatively: never render individual profiles without explicit FULL access.
  const effectiveAccess: ViewerAccess =
    viewerAccess === "FULL" || viewerAccess === "CLOSED"
      ? viewerAccess
      : "PREVIEW";

  const count =
    typeof totalVisibleTravellers === "number"
      ? totalVisibleTravellers
      : travellers.length;
  const isUnknownFlight =
    effectiveAccess === "PREVIEW" && discoveryCutoffBasis === null;
  const fullTravellers =
    effectiveAccess === "FULL"
      ? travellers.filter(isFullTravellerSummary)
      : [];

  return (
    <section ref={sectionRef} className="results-section" aria-live="polite">
      <div className="results-header">
        <div className="results-header__title-group">
          <h2 style={{ fontSize: "var(--text-2xl)" }}>Fellow travellers</h2>
          {flight && (
            <p className="flight-header-meta mono">
              {flight.flightNumber} · {flight.originAirport} →{" "}
              {flight.destinationAirport} · {flight.departureDate}
            </p>
          )}
        </div>

        <div className="results-header__meta">
          {effectiveAccess === "FULL" && (
            <span className="pill pill--aisle">Best matches first</span>
          )}
          {effectiveAccess !== "CLOSED" && (
            <span className="pill pill--window mono">
              {count} {count === 1 ? "traveller" : "travellers"}
            </span>
          )}
        </div>
      </div>

      {listRefreshedNotice && (
        <div className="alert alert--info" role="status">
          <Icon name="info" size={16} />
          <span>
            The list was refreshed because traveller availability or preferences
            changed.
          </span>
        </div>
      )}

      <TripVerificationBanner
        trip={trip}
        viewerAccess={effectiveAccess}
        travellerCount={count}
        onVerifyClick={onVerifyClick}
      />

      {effectiveAccess === "CLOSED" ? (
        <EmptyState
          title="Discovery has closed for this flight"
          description={
            flight
              ? `Discovery for ${flight.flightNumber} (${flight.originAirport} → ${flight.destinationAirport}, ${flight.departureDate}) is no longer open.`
              : "Discovery for this flight is no longer open."
          }
          action={
            <div className="empty-state__actions">
              <Link to="/trips" className="btn btn--secondary btn--sm">
                Back to My Trips
              </Link>
              <Link to="/travel" className="btn btn--primary btn--sm">
                Explore flights
              </Link>
            </div>
          }
        />
      ) : effectiveAccess === "PREVIEW" ? (
        <TravellerPreviewCard
          count={count}
          isUnknownFlight={isUnknownFlight}
          onUnlockClick={onVerifyClick}
        />
      ) : fullTravellers.length === 0 ? (
        <EmptyState
          title="No fellow travellers yet"
          description={
            flight
              ? `No other eligible travellers are visible on ${flight.flightNumber} (${flight.originAirport} → ${flight.destinationAirport}, ${flight.departureDate}) right now.`
              : "No other eligible travellers are visible on this flight right now."
          }
          action={
            <div className="empty-state__actions">
              <Link to="/trips" className="btn btn--secondary btn--sm">
                Back to My Trips
              </Link>
              <Link to="/travel" className="btn btn--primary btn--sm">
                Explore flights
              </Link>
            </div>
          }
        />
      ) : (
        <>
          <div className="grid-3">
            {fullTravellers.map((traveller, index) => (
              <TravellerCard
                key={traveller.userId}
                traveller={traveller}
                index={index}
              />
            ))}
          </div>

          <p className="results-footnote">
            Showing server-ranked eligible fellow travellers. Only shared trip
            intentions and interests returned by the server are highlighted.
          </p>

          {loadMoreError && (
            <Problem
              error={loadMoreError}
              message="Could not load more travellers. Please retry."
            />
          )}

          {hasMore && (
            <div className="pagination" style={{ justifyContent: "center" }}>
              <Button
                variant="secondary"
                size="sm"
                loading={isLoadingMore}
                onClick={onLoadMore}
              >
                {isLoadingMore ? "Loading…" : "Load more"}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
