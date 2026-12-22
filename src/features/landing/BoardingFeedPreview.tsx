import { useState } from "react";
import { BoardingPass, Button, Icon } from "@/components";
import { SAMPLE_PASSES, type SeatMood } from "./data";

type FilterValue = "all" | SeatMood;

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All seats" },
  { value: "window", label: "Window" },
  { value: "aisle", label: "Aisle" },
];

export function BoardingFeedPreview() {
  const [filter, setFilter] = useState<FilterValue>("all");
  const [wavedIds, setWavedIds] = useState<Record<string, boolean>>({});

  const visiblePasses = SAMPLE_PASSES.filter(
    (pass) => filter === "all" || pass.seatMood === filter,
  );

  function toggleWave(id: string) {
    setWavedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <section id="routes" className="page-section page-section--band">
      <div className="container stack-lg">
        <div className="section-header section-header--split">
          <div className="section-header">
            <span className="eyebrow">
              <span className="eyebrow__dot" aria-hidden="true" />
              Boarding feed preview
            </span>
            <h2 className="section-title">
              How a match <span className="serif-accent">feels</span>
            </h2>
            <p className="section-subtitle">
              Filter sample boarding passes by seat vibe and preview saying hi before
              you reach the gate.
            </p>
          </div>

          <div
            className="chip-group"
            role="group"
            aria-label="Filter sample travellers by seat preference"
          >
            {FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                className="chip"
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-3">
          {visiblePasses.map((pass) => {
            const sent = Boolean(wavedIds[pass.id]);
            return (
              <BoardingPass
                key={pass.id}
                body={
                  <>
                    <header className="pass-head">
                      <div className="pass-identity">
                        <span
                          className={`avatar avatar--${pass.tone}`}
                          aria-hidden="true"
                        >
                          {pass.initials}
                        </span>
                        <div className="pass-meta">
                          <h3 className="pass-name">{pass.name}</h3>
                          <p className="pass-route mono">
                            {pass.route} · {pass.dateTime}
                          </p>
                        </div>
                      </div>
                      <span className={`pill pill--${pass.seatMood}`}>
                        {pass.seatMood === "window" ? "Window" : "Aisle"}
                      </span>
                    </header>
                    <p className="pass-note">{pass.note}</p>
                  </>
                }
                stub={
                  <>
                    <span className="pass-flight mono">
                      {pass.flight} · {pass.seat}
                    </span>
                    <Button
                      variant={sent ? "wave-sent" : "secondary"}
                      size="sm"
                      onClick={() => toggleWave(pass.id)}
                    >
                      <Icon name={sent ? "check" : "wave"} size={15} />
                      <span>{sent ? "Wave sent" : "Say hi"}</span>
                    </Button>
                  </>
                }
              />
            );
          })}
        </div>

        <p className="feed-disclaimer">
          <Icon name="info" size={14} />
          <span>
            Illustrative boarding passes shown for preview. Sign in with Google to add
            your real flight and search matching travellers.
          </span>
        </p>
      </div>
    </section>
  );
}
