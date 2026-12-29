import { useState, type RefObject } from "react";
import { Link, useNavigate } from "react-router-dom";
import type {
  FlightIdentity,
  RelationshipStatus,
  SavedTripRecord,
  Traveller,
  TravellerView,
  ViewerAccess,
} from "@/types/travel";
import { AirlineLogo, Button, EmptyState, Icon, Problem } from "@/components";
import { resolveExistingConversationId } from "@/features/chat/api";
import { IntroDialog } from "@/features/chat/ChatDialogs";
import { useOptionalChat } from "@/features/chat/ChatProvider";
import type { ChatFolder } from "@/features/chat/types";
import { TravellerCard, type TravellerChatAction } from "./TravellerCard";
import { TravellerPreviewCard } from "./TravellerPreviewCard";
import { TravelIntentionsEditor } from "./TravelIntentionsEditor";
import { TripVerificationBanner } from "./TripVerificationBanner";
import { formatShortFlightDate } from "./journey";
import { isFullTravellerSummary } from "./verification";

interface TravellerResultsProps {
  sectionRef: RefObject<HTMLElement | null>;
  headingRef: RefObject<HTMLHeadingElement | null>;
  userId: string;
  flight: FlightIdentity | null;
  trip: SavedTripRecord | null;
  viewerAccess: ViewerAccess | undefined;
  totalVisibleTravellers: number | undefined;
  travellers: TravellerView[];
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMoreError: Error | null;
  listRefreshedNotice: boolean;
  onLoadMore: () => void;
  onVerifyClick: () => void;
  onPreferencesSaved?: () => void;
  onExploreClick?: () => void;
  hideFlightSummaryRow?: boolean;
}

function getPeerLabel(traveller: Traveller): string {
  const firstWord = (traveller.name ?? "").trim().split(/\s+/).find(Boolean);
  const initial = firstWord ? firstWord[0].toUpperCase() : "T";
  return typeof traveller.age === "number" ? `${initial}, ${traveller.age}` : initial;
}

function folderForStatus(status: RelationshipStatus): ChatFolder | null {
  if (status === "OUTGOING_PENDING") return "OUTGOING";
  if (status === "INCOMING_PENDING") return "INCOMING";
  if (status === "ACTIVE") return "ACTIVE";
  return null;
}

