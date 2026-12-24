import { Link } from "react-router-dom";
import type { SavedTripRecord } from "@/types/travel";
import { Button, Icon } from "@/components";
import { canUnlockTravellers } from "./verification";
import { VerificationStatusBadge } from "./VerificationStatusBadge";

interface TripVerificationBannerProps {
  trip: SavedTripRecord | null;
  travellerCount: number;
  unlockedByServer?: boolean;
  onVerifyClick: () => void;
}

export function TripVerificationBanner({
  trip,
  travellerCount,
  unlockedByServer = false,
  onVerifyClick,
}: TripVerificationBannerProps) {
  const matched = canUnlockTravellers(trip);

  if (matched || unlockedByServer) {
    return (
      <div className="verify-banner verify-banner--matched" role="status">
        <div className="verify-banner__copy">
          <div className="verify-banner__title-row">
            <VerificationStatusBadge
              status={matched ? trip?.verificationStatus : "DOCUMENT_MATCHED"}
            />
            <span className="verify-banner__count mono">
              {travellerCount}{" "}
              {travellerCount === 1 ? "traveller" : "travellers"}
            </span>
          </div>
          <p className="verify-banner__text">
            Ticket barcode matched this flight (not airline-confirmed identity).
            {matched
              ? trip?.isVisible
                ? " Your profile is visible to other matched travellers."
                : " Your profile is hidden from other travellers on this flight."
              : " Refreshing trip status in My Trips."}
          </p>
        </div>
        <Link to="/trips" className="btn btn--secondary btn--sm">
          <span>View in My Trips</span>
          <Icon name="arrow-right" size={14} />
        </Link>
      </div>
    );
  }

  if (
    trip?.itineraryStatus === "COMPLETED" ||
    trip?.itineraryStatus === "CANCELLED"
  ) {
    const isCompleted = trip.itineraryStatus === "COMPLETED";
    return (
      <div className="verify-banner">
        <div className="verify-banner__copy">
          <div className="verify-banner__title-row">
            <span className="pill">
              <Icon name="lock" size={11} />
              <span>{isCompleted ? "Trip completed" : "Trip cancelled"}</span>
            </span>
            <span className="verify-banner__count mono">
              {travellerCount}{" "}
              {travellerCount === 1 ? "traveller" : "travellers"} on this flight
            </span>
          </div>
          <p className="verify-banner__text">
            {isCompleted
              ? "Fellow-traveller profiles stay locked once a trip is completed."
              : "Cancelled itineraries cannot unlock fellow-traveller profiles."}
          </p>
        </div>

        <Link to="/trips" className="btn btn--secondary btn--sm">
          <span>View in My Trips</span>
          <Icon name="arrow-right" size={14} />
        </Link>
      </div>
    );
  }

  const isRetry = Boolean(trip);

  return (
    <div className="verify-banner">
      <div className="verify-banner__copy">
        <div className="verify-banner__title-row">
          <span className="pill">
            <Icon name="lock" size={11} />
            <span>{isRetry ? "Needs verification" : "Verification required"}</span>
          </span>
          <span className="verify-banner__count mono">
            {travellerCount}{" "}
            {travellerCount === 1 ? "traveller" : "travellers"} on this flight
          </span>
        </div>
        <p className="verify-banner__text">
          {isRetry
            ? "Your trip is saved privately. Upload a clearer or matching ticket to unlock profiles."
            : "Travelling on this flight? Match your ticket to unlock profiles and connections."}
        </p>
      </div>

      <Button variant="primary" size="sm" onClick={onVerifyClick}>
        <Icon name="ticket" size={15} />
        <span>{isRetry ? "Retry verification" : "Verify my trip"}</span>
      </Button>
    </div>
  );
}
