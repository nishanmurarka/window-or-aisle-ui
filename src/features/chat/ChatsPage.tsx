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
            Connections aren&apos;t available yet.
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
            <h2 style={{ fontSize: "var(--text-xl)" }}>
              Messaging is not available yet
            </h2>
            <p style={{ fontSize: "var(--text-sm)" }}>
              For now, add your upcoming flights on Explore to see eligible
              visible people on the same flight.
            </p>
            <Link to="/travel" className="btn btn--secondary">
              <Icon name="compass" size={15} />
              <span>Explore flights</span>
            </Link>
          </div>
        </Card>
      </div>
    </section>
  );
}
