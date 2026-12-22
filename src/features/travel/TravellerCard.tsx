import type { Traveller } from "@/types/travel";
import { BoardingPass } from "@/components";
import { getInitials } from "@/features/profile/validation";

const AVATAR_TONES = ["crimson", "champagne", "slate"] as const;

export function TravellerCard({
  traveller,
  index,
}: {
  traveller: Traveller;
  index: number;
}) {
  const tone = AVATAR_TONES[index % AVATAR_TONES.length];

  return (
    <BoardingPass
      body={
        <>
          <header className="pass-head">
            <div className="pass-identity">
              <span className={`avatar avatar--${tone}`} aria-hidden="true">
                {getInitials(traveller.name)}
              </span>
              <div className="pass-meta">
                <h3 className="pass-name">{traveller.name}</h3>
                <p className="pass-route mono">{traveller.profession}</p>
              </div>
            </div>
          </header>

          {traveller.interests.length > 0 && (
            <div className="tag-list">
              {traveller.interests.map((interest) => (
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
          <span className="pass-flight mono">MATCHED ROUTE</span>
          <span className="pill pill--window">Same journey</span>
        </>
      }
    />
  );
}
