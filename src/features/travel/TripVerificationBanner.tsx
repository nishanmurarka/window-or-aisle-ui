import { Link } from "react-router-dom";
import type { SavedTripRecord, ViewerAccess } from "@/types/travel";
import { Button, Icon } from "@/components";
import { VerificationStatusBadge } from "./VerificationStatusBadge";

interface TripVerificationBannerProps {
  trip: SavedTripRecord | null;
  viewerAccess: ViewerAccess;
  travellerCount: number;
  onVerifyClick: () => void;
}

export function TripVerificationBanner({
  trip,
  viewerAccess,
  travellerCount,
  onVerifyClick,
}: TripVerificationBannerProps) {
  if (viewerAccess === "FULL") {
    return (
      <div className="verify-banner verify-banner--matched" role="status">
        <div className="verify-banner__copy">
          <div className="verify-banner__title-row">
            <VerificationStatusBadge
              status={trip?.verificationStatus ?? "DOCUMENT_MATCHED"}
            />
            <span className="verify-banner__count mono">
              {travellerCount}{" "}
              {travellerCount === 1 ? "traveller" : "travellers"}
            </span>
          </div>
          <p className="verify-banner__text">
            Ticket barcode details matched this flight (not airline-confirmed
            identity).
            {trip
              ? trip.isVisible
                ? " Your profile is visible to eligible fellow travellers on this flight."
                : " Your profile stays private—only you can browse right now."
              : ""}
          </p>
        </div>
        <Link to="/trips" className="btn btn--secondary btn--sm">
          <span>View in My Trips</span>
          <Icon name="arrow-right" size={14} />
        </Link>
      </div>
    );
  }

  if (viewerAccess === "CLOSED") {
    return (
      <div className="verify-banner">
        <div className="verify-banner__copy">
          <div className="verify-banner__title-row">
            <span className="pill">
              <Icon name="clock" size={11} />
              <span>Discovery closed</span>
            </span>
          </div>
          <p className="verify-banner__text">
            Discovery has closed for this flight. Past trip records remain in My
            Trips, and you can still turn off visibility there.
          </p>
        </div>
        <Link to="/trips" className="btn btn--secondary btn--sm">
          <span>Back to My Trips</span>
          <Icon name="arrow-right" size={14} />
        </Link>
      </div>
    );
  }

  const isRetry = Boolean(trip && trip.itineraryStatus === "ACTIVE");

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
            ? "Your trip is saved privately. Match a readable ticket barcode to unlock profiles."
            : "Travelling on this flight? Match your ticket to unlock eligible fellow-traveller profiles."}
        </p>
      </div>

      <Button variant="primary" size="sm" onClick={onVerifyClick}>
        <Icon name="ticket" size={15} />
        <span>{isRetry ? "Retry verification" : "Match your ticket"}</span>
      </Button>
    </div>
  );
}
