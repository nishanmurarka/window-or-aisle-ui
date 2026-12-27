import { useState } from "react";
import { Link } from "react-router-dom";
import type { Airport, SavedTripRecord } from "@/types/travel";
import { BoardingPass, Button, Icon } from "@/components";
import { normalizeIntentions } from "./intentions";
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
  const [editingVibe, setEditingVibe] = useState(false);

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
            {!isClosed && typeof trip.visibleTravellerCount === "number"
              ? ` · ${trip.visibleTravellerCount} ${trip.visibleTravellerCount === 1 ? "person" : "people"} visible`
              : ""}
            {!isClosed && intentions.length > 0
              ? ` · ${intentions.length} ${intentions.length === 1 ? "vibe" : "vibes"} selected`
              : ""}
          </div>

          {mismatchNote && <p className="trip-mismatch-note">{mismatchNote}</p>}

          {!isClosed && editingVibe && (
            <div className="trip-row__editor">
              <TravelIntentionsEditor
                userId={userId}
                itineraryId={trip.itineraryId}
                flight={flightIdentity}
                savedIntentions={intentions}
                heading="What's your travel vibe?"
                compact
                onSaved={() => setEditingVibe(false)}
              />
            </div>
          )}

          {(isMatched || trip.isVisible) && (
            <div className="trip-row__footer">
              <VisibilityToggleControl
                userId={userId}
                itineraryId={trip.itineraryId}
                flight={flightIdentity}
                isVisible={trip.isVisible}
                isMatched={isMatched}
                discoveryOpen={trip.discoveryOpen}
                compact
              />
            </div>
          )}
        </div>
      }
      stub={
        isClosed ? (
          <span className="pill">
            {isCancelled
              ? "Cancelled"
              : isCompleted
                ? "Completed"
                : "Closed"}
          </span>
        ) : canUnlock ? (
          <div className="trip-card__actions">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={editingVibe}
              onClick={() => setEditingVibe((prev) => !prev)}
            >
              {editingVibe ? "Done" : "Edit vibe"}
            </Button>
            <Link to={exploreLink} className="btn btn--secondary btn--sm">
              <span>See who&apos;s flying</span>
              <Icon name="arrow-right" size={13} />
            </Link>
          </div>
        ) : (
          <div className="trip-card__actions">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={editingVibe}
              onClick={() => setEditingVibe((prev) => !prev)}
            >
              {editingVibe ? "Done" : "Edit vibe"}
            </Button>
            {onVerifyClick && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => onVerifyClick(trip)}
              >
                <Icon name="ticket" size={14} />
                <span>Verify your ticket</span>
              </Button>
            )}
            <Link to={exploreLink} className="btn btn--secondary btn--sm">
              <span>View flight</span>
            </Link>
          </div>
        )
      }
    />
  );
}
