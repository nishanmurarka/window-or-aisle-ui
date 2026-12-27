import { useState } from "react";
import type { Traveller } from "@/types/travel";
import { Icon } from "@/components";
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

export function TravellerCard({
  traveller,
  index,
}: {
  traveller: Traveller;
  index: number;
}) {
  const tone = AVATAR_TONES[index % AVATAR_TONES.length];
  const photoUrl = getSafePhotoUrl(traveller.pictureUrl);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = Boolean(photoUrl && failedUrl !== photoUrl);

  const initial = getFirstInitial(traveller.name);
  const heading =
    typeof traveller.age === "number"
      ? `${initial}, ${traveller.age}`
      : initial;
  const profession = traveller.profession?.trim() || null;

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
  const displayedSharedInterests = sharedInterests.slice(0, 2);
  const extraSharedInterestsCount = Math.max(
    0,
    sharedInterests.length - displayedSharedInterests.length,
  );
  const displayedSharedKeys = new Set(
    displayedSharedInterests.map((item) => item.toLowerCase()),
  );
  const extraInterests = allInterests.filter(
    (item) => !displayedSharedKeys.has(item.toLowerCase()),
  );
  const extraIntentions = primaryShared
    ? intentions.filter((code) => code !== sharedIntentions[0])
    : intentions.slice(1);
  const hasMoreDetails =
    extraInterests.length > 0 || extraIntentions.length > 0;

  const badgeLabel =
    traveller.verificationStatus === "VERIFIED"
      ? "Verified"
      : "Ticket details matched";

  return (
    <article
      className={
        sharedIntentions.length > 0
          ? "traveller-row traveller-row--shared"
          : "traveller-row"
      }
    >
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

          {profession && (
            <p className="traveller-row__profession">{profession}</p>
          )}

          {primaryShared && (
            <p
              className="traveller-row__intention"
              aria-label={`Shared intentions: ${primaryShared.labels}`}
              title={`Shared intentions: ${primaryShared.labels}`}
            >
              <Icon name={primaryShared.meta.icon} size={13} />
              <span>{primaryShared.text}</span>
              {primaryShared.extraCount > 0 && (
                <span className="traveller-row__more">
                  +{primaryShared.extraCount} more
                </span>
              )}
            </p>
          )}

          {!primaryShared && firstIntentionMeta && (
            <p className="traveller-row__intention traveller-row__intention--muted">
              <Icon name={firstIntentionMeta.icon} size={13} />
              <span>{firstIntentionMeta.label}</span>
              {intentions.length > 1 && (
                <span className="traveller-row__more">
                  +{intentions.length - 1} more
                </span>
              )}
            </p>
          )}

          {displayedSharedInterests.length > 0 && (
            <div className="traveller-row__interests">
              {displayedSharedInterests.map((interest) => (
                <span
                  key={interest}
                  className="traveller-chip traveller-chip--shared"
                >
                  {interest}
                </span>
              ))}
              {extraSharedInterestsCount > 0 && (
                <span className="traveller-row__shared-count">
                  +{extraSharedInterestsCount} more shared
                </span>
              )}
            </div>
          )}

          {hasMoreDetails && (
            <details className="traveller-row__details">
              <summary className="traveller-row__summary">More details</summary>
              <div className="traveller-row__details-body">
                {extraIntentions.length > 0 && (
                  <p className="traveller-row__detail-line">
                    <span className="traveller-row__detail-label">Vibe:</span>{" "}
                    {extraIntentions
                      .map((code) => getIntentionMeta(code).label)
                      .join(", ")}
                  </p>
                )}
                {extraInterests.length > 0 && (
                  <p className="traveller-row__detail-line">
                    <span className="traveller-row__detail-label">
                      Interests:
                    </span>{" "}
                    {extraInterests.join(", ")}
                  </p>
                )}
              </div>
            </details>
          )}
        </div>
      </div>
    </article>
  );
}
