import heroWindowImg from "@/assets/hero-window.jpg";
import { ButtonLink, Card, GoogleGlyph, Icon } from "@/components";
import { BoardingFeedPreview } from "./BoardingFeedPreview";
import { ONBOARDING_STEPS, ROUTE_CORRIDORS } from "./data";
import { SeatMoodShowcase } from "./SeatMoodShowcase";

export function LandingPage({ loginUrl }: { loginUrl: string }) {
  const repeatedCorridors = [...ROUTE_CORRIDORS, ...ROUTE_CORRIDORS];

  return (
    <>
      {/* Editorial Hero */}
      <section className="container">
        <div className="hero">
          <div className="hero__content">
            <span className="eyebrow">
              <span className="eyebrow__dot" aria-hidden="true" />
              For flyers, layovers &amp; terminal coffees
            </span>

            <h1 className="hero__title">
              Meet someone{" "}
              <span className="serif-accent">worth sitting next to</span>
            </h1>

            <p className="hero__lead">
              Share your upcoming flight or airport layover on windoworaisle.in to
              spot fellow travellers heading the same way—whether you prefer quiet
              window views or easygoing aisle chats.
            </p>

            <div className="hero__actions">
              <ButtonLink href={loginUrl} variant="ivory" size="lg">
                <GoogleGlyph size={19} />
                <span>Sign in with Google</span>
              </ButtonLink>
              <ButtonLink href="#routes" variant="secondary" size="lg">
                <span>Preview routes</span>
                <Icon name="arrow-right" size={16} />
              </ButtonLink>
            </div>

            <ul className="hero__trust" aria-label="Privacy highlights">
              <li className="hero__trust-item">
                <Icon name="shield" size={14} />
                <span>No PNR required</span>
              </li>
              <li className="hero__trust-item">
                <Icon name="sparkle" size={14} />
                <span>Mutual opt-in</span>
              </li>
              <li className="hero__trust-item">
                <Icon name="clock" size={14} />
                <span>Under 60 seconds to post</span>
              </li>
            </ul>
          </div>

          <div className="hero-portal">
            <div className="hero-portal__inner">
              <img
                src={heroWindowImg}
                alt="Twilight view through an airplane window over a golden sea of clouds"
                className="hero-portal__img"
                style={{ objectPosition: "center 40%" }}
              />
              <div className="hero-portal__scrim" aria-hidden="true" />

              <div className="hero-portal__top-badge">
                <span className="telemetry-pill">FL350 · GOLDEN HOUR</span>
                <span className="pill pill--window mono">14A</span>
              </div>

              <div className="hero-portal__card">
                <div className="hero-portal__route">
                  <span className="hero-portal__airport">BLR</span>
                  <span className="hero-portal__line" aria-hidden="true">
                    <span className="hero-portal__dashed" />
                    <Icon name="plane" size={15} />
                    <span className="hero-portal__dashed" />
                  </span>
                  <span className="hero-portal__airport">DEL</span>
                </div>
                <div className="hero-portal__caption">
                  <span>Quiet window views · Filter coffee at T2</span>
                  <span className="mono" style={{ color: "var(--champagne-300)" }}>
                    Sample route
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Ambient Corridor Ticker */}
      <div className="corridor-strip" aria-label="Popular travel corridors">
        <div className="corridor-strip__track">
          {repeatedCorridors.map((corridor, idx) => (
            <span key={`${corridor}-${idx}`} className="corridor-item">
              <strong>{corridor}</strong>
              <span className="corridor-sep" aria-hidden="true">
                ✦
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Filterable Boarding Pass Preview */}
      <BoardingFeedPreview />

      {/* Window vs Aisle + Lounge Banner */}
      <SeatMoodShowcase />

      {/* Three Steps */}
      <section id="how-it-works" className="page-section page-section--tight">
        <div className="container stack-lg">
          <div className="section-header">
            <h2 className="section-title">
              Three steps from <span className="serif-accent">gate to hello</span>
            </h2>
            <p className="section-subtitle">
              Designed to stay quiet, respectful, and fast when you are packing for a
              flight.
            </p>
          </div>

          <div className="grid-3">
            {ONBOARDING_STEPS.map((step) => (
              <Card key={step.num} interactive className="step-card">
                <header className="step-card__head">
                  <span className="step-card__num" aria-hidden="true">
                    {step.num}
                  </span>
                  <span className="step-card__icon" aria-hidden="true">
                    <Icon name={step.icon} size={19} />
                  </span>
                </header>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <h3 className="step-card__title">{step.title}</h3>
                  <p className="step-card__text">{step.text}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="page-section">
        <div className="container">
          <div className="cta-banner">
            <div className="cta-banner__copy">
              <span className="preview-label">Ready for departure</span>
              <h2 className="cta-banner__title">
                Flying soon? Put your trip on the{" "}
                <span className="serif-accent">board.</span>
              </h2>
              <p className="section-subtitle">
                Join fellow travellers across Indian and international routes on
                windoworaisle.in.
              </p>
            </div>
            <div className="cta-banner__actions">
              <ButtonLink href={loginUrl} variant="primary" size="lg">
                <Icon name="takeoff" size={17} />
                <span>List your next flight</span>
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
