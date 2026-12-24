import { useState, type RefObject } from "react";
import type {
  FlightIdentity,
  SavedTripRecord,
  TravellerView,
} from "@/types/travel";
import { Button, EmptyState } from "@/components";
import { TravellerCard } from "./TravellerCard";
import { TravellerPreviewCard } from "./TravellerPreviewCard";
import { TripVerificationBanner } from "./TripVerificationBanner";
import { isFullTravellerSummary } from "./verification";

interface TravellerResultsProps {
  sectionRef: RefObject<HTMLElement | null>;
  flight: FlightIdentity | null;
  trip: SavedTripRecord | null;
  travellers: TravellerView[];
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  onVerifyClick: () => void;
}

export function TravellerResults({
  sectionRef,
  flight,
  trip,
  travellers,
  hasMore,
  isLoadingMore,
  onLoadMore,
  onVerifyClick,
}: TravellerResultsProps) {
  const hasFullProfiles = travellers.some(isFullTravellerSummary);
  const [expandedNotice, setExpandedNotice] = useState(false);

  return (
    <section
      ref={sectionRef}
      className="results-section"
      aria-live="polite"
    >
      <div className="results-header">
        <h2 style={{ fontSize: "var(--text-2xl)" }}>Fellow travellers</h2>
        <span className="pill pill--window mono">
          {travellers.length} found
        </span>
      </div>

      <TripVerificationBanner
        trip={trip}
        travellerCount={travellers.length}
        unlockedByServer={hasFullProfiles}
        onVerifyClick={onVerifyClick}
      />

      {travellers.length === 0 ? (
        <EmptyState
          title="No traveller found"
          description={
            flight
              ? `No visible travellers are listed on ${flight.flightNumber} (${flight.originAirport} → ${flight.destinationAirport}, ${flight.departureDate}) yet. You can still match your ticket above to save this trip.`
              : "No visible travellers are listed on this flight right now."
          }
        />
      ) : hasFullProfiles ? (
        <>
          <div className="grid-3">
            {travellers.map((traveller, index) =>
              isFullTravellerSummary(traveller) ? (
                <TravellerCard
                  key={traveller.userId}
                  traveller={traveller}
                  index={index}
                />
              ) : (
                <TravellerPreviewCard
                  key={`preview-${index}`}
                  onUnlockClick={onVerifyClick}
                />
              ),
            )}
          </div>
          <p className="results-footnote">
            {expandedNotice
              ? "Connections and chat endpoints are not available on the backend yet."
              : "Showing server-permitted profile fields. Connection requests and chat will appear once enabled by the backend."}
            {!expandedNotice && (
              <>
                {" "}
                <button
                  type="button"
                  className="inline-note-btn"
                  onClick={() => setExpandedNotice(true)}
                >
                  Why can&apos;t I connect yet?
                </button>
              </>
            )}
          </p>
        </>
      ) : (
        <div className="grid-3">
          {travellers.map((_, index) => (
            <TravellerPreviewCard
              key={`preview-${index}`}
              onUnlockClick={onVerifyClick}
            />
          ))}
        </div>
      )}

      {hasFullProfiles && hasMore && (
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
    </section>
  );
}
