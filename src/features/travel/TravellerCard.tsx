import { useState } from "react";
import type { Traveller } from "@/types/travel";
import { BoardingPass, Icon } from "@/components";
import {
  formatSharedIntentionsSummary,
  formatSharedInterestsSummary,
  getIntentionMeta,
  normalizeIntentions,
} from "./intentions";
import { VerificationStatusBadge } from "./VerificationStatusBadge";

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
    typeof traveller.age === "number" ? `${initial},${traveller.age}` : initial;
  const subtitle = [
    traveller.gender?.trim() || null,
    traveller.profession?.trim() || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const interests = Array.isArray(traveller.interests)
    ? traveller.interests.filter((item) => item.trim().length > 0)
    : [];
  const intentions = normalizeIntentions(traveller.intentions);
  const sharedIntentions = normalizeIntentions(traveller.sharedIntentions);
  const sharedIntentionSet = new Set(sharedIntentions);
  const sharedInterests = Array.isArray(traveller.sharedInterests)
    ? traveller.sharedInterests.filter((item) => item.trim().length > 0)
    : [];
  const sharedInterestKeys = new Set(
    sharedInterests.map((item) => item.trim().toLowerCase()),
  );

  const sharedIntentionSummary = formatSharedIntentionsSummary(sharedIntentions);
  const sharedIntentionLabels = sharedIntentions
    .map((code) => getIntentionMeta(code).label)
    .join(", ");
  const sharedInterestSummary = formatSharedInterestsSummary(sharedInterests);

  return (
    <BoardingPass
      className={
        sharedIntentions.length > 0 ? "boarding-pass--shared" : undefined
      }
      body={
        <>
          <header className="pass-head">
            <div className="pass-identity">
              {showPhoto ? (
                <img
                  src={photoUrl!}
                  alt="Traveller profile photo"
                  className="avatar avatar--photo"
                  onError={() => setFailedUrl(photoUrl)}
                />
              ) : (
                <span className={`avatar avatar--${tone}`} aria-hidden="true">
                  {initial}
                </span>
              )}
              <div className="pass-meta">
                <h3 className="pass-name">{heading}</h3>
                {subtitle && <p className="pass-route mono">{subtitle}</p>}
              </div>
            </div>
          </header>

          {(sharedIntentionSummary || sharedInterestSummary) && (
            <div className="shared-reasons">
              {sharedIntentionSummary && (
                <span
                  className="pill pill--window"
                  title={`Shared intentions: ${sharedIntentionLabels}`}
                  aria-label={`Shared intentions: ${sharedIntentionLabels}`}
                >
                  <Icon name="sparkle" size={11} />
                  <span>{sharedIntentionSummary}</span>
                </span>
              )}
              {sharedInterestSummary && (
                <span
                  className="pill pill--aisle"
                  title={`Shared interests: ${sharedInterests.join(", ")}`}
                  aria-label={`Shared interests: ${sharedInterests.join(", ")}`}
                >
                  <span>{sharedInterestSummary}</span>
                </span>
              )}
            </div>
          )}

          {intentions.length > 0 && (
            <div className="traveller-section">
              <span className="traveller-section__label">Trip intentions</span>
              <div className="tag-list">
                {intentions.map((code) => {
                  const meta = getIntentionMeta(code);
                  const isShared = sharedIntentionSet.has(code);
                  return (
                    <span
                      key={code}
                      className={
                        isShared ? "tag tag--intention-shared" : "tag tag--intention"
                      }
                    >
                      <Icon name={meta.icon} size={12} />
                      <span>{meta.label}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {interests.length > 0 && (
            <div className="traveller-section">
              <span className="traveller-section__label">Interests</span>
              <div className="tag-list">
                {interests.map((interest) => {
                  const isShared = sharedInterestKeys.has(
                    interest.trim().toLowerCase(),
                  );
                  return (
                    <span
                      key={interest}
                      className={isShared ? "tag tag--accent" : "tag"}
                    >
                      {interest}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </>
      }
      stub={
        <>
          <span className="pass-flight mono">SAME FLIGHT</span>
          <VerificationStatusBadge status={traveller.verificationStatus} />
        </>
      }
    />
  );
}
