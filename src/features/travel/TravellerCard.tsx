import { useState } from "react";
import type { Traveller } from "@/types/travel";
import { BoardingPass } from "@/components";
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

  return (
    <BoardingPass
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

          {interests.length > 0 && (
            <div className="tag-list">
              {interests.map((interest) => (
                <span key={interest} className="tag tag--accent">
                  {interest}
                </span>
              ))}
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
