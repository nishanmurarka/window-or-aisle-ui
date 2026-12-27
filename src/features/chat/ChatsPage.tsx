import { Link } from "react-router-dom";
import { Card, Icon } from "@/components";

export function ChatsPage() {
  return (
    <section className="page-section page-section--tight">
      <div className="container stack-md">
        <header className="travel-hero" style={{ marginBottom: 0 }}>
          <span className="eyebrow">Messaging</span>
          <h1 className="travel-hero__title">Chats</h1>
          <p className="section-subtitle" style={{ maxWidth: "54ch" }}>
            Direct conversations with matched travellers are coming soon.
          </p>
        </header>

        <Card paddedLarge>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              gap: 14,
              maxWidth: "52ch",
            }}
          >
            <span className="pill pill--window">Coming soon</span>
            <h2 style={{ fontSize: "var(--text-xl)" }}>
              Calm, opt-in messaging is on the roadmap
            </h2>
            <p style={{ fontSize: "var(--text-sm)" }}>
              For now, add your upcoming itineraries on Explore so fellow travellers
              on your route can discover you.
            </p>
            <Link to="/travel" className="btn btn--secondary">
              <Icon name="compass" size={15} />
              <span>Explore travellers</span>
            </Link>
          </div>
        </Card>
      </div>
    </section>
  );
}
