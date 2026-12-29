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
          label: "Say hello",
          variant: "secondary",
          onClick: () => setIntroTarget(traveller),
        };
      case "OUTGOING_PENDING":
        return {
          label: "Awaiting reply",
          variant: "ghost",
          loading: openingUserId === traveller.userId,
          onClick: () => void handleOpenExisting(traveller, status),
        };
      case "INCOMING_PENDING":
        return {
          label: "Reply",
          variant: "primary",
          loading: openingUserId === traveller.userId,
          onClick: () => void handleOpenExisting(traveller, status),
        };
      case "ACTIVE":
        return {
          label: "Open chat",
          variant: "secondary",
          loading: openingUserId === traveller.userId,
          onClick: () => void handleOpenExisting(traveller, status),
        };
      case "UNAVAILABLE":
        return {
          label: "Unavailable",
          variant: "ghost",
          disabled: true,
        };
    }
  }

  return (
    <section ref={sectionRef} className="results-section" aria-live="polite">
      <div className="results-header">
        <div className="results-header__title-group">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="results-heading"
            style={{ fontSize: "var(--text-2xl)" }}
          >
            Who&apos;s on your flight?
          </h2>
          {flight && (
            <p className="inline-flight-code flight-header-meta mono">
              <AirlineLogo flightNumberOrCode={flight.flightNumber} size={18} />
              <span>
                {flight.flightNumber} · {flight.originAirport} →{" "}
                {flight.destinationAirport} · {flight.departureDate}
              </span>
            </p>
          )}
        </div>

        <div className="results-header__meta">
          {effectiveAccess === "FULL" && fullTravellers.length > 0 && (
            <p className="results-header__summary">
              <span>
                {fullDisplayCount}{" "}
                {fullDisplayCount === 1 ? "person" : "people"} on your flight
              </span>
              <span aria-hidden="true">·</span>
              <span>Best matches first</span>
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
                <Icon name="check" size={11} />
              </span>
              <span>
                {trip?.verificationStatus === "VERIFIED"
                  ? "Verified"
                  : "Ticket details matched"}
                {trip
                  ? trip.isVisible
                    ? " · Visible"
                    : " · Private"
                  : ""}
              </span>
            </span>
            <div className="compact-status-bar__actions">
              {canEditVibe && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-expanded={editingVibe}
                  onClick={() => setEditingVibe((prev) => !prev)}
                >
                  {editingVibe ? "Done" : "Edit vibe"}
                </Button>
              )}
              <Link to="/trips" className="btn btn--secondary btn--sm">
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
              ? `${flight.flightNumber} · ${flight.originAirport} → ${flight.destinationAirport} · ${flight.departureDate}`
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
