import { BoardingPass, Icon } from "@/components";
import { getInitials } from "./validation";

interface ProfilePreviewCardProps {
  name: string;
  age: string;
  gender: string;
  profession: string;
  interests: string[];
}

export function ProfilePreviewCard({
  name,
  age,
  gender,
  profession,
  interests,
}: ProfilePreviewCardProps) {
  const displayName = name.trim() || "Your Name";
  const subtitleParts = [
    profession.trim() || "Fellow traveller",
    age.trim() ? `${age.trim()}` : null,
    gender.trim() || null,
  ].filter(Boolean);

  return (
    <aside className="preview-sticky" aria-label="Live boarding profile preview">
      <span className="preview-label">Live boarding pass preview</span>

      <BoardingPass
        body={
          <>
            <header className="pass-head">
              <div className="pass-identity">
                <span className="avatar avatar--champagne" aria-hidden="true">
                  {getInitials(displayName)}
                </span>
                <div className="pass-meta">
                  <h2 className="pass-name">{displayName}</h2>
                  <p className="pass-route mono">{subtitleParts.join(" · ")}</p>
                </div>
              </div>
              <span className="pill pill--window">Boarding</span>
            </header>

            <div className="tag-list">
              {interests.length > 0 ? (
                interests.slice(0, 8).map((interest) => (
                  <span key={interest} className="tag tag--accent">
                    {interest}
                  </span>
                ))
              ) : (
                <span className="tag">Add interests to show your vibe</span>
              )}
              {interests.length > 8 && (
                <span className="tag">+{interests.length - 8} more</span>
              )}
            </div>
          </>
        }
        stub={
          <>
            <span className="pass-flight mono">GATE READY · VERIFIED</span>
            <span className="pill pill--crimson">
              <Icon name="shield" size={12} />
              <span>Private by default</span>
            </span>
          </>
        }
      />

      <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
        Only your name, occupation, and interests appear when matched with other
        travellers on the same route.
      </p>
    </aside>
  );
}
