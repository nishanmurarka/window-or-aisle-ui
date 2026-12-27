import { Link } from "react-router-dom";
import type { Airport, SavedTripRecord } from "@/types/travel";
import { BoardingPass, Button, Icon } from "@/components";
import { getIntentionMeta, normalizeIntentions } from "./intentions";
import {
  buildExploreDeepLink,
  formatDepartureSchedule,
  getAirportCity,
  isTripDiscoveryClosed,
} from "./journey";
import { TravelIntentionsEditor } from "./TravelIntentionsEditor";
import {
  canUnlockTravellers,
  formatMismatchSummary,
  isFlightIdentityMatched,
} from "./verification";
import { VerificationStatusBadge } from "./VerificationStatusBadge";
import { VisibilityToggleControl } from "./VisibilityToggleControl";

interface TripCardProps {
  userId: string;
  trip: SavedTripRecord;
  airports: readonly Airport[];
  onVerifyClick?: (trip: SavedTripRecord) => void;
}

export function TripCard({
  userId,
  trip,
  airports,
  onVerifyClick,
}: TripCardProps) {
  const canUnlock = canUnlockTravellers(trip);
  const isClosed = isTripDiscoveryClosed(trip);
  const isCancelled = trip.itineraryStatus === "CANCELLED";
  const isCompleted = trip.itineraryStatus === "COMPLETED";
  const isMatched = isFlightIdentityMatched(trip.verificationStatus);
  const intentions = normalizeIntentions(trip.intentions);

  const originCity = getAirportCity(airports, trip.originAirport);
  const destCity = getAirportCity(airports, trip.destinationAirport);
  const schedule = formatDepartureSchedule(trip, airports);

  const mismatchNote =
    !isClosed && !canUnlock
      ? formatMismatchSummary({
          mismatchedFields: trip.lastMismatchedFields,
          reasonCode: trip.lastReasonCode,
        })
      : null;

  const flightIdentity = {
    flightNumber: trip.flightNumber,
    originAirport: trip.originAirport,
    destinationAirport: trip.destinationAirport,
    departureDate: trip.departureDate,
  };
  const exploreLink = buildExploreDeepLink(trip);

  return (
    <BoardingPass
      body={
        <div className="trip-card__body">
          <div className="pass-head" style={{ alignItems: "center" }}>
            <div className="ledger-cell__primary" style={{ fontSize: "1.08rem" }}>
              {trip.originAirport} → {trip.destinationAirport}
            </div>
            <VerificationStatusBadge status={trip.verificationStatus} />
          </div>

          {(originCity || destCity) && (
            <div className="compact-trip__cities">
              {originCity ?? trip.originAirport} to{" "}
              {destCity ?? trip.destinationAirport}
            </div>
          )}

          <div className="ledger-cell__secondary">
            {trip.flightNumber} · {schedule.label}
          </div>

          <div className="tag-list">
            <span className="tag">{trip.itineraryStatus}</span>
            <span className="tag">
              {trip.isVisible ? "Visible to matches" : "Private"}
            </span>
            {!isClosed && typeof trip.visibleTravellerCount === "number" && (
              <span className="tag mono">
                {trip.visibleTravellerCount}{" "}
                {trip.visibleTravellerCount === 1 ? "traveller" : "travellers"}
              </span>
            )}
            {isClosed && !isCancelled && !isCompleted && (
              <span className="tag">
                {trip.departureAt
                  ? "Discovery closed"
                  : "Discovery closed / timing unavailable"}
              </span>
            )}
          </div>

          {isClosed && intentions.length > 0 && (
            <div className="tag-list">
              {intentions.map((code) => {
                const meta = getIntentionMeta(code);
                return (
                  <span key={code} className="tag tag--intention">
                    <Icon name={meta.icon} size={12} />
                    <span>{meta.label}</span>
                  </span>
                );
              })}
            </div>
          )}

          {!isClosed && (
            <TravelIntentionsEditor
              userId={userId}
              itineraryId={trip.itineraryId}
              flight={flightIdentity}
              savedIntentions={intentions}
              heading="Trip intentions"
              compact
            />
          )}

          <VisibilityToggleControl
            userId={userId}
            itineraryId={trip.itineraryId}
            flight={flightIdentity}
            isVisible={trip.isVisible}
            isMatched={isMatched}
            discoveryOpen={trip.discoveryOpen}
            compact
          />

          {mismatchNote && <p className="trip-mismatch-note">{mismatchNote}</p>}
        </div>
      }
      stub={
        isClosed ? (
          <span className="pass-flight mono">
            {isCancelled
              ? "CANCELLED"
              : isCompleted
                ? "COMPLETED"
                : "DISCOVERY CLOSED"}
          </span>
        ) : canUnlock ? (
          <>
            <span className="pass-flight mono">MATCHED</span>
            <Link to={exploreLink} className="btn btn--secondary btn--sm">
              <span>Meet fellow travellers</span>
              <Icon name="arrow-right" size={13} />
            </Link>
          </>
        ) : (
          <>
            <span className="pass-flight mono">PRIVATE</span>
            <div className="trip-card__actions">
              {onVerifyClick && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onVerifyClick(trip)}
                >
                  <Icon name="ticket" size={14} />
                  <span>Match ticket</span>
                </Button>
              )}
              <Link to={exploreLink} className="btn btn--secondary btn--sm">
                <Icon name="lock" size={13} />
                <span>View count</span>
              </Link>
            </div>
          </>
        )
      }
    />
  );
}
