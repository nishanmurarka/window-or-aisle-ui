import { Link } from "react-router-dom";
import type { SavedTripRecord } from "@/types/travel";
import { BoardingPass, Button, Icon } from "@/components";
import {
  formatMismatchSummary,
  isFlightIdentityMatched,
} from "./verification";
import { VerificationStatusBadge } from "./VerificationStatusBadge";

interface TripCardProps {
  trip: SavedTripRecord;
  onVerifyClick?: (trip: SavedTripRecord) => void;
}

export function TripCard({ trip, onVerifyClick }: TripCardProps) {
  const isMatched = isFlightIdentityMatched(trip.verificationStatus);
  const isCancelled = trip.itineraryStatus === "CANCELLED";
  const isCompleted = trip.itineraryStatus === "COMPLETED";

  const mismatchNote = !isMatched
    ? formatMismatchSummary({
        mismatchedFields: trip.lastMismatchedFields,
        reasonCode: trip.lastReasonCode,
      })
    : null;

  const exploreSearch = new URLSearchParams({
    flightNumber: trip.flightNumber,
    originAirport: trip.originAirport,
    destinationAirport: trip.destinationAirport,
    departureDate: trip.departureDate,
  }).toString();

  return (
    <BoardingPass
      body={
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="pass-head" style={{ alignItems: "center" }}>
            <div className="ledger-cell__primary" style={{ fontSize: "1.08rem" }}>
              {trip.originAirport} → {trip.destinationAirport}
            </div>
            <VerificationStatusBadge status={trip.verificationStatus} />
          </div>

          <div className="ledger-cell__secondary">
            {trip.flightNumber} · {trip.departureDate}
          </div>

          <div className="tag-list">
            <span className="tag">{trip.itineraryStatus}</span>
            <span className="tag">
              {trip.isVisible ? "Visible to matches" : "Private"}
            </span>
          </div>

          {mismatchNote && (
            <p className="trip-mismatch-note">{mismatchNote}</p>
          )}
        </div>
      }
      stub={
        isCancelled ? (
          <span className="pass-flight mono">{trip.itineraryStatus}</span>
        ) : isCompleted ? (
          <>
            <span className="pass-flight mono">
              {isMatched ? "COMPLETED" : "LOCKED"}
            </span>
            <Link to={`/?${exploreSearch}`} className="btn btn--secondary btn--sm">
              <Icon name={isMatched ? "arrow-right" : "lock"} size={13} />
              <span>View travellers</span>
            </Link>
          </>
        ) : isMatched ? (
          <>
            <span className="pass-flight mono">MATCHED</span>
            <Link to={`/?${exploreSearch}`} className="btn btn--secondary btn--sm">
              <span>View travellers</span>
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
                  <span>Verify ticket</span>
                </Button>
              )}
              <Link to={`/?${exploreSearch}`} className="btn btn--secondary btn--sm">
                <Icon name="lock" size={13} />
                <span>View travellers</span>
              </Link>
            </div>
          </>
        )
      }
    />
  );
}
