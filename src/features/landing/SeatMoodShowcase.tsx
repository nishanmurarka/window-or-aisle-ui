import { useState } from "react";
import cabinLoungeImg from "@/assets/cabin-lounge.jpg";
import type { SeatMood } from "./data";

function CabinStrip({ active }: { active: SeatMood }) {
  const leftSeats = ["A", "B", "C"];
  const rightSeats = ["D", "E", "F"];

  function cellClass(letter: string) {
    if (active === "window" && (letter === "A" || letter === "F")) {
      return "seat-cell seat-cell--window";
    }
    if (active === "aisle" && (letter === "C" || letter === "D")) {
      return "seat-cell seat-cell--aisle";
    }
    return "seat-cell";
  }

  return (
    <div className="cabin-strip" aria-hidden="true">
      <div className="cabin-strip__bank">
        {leftSeats.map((letter) => (
          <span key={letter} className={cellClass(letter)}>
            {letter}
          </span>
        ))}
      </div>
      <span className="cabin-strip__gap">Aisle</span>
      <div className="cabin-strip__bank">
        {rightSeats.map((letter) => (
          <span key={letter} className={cellClass(letter)}>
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
    <section id="seating" className="page-section page-section--rule">
      <div className="container">
        <div className="split-band">
          <figure className="split-band__media">
            <img
              src={cabinLoungeImg}
              alt="Modern dark airport lounge at twilight with warm brass cove lighting overlooking runway lights"
              className="split-band__img"
            />
            <div className="split-band__scrim" aria-hidden="true" />
            <figcaption className="split-band__caption">
              “The best hours of a journey often start before the boarding call.”
            </figcaption>
          </figure>

          <div className="split-band__panel">
            <div className="section-header">
              <span className="eyebrow">Seating preference</span>
              <h2 className="section-title">Window or aisle</h2>
            </div>

            <div className="seat-options">
              <button
                type="button"
                className="seat-option"
                aria-pressed={selected === "window"}
                onClick={() => setSelected("window")}
              >
                <div className="seat-option__head">
                  <span className="seat-option__title">Window</span>
                  <span className="seat-option__code">Seats A / F</span>
                </div>
                <p className="seat-option__desc">
                  Headphones on at altitude, dusk light for reading, and one calm
                  coffee at the gate before boarding.
                </p>
              </button>

              <button
                type="button"
                className="seat-option"
                aria-pressed={selected === "aisle"}
                onClick={() => setSelected("aisle")}
              >
                <div className="seat-option__head">
                  <span className="seat-option__title">Aisle</span>
                  <span className="seat-option__code">Seats C / D</span>
                </div>
                <p className="seat-option__desc">
                  Easy movement, spontaneous terminal conversations, and unhurried
                  layover meals with fellow flyers.
                </p>
              </button>
            </div>

            <CabinStrip active={selected} />
          </div>
        </div>
      </div>
    </section>
  );
}
