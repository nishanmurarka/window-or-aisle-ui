import heroWindowImg from "@/assets/hero-window.jpg";
import { ButtonLink, GoogleGlyph, Icon } from "@/components";
import { BoardingFeedPreview } from "./BoardingFeedPreview";
import { CORRIDORS, PROCESS_STEPS } from "./data";
import { SeatMoodShowcase } from "./SeatMoodShowcase";

export function LandingPage({ loginUrl }: { loginUrl: string }) {
  return (
    <>
      {/* Editorial Hero */}
      <section className="container">
        <div className="hero">
          <div className="hero__content">
            <span className="eyebrow">Private transit network</span>

            <h1 className="hero__title">
              A quieter way to meet <em>fellow travellers.</em>
            </h1>

            <p className="hero__lead">
              Share your upcoming flight or layover to connect with verified flyers
              heading the same way—whether over a terminal coffee or a shared ride
              from arrivals.
            </p>

            <div className="hero__actions">
              <ButtonLink href={loginUrl} variant="ivory" size="lg">
                <GoogleGlyph size={17} />
                <span>Sign in with Google</span>
              </ButtonLink>
              <a href="#departures" className="text-link">
                <span>View departures</span>
                <Icon name="arrow-right" size={14} />
              </a>
            </div>

            <div className="hero__meta">
              <span>No PNR required</span>
              <span>Mutual opt-in</span>
              <span>Google verified</span>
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
              <span>FL350 · Evening corridor</span>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Static Hub Corridor Index */}
      <div className="corridor-bar" aria-label="Featured travel corridors">
        <div className="container corridor-bar__inner">
          <span className="corridor-bar__label">Active corridors</span>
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

      {/* Lounge Photo + Window/Aisle Selector */}
      <SeatMoodShowcase />

      {/* Hairline Process Strip */}
      <section id="process" className="page-section page-section--rule">
        <div className="container stack-md">
          <div className="section-header">
            <span className="eyebrow">Process</span>
            <h2 className="section-title">From gate to introduction</h2>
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
            <h2 className="closing-band__title">Flying soon? Put your trip on the board.</h2>
            <p className="section-subtitle">
              Domestic and international routes, built for calm and considered travel.
            </p>
          </div>
          <div>
            <ButtonLink href={loginUrl} variant="primary" size="lg">
              <span>List your flight</span>
              <Icon name="arrow-right" size={15} />
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
