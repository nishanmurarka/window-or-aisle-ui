import heroWindowImg from "@/assets/hero-window.jpg";
import { ButtonLink, GoogleGlyph, Icon } from "@/components";
import { BoardingFeedPreview } from "./BoardingFeedPreview";
import { CORRIDORS, PROCESS_STEPS } from "./data";

export function LandingPage({ loginUrl }: { loginUrl: string }) {
  return (
    <>
      {/* Editorial Hero */}
      <section className="container">
        <div className="hero">
          <div className="hero__content">
            <span className="eyebrow">Same-flight discovery</span>

            <h1 className="hero__title">
              Find people on <em>your flight.</em>
            </h1>

            <p className="hero__lead">
              Verify your ticket to see who&apos;s flying and choose whether your
              profile is visible.
            </p>

            <div className="hero__actions">
              <ButtonLink href={loginUrl} variant="ivory" size="lg">
                <GoogleGlyph size={17} />
                <span>Sign in with Google</span>
              </ButtonLink>
              <a href="#departures" className="text-link">
                <span>See example entries</span>
                <Icon name="arrow-right" size={14} />
              </a>
            </div>

            <div className="hero__meta">
              <span>Same-flight only</span>
              <span>Visibility opt-in</span>
              <span>Google sign-in</span>
            </div>
          </div>

          <figure className="hero-figure">
            <div className="hero-figure__frame">
              <img
                src={heroWindowImg}
                alt="Evening light above soft clouds framed by an aircraft window"
                className="hero-figure__img"
              />
            </div>
            <figcaption className="hero-figure__caption">
              <strong>BLR — DEL</strong>
              <span>Example route · Same-flight only</span>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Static Sample Routes Index */}
      <div className="corridor-bar" aria-label="Example routes">
        <div className="container corridor-bar__inner">
          <span className="corridor-bar__label">Example routes</span>
          <div className="corridor-bar__list">
            {CORRIDORS.map((route) => (
              <span key={route} className="corridor-bar__item">
                {route}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Departures Ledger */}
      <BoardingFeedPreview />

      {/* Hairline Process Strip */}
      <section id="process" className="page-section page-section--rule">
        <div className="container stack-md">
          <div className="section-header">
            <span className="eyebrow">How it works</span>
            <h2 className="section-title">From flight search to discovery</h2>
          </div>

          <div className="process-grid">
            {PROCESS_STEPS.map((step) => (
              <article key={step.num} className="process-item">
                <span className="process-item__num">{step.num}</span>
                <h3 className="process-item__title">{step.title}</h3>
                <p className="process-item__text">{step.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Closing Band */}
      <section className="container">
        <div className="closing-band">
          <div className="closing-band__copy">
            <h2 className="closing-band__title">Flying soon? Add your flight.</h2>
            <p className="section-subtitle">
              Same-flight discovery with ticket-detail matching and opt-in
              visibility.
            </p>
          </div>
          <div className="closing-band__actions">
            <ButtonLink href={loginUrl} variant="primary" size="lg">
              <GoogleGlyph size={16} />
              <span>Continue with Google</span>
            </ButtonLink>
            <span className="closing-band__hint">to add your flight</span>
          </div>
        </div>
      </section>
    </>
  );
}
