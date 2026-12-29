import { useId, useState } from "react";
import type { Traveller } from "@/types/travel";
import { Icon, type IconName } from "@/components";
import {
  formatPrimarySharedIntention,
  getIntentionMeta,
  normalizeIntentions,
} from "./intentions";

const AVATAR_TONES = ["crimson", "champagne", "slate"] as const;

function getFirstInitial(name: string | null | undefined): string {
  const firstWord = (name ?? "").trim().split(/\s+/).find(Boolean);
  return firstWord ? firstWord[0].toUpperCase() : "T";
}

function getSafePhotoUrl(pictureUrl: string | null | undefined): string | null {
  if (!pictureUrl) return null;
  const trimmed = pictureUrl.trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return null;
}

export interface TravellerChatAction {
  label: string;
  ariaLabel?: string;
  icon?: IconName;
  reason?: string;
  disabled?: boolean;
  loading?: boolean;
  variant?: "primary" | "secondary" | "ghost";
  onClick?: () => void;
}

export function TravellerCard({
  traveller,
  index,
  chatAction,
}: {
  traveller: Traveller;
  index: number;
  chatAction?: TravellerChatAction;
}) {
  const tone = AVATAR_TONES[index % AVATAR_TONES.length];
  const photoUrl = getSafePhotoUrl(traveller.pictureUrl);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const showPhoto = Boolean(photoUrl && failedUrl !== photoUrl);

  const initial = getFirstInitial(traveller.name);
  const heading =
    typeof traveller.age === "number"
      ? `${initial}, ${traveller.age}`
      : initial;
  const profession = traveller.profession?.trim() || null;
  const gender = traveller.gender?.trim() || null;
  const subtitle = [profession, gender].filter(Boolean).join(" · ") || null;

  const intentions = normalizeIntentions(traveller.intentions);
  const sharedIntentions = normalizeIntentions(traveller.sharedIntentions);
  const primaryShared = formatPrimarySharedIntention(sharedIntentions);
  const firstIntentionMeta =
    !primaryShared && intentions.length > 0
      ? getIntentionMeta(intentions[0])
      : null;

  const allInterests = Array.isArray(traveller.interests)
    ? traveller.interests.map((item) => item.trim()).filter(Boolean)
    : [];
  const sharedInterests = Array.isArray(traveller.sharedInterests)
    ? traveller.sharedInterests.map((item) => item.trim()).filter(Boolean)
    : [];
  const sharedKeys = new Set(sharedInterests.map((item) => item.toLowerCase()));
  const otherInterests = allInterests.filter(
    (item) => !sharedKeys.has(item.toLowerCase()),
  );
  const extraIntentions = primaryShared
    ? intentions.filter((code) => code !== sharedIntentions[0])
    : intentions.slice(1);
  const hasMoreDetails =
    sharedInterests.length > 0 ||
    otherInterests.length > 0 ||
    extraIntentions.length > 0;

  const badgeLabel =
    traveller.verificationStatus === "VERIFIED"
      ? "Verified"
      : "Ticket details matched";

  const hasIntentionRow = Boolean(primaryShared || firstIntentionMeta);

  const identityContent = (
    <div className="traveller-row__left">
      {showPhoto ? (
        <img
          src={photoUrl!}
          alt={`Profile photo for ${heading}`}
          className="traveller-row__avatar traveller-row__avatar--photo"
          onError={() => setFailedUrl(photoUrl)}
        />
      ) : (
        <span
          className={`traveller-row__avatar avatar--${tone}`}
          aria-hidden="true"
        >
          {initial}
        </span>
      )}

      <div className="traveller-row__body">
        <div className="traveller-row__heading-row">
          <h3 className="traveller-row__name">{heading}</h3>
          <span
            className="traveller-row__verified"
            role="img"
            aria-label={badgeLabel}
            title={badgeLabel}
          >
            <Icon name="check" size={11} />
          </span>
        </div>

        {subtitle && <p className="traveller-row__profession">{subtitle}</p>}
      </div>
    </div>
  );

  const intentionContent = primaryShared ? (
    <p
      className="traveller-row__intention"
      aria-label={`Shared intentions: ${primaryShared.labels}`}
      title={`Shared intentions: ${primaryShared.labels}`}
    >
      <Icon name={primaryShared.meta.icon} size={13} />
      <span className="traveller-row__intention-text">{primaryShared.text}</span>
      {primaryShared.extraCount > 0 && (
        <span className="traveller-row__more">
          +{primaryShared.extraCount} more
        </span>
      )}
    </p>
  ) : firstIntentionMeta ? (
    <p className="traveller-row__intention traveller-row__intention--muted">
      <Icon name={firstIntentionMeta.icon} size={13} />
      <span className="traveller-row__intention-text">
        {firstIntentionMeta.label}
      </span>
      {intentions.length > 1 && (
        <span className="traveller-row__more">+{intentions.length - 1} more</span>
      )}
    </p>
  ) : null;

  const toggleDetails = () => setExpanded((prev) => !prev);

  return (
    <article
      className={
        sharedIntentions.length > 0
          ? "traveller-row traveller-row--shared"
          : "traveller-row"
      }
    >
      <div className="traveller-row__top">
        {hasMoreDetails ? (
          <button
            type="button"
            className="traveller-row__identity-toggle"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={toggleDetails}
          >
            {identityContent}
          </button>
        ) : (
          <div className="traveller-row__identity-static">{identityContent}</div>
        )}

        {chatAction && (
          <div className="traveller-row__action">
            <button
              type="button"
              className={`btn btn--${chatAction.variant ?? "secondary"} btn--sm traveller-row__chat-btn`}
              aria-label={chatAction.ariaLabel}
              title={chatAction.ariaLabel}
              disabled={chatAction.disabled || chatAction.loading}
              onClick={chatAction.onClick}
            >
              {chatAction.icon && !chatAction.loading && (
                <Icon name={chatAction.icon} size={14} />
              )}
              <span>{chatAction.loading ? "…" : chatAction.label}</span>
            </button>
          </div>
        )}
      </div>

      {(hasIntentionRow || hasMoreDetails || chatAction?.reason) && (
        hasMoreDetails ? (
          <button
            type="button"
            className={
              hasIntentionRow || chatAction?.reason
                ? "traveller-row__meta-toggle"
                : "traveller-row__meta-toggle traveller-row__meta-toggle--bare"
            }
            aria-expanded={expanded}
            aria-controls={detailsId}
            aria-label={expanded ? "Hide details" : "Show details"}
            onClick={toggleDetails}
          >
            <span className="traveller-row__meta-content">
              {intentionContent}
              {chatAction?.reason && (
                <span className="traveller-row__chat-reason">
                  {chatAction.reason}
                </span>
              )}
            </span>
            <Icon
              name="chevron-down"
              size={16}
              className={
                expanded
                  ? "traveller-row__chevron traveller-row__chevron--open"
                  : "traveller-row__chevron"
              }
            />
          </button>
        ) : (
          <div className="traveller-row__meta-static">
            <span className="traveller-row__meta-content">
              {intentionContent}
              {chatAction?.reason && (
                <span className="traveller-row__chat-reason">
                  {chatAction.reason}
                </span>
              )}
            </span>
          </div>
        )
      )}

      {hasMoreDetails && expanded && (
        <div id={detailsId} className="traveller-row__details-body">
          {extraIntentions.length > 0 && (
            <p className="traveller-row__detail-line">
              <span className="traveller-row__detail-label">Vibe</span>
              <span className="traveller-row__detail-value">
                {extraIntentions
                  .map((code) => getIntentionMeta(code).label)
                  .join(" · ")}
              </span>
            </p>
          )}
          {sharedInterests.length > 0 && (
            <p className="traveller-row__detail-line">
              <span className="traveller-row__detail-label">
                Shared interests
              </span>
              <span className="traveller-row__detail-value traveller-row__detail-value--shared">
                {sharedInterests.join(" · ")}
              </span>
            </p>
          )}
          {otherInterests.length > 0 && (
            <p className="traveller-row__detail-line">
              <span className="traveller-row__detail-label">
                {sharedInterests.length > 0 ? "Other interests" : "Interests"}
              </span>
              <span className="traveller-row__detail-value">
                {otherInterests.join(" · ")}
              </span>
            </p>
          )}
        </div>
      )}
    </article>
  );
}