export function TravellerResults({
  sectionRef,
  headingRef,
  userId,
  flight,
  trip,
  viewerAccess,
  totalVisibleTravellers,
  travellers,
  hasMore,
  isLoadingMore,
  loadMoreError,
  listRefreshedNotice,
  onLoadMore,
  onVerifyClick,
  onPreferencesSaved,
  onExploreClick,
  hideFlightSummaryRow = false,
}: TravellerResultsProps) {
  const navigate = useNavigate();
  const chat = useOptionalChat();
  const [editingVibe, setEditingVibe] = useState(false);
  const [introTarget, setIntroTarget] = useState<Traveller | null>(null);
  const [openingUserId, setOpeningUserId] = useState<string | null>(null);

  const effectiveAccess: ViewerAccess =
    viewerAccess === "FULL" || viewerAccess === "CLOSED"
      ? viewerAccess
      : "PREVIEW";

  // Preserve undefined on PREVIEW when server omits/suppresses the aggregate count.
  const knownCount =
    typeof totalVisibleTravellers === "number"
      ? totalVisibleTravellers
      : undefined;
  const fullTravellers =
    effectiveAccess === "FULL"
      ? travellers.filter(isFullTravellerSummary)
      : [];
  const fullDisplayCount =
    typeof knownCount === "number" ? knownCount : fullTravellers.length;

  const canEditVibe = Boolean(
    effectiveAccess === "FULL" &&
      trip &&
      flight &&
      trip.discoveryOpen !== false,
  );
  const canShowChatActions = Boolean(
    effectiveAccess === "FULL" &&
      trip?.flightId != null &&
      flight &&
      !chat?.chatDisabled,
  );

  async function handleOpenExisting(traveller: Traveller, status: RelationshipStatus) {
    const folder = folderForStatus(status);
    if (!folder || trip?.flightId == null) return;
    setOpeningUserId(traveller.userId);
    try {
      const id = await resolveExistingConversationId(
        folder,
        String(trip.flightId),
        traveller.userId,
      );
      if (id) {
        navigate(`/chats/${id}`);
      } else {
        navigate(`/chats?filter=${folder}`);
      }
    } catch {
      navigate(`/chats?filter=${folder}`);
    } finally {
      setOpeningUserId(null);
    }
  }

  function buildChatAction(traveller: Traveller): TravellerChatAction | undefined {
    if (!canShowChatActions) return undefined;
    const status: RelationshipStatus = traveller.relationshipStatus ?? "NONE";
    switch (status) {
      case "NONE":
        return {
          label: "Chat",
          ariaLabel: `Start chat with ${getPeerLabel(traveller)}`,
          icon: "forum",
          variant: "secondary",
          onClick: () => setIntroTarget(traveller),
        };
      case "OUTGOING_PENDING":
        return {
          label: "Pending",
          ariaLabel: "Awaiting reply",
          icon: "clock",
          variant: "ghost",
          loading: openingUserId === traveller.userId,
          onClick: () => void handleOpenExisting(traveller, status),
        };
      case "INCOMING_PENDING":
        return {
          label: "Reply",
          ariaLabel: `Reply to ${getPeerLabel(traveller)}`,
          icon: "forum",
          variant: "primary",
          loading: openingUserId === traveller.userId,
          onClick: () => void handleOpenExisting(traveller, status),
        };
      case "ACTIVE":
        return {
          label: "Open",
          ariaLabel: `Open chat with ${getPeerLabel(traveller)}`,
          icon: "forum",
          variant: "secondary",
          loading: openingUserId === traveller.userId,
          onClick: () => void handleOpenExisting(traveller, status),
        };
      case "UNAVAILABLE":
        return {
          label: "Chat",
          ariaLabel: "Chat unavailable",
          icon: "ban",
          reason: "Messaging isn't available for this passenger.",
          variant: "secondary",
          disabled: true,
        };
    }
  }

  const shortDate = flight ? formatShortFlightDate(flight.departureDate) : "";
  const showRankingNote = effectiveAccess === "FULL" && fullTravellers.length > 1;

  return (
    <section ref={sectionRef} className="results-section" aria-live="polite">
      <div className="results-header">
        <div className="results-header__title-group">
          <div className="results-header__title-row">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="results-heading"
            >
              On your flight
            </h2>
            {effectiveAccess === "FULL" && fullTravellers.length > 0 && (
              <p className="results-header__summary">
                <span>
                  {fullDisplayCount}{" "}
                  {fullDisplayCount === 1 ? "traveller" : "travellers"}
                </span>
                {showRankingNote && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Best matches first</span>
                  </>
                )}
              </p>
            )}
          </div>
          {flight && !hideFlightSummaryRow && (
            <p className="inline-flight-code flight-header-meta mono">
              <AirlineLogo flightNumberOrCode={flight.flightNumber} size={18} />
              <span>
                {flight.flightNumber} · {flight.originAirport} →{" "}
                {flight.destinationAirport} · {shortDate}
              </span>
            </p>
          )}
        </div>
      </div>

      {listRefreshedNotice && (
        <div className="alert alert--info" role="status">
          <Icon name="info" size={16} />
          <span>List refreshed with latest preferences.</span>
        </div>
      )}

      {effectiveAccess === "FULL" ? (
        <>
          <div className="compact-status-bar" role="status">
            <span className="compact-status-bar__text">
              <span className="traveller-row__verified" aria-hidden="true">
                <Icon name="check" size={10} />
              </span>
              <span>
                {trip?.verificationStatus === "VERIFIED"
                  ? "Verified"
                  : "Ticket details matched"}
                {trip && !trip.isVisible ? " · Private" : ""}
              </span>
            </span>
            <div className="compact-status-bar__actions">
              {canEditVibe && (
                <button
                  type="button"
                  className="compact-status-bar__action"
                  aria-expanded={editingVibe}
                  onClick={() => setEditingVibe((prev) => !prev)}
                >
                  {editingVibe ? "Done" : "Edit vibe"}
                </button>
              )}
              <Link to="/trips" className="compact-status-bar__action">
                Manage trip
              </Link>
            </div>
          </div>

          {canEditVibe && editingVibe && trip && flight && (
            <div className="discovery-vibe-panel">
              <TravelIntentionsEditor
                userId={userId}
                itineraryId={trip.itineraryId}
                flight={flight}
                savedIntentions={trip.intentions}
                heading="What's your travel vibe?"
                compact
                onSaved={() => {
                  setEditingVibe(false);
                  onPreferencesSaved?.();
                }}
              />
            </div>
          )}
        </>
      ) : effectiveAccess === "PREVIEW" ? (
        <TripVerificationBanner
          trip={trip}
          viewerAccess={effectiveAccess}
          travellerCount={knownCount}
          onVerifyClick={onVerifyClick}
        />
      ) : null}

      {effectiveAccess === "CLOSED" ? (
        <EmptyState
          title="Discovery has closed for this flight."
          description={
            flight
              ? `${flight.flightNumber} · ${flight.originAirport} → ${flight.destinationAirport} · ${shortDate}`
              : "Discovery for this flight is no longer open."
          }
          action={
            <div className="empty-state__actions">
              <Link to="/trips" className="btn btn--secondary btn--sm">
                Back to my trips
              </Link>
              {onExploreClick ? (
                <Button variant="primary" size="sm" onClick={onExploreClick}>
                  Explore flights
                </Button>
              ) : (
                <Link to="/travel" className="btn btn--primary btn--sm">
                  Explore flights
                </Link>
              )}
            </div>
          }
        />
      ) : effectiveAccess === "PREVIEW" ? (
        <TravellerPreviewCard
          count={knownCount}
          onUnlockClick={onVerifyClick}
        />
      ) : fullTravellers.length === 0 ? (
        <EmptyState
          title="Nobody here yet."
          description="Nobody eligible is visible on this flight right now."
          action={
            <div className="empty-state__actions">
              <Link to="/trips" className="btn btn--secondary btn--sm">
                Back to my trips
              </Link>
              {onExploreClick ? (
                <Button variant="primary" size="sm" onClick={onExploreClick}>
                  Explore flights
                </Button>
              ) : (
                <Link to="/travel" className="btn btn--primary btn--sm">
                  Explore flights
                </Link>
              )}
            </div>
          }
        />
      ) : (
        <>
          <div className="traveller-grid">
            {fullTravellers.map((traveller, index) => (
              <TravellerCard
                key={traveller.userId}
                traveller={traveller}
                index={index}
                chatAction={buildChatAction(traveller)}
              />
            ))}
          </div>

          {loadMoreError && (
            <Problem
              error={loadMoreError}
              message="Could not load more people. Please retry."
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

      {introTarget && trip && flight && (
        <IntroDialog
          open={Boolean(introTarget)}
          flightId={String(trip.flightId)}
          flightNumber={flight.flightNumber}
          recipientUserId={introTarget.userId}
          recipientLabel={getPeerLabel(introTarget)}
          onClose={() => setIntroTarget(null)}
          onOpenExisting={(id) => {
            setIntroTarget(null);
            navigate(`/chats/${id}`);
          }}
          onSent={(conversation, message) => {
            setIntroTarget(null);
            chat?.mergeConfirmedSent(conversation, message);
            chat?.reconcileNow("intro-sent");
            navigate(`/chats/${conversation.id}`);
          }}
        />
      )}
    </section>
  );
}
