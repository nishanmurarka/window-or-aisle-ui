import { useState } from "react";
import cabinLoungeImg from "@/assets/cabin-lounge.jpg";
import { Icon } from "@/components";
import type { SeatMood } from "./data";

function CabinRowDiagram({ active }: { active: SeatMood }) {
  const leftSeats = ["A", "B", "C"];
  const rightSeats = ["D", "E", "F"];

  function seatClass(letter: string) {
    if (active === "window" && (letter === "A" || letter === "F")) {
      return "seat-box seat-box--window";
    }
    if (active === "aisle" && (letter === "C" || letter === "D")) {
      return "seat-box seat-box--aisle";
    }
    return "seat-box";
  }

  return (
    <div className="cabin-row" aria-hidden="true">
      <div className="cabin-row__bank">
        {leftSeats.map((letter) => (
          <span key={letter} className={seatClass(letter)}>
            {letter}
          </span>
        ))}
      </div>
      <span className="cabin-row__aisle">Aisle</span>
      <div className="cabin-row__bank">
        {rightSeats.map((letter) => (
          <span key={letter} className={seatClass(letter)}>
            {letter}
          </span>
        ))}
      </div>
    </div>
  );
}

export function SeatMoodShowcase() {
  const [selected, setSelected] = useState<SeatMood>("window");

  return (
    <section id="personas" className="page-section">
      <div className="container stack-lg">
        <div className="section-header">
          <h2 className="section-title">
            Pick your seat <span className="serif-accent">energy</span>
          </h2>
          <p className="section-subtitle">
            Your seat choice already says a lot about how you travel. Use it as a
            low-pressure icebreaker before you even board.
          </p>
        </div>

        <div className="persona-grid">
          <button
            type="button"
            className="persona-card persona-card--window"
            aria-pressed={selected === "window"}
            onClick={() => setSelected("window")}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="persona-card__top">
                <span className="persona-card__icon" aria-hidden="true">
                  <Icon name="cloud" size={22} />
                </span>
                <span className="pill pill--window mono">SEATS A / F</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <h3 className="persona-card__title">Team Window</h3>
                <p className="persona-card__desc">
                  You like headphones on in the air, twilight light for reading, and
                  one unhurried pre-boarding coffee at the gate.
                </p>
              </div>
              <CabinRowDiagram active="window" />
            </div>
            <span className="persona-card__foot">
              Best for: quiet gate chats &amp; shared airport cabs
            </span>
          </button>

          <button
            type="button"
            className="persona-card persona-card--aisle"
            aria-pressed={selected === "aisle"}
            onClick={() => setSelected("aisle")}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="persona-card__top">
                <span className="persona-card__icon" aria-hidden="true">
                  <Icon name="forum" size={22} />
                </span>
                <span className="pill pill--aisle mono">SEATS C / D</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <h3 className="persona-card__title">Team Aisle</h3>
                <p className="persona-card__desc">
                  You stretch your legs, love spontaneous terminal conversations, and
                  never say no to a layover meal with a fellow flyer.
                </p>
              </div>
              <CabinRowDiagram active="aisle" />
            </div>
            <span className="persona-card__foot">
              Best for: layover lunches &amp; co-working meetups
            </span>
          </button>
        </div>

        <figure className="editorial-banner">
          <img
            src={cabinLoungeImg}
            alt="Quiet modern airport lounge illuminated by warm brass lighting at twilight overlooking runway lights"
            className="editorial-banner__img"
            loading="lazy"
          />
          <div className="editorial-banner__overlay" aria-hidden="true" />
          <figcaption className="editorial-banner__content">
            <span className="preview-label">Between gates</span>
            <p className="editorial-banner__quote">
              “The best hours of a journey often start before the boarding call.”
            </p>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
