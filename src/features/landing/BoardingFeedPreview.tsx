import { useState } from "react";
import { Button, Icon } from "@/components";
import { DEPARTURE_ENTRIES, type SeatMood } from "./data";

type FilterValue = "all" | SeatMood;

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All seats" },
  { value: "window", label: "Window" },
  { value: "aisle", label: "Aisle" },
];

export function BoardingFeedPreview() {
  const [filter, setFilter] = useState<FilterValue>("all");
  const [wavedIds, setWavedIds] = useState<Record<string, boolean>>({});

  const visibleEntries = DEPARTURE_ENTRIES.filter(
    (entry) => filter === "all" || entry.seatMood === filter,
  );

  function toggleWave(id: string) {
    setWavedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <section id="departures" className="page-section">
      <div className="container stack-md">
        <div className="section-header section-header--split">
          <div className="section-header">
            <span className="eyebrow">Departures</span>
            <h2 className="section-title">Upcoming routes on the board</h2>
          </div>

          <div
            className="tab-group"
            role="group"
            aria-label="Filter travellers by seat preference"
          >
            {FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                className="tab-btn"
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="ledger">
          <div className="ledger-head" aria-hidden="true">
            <span>Route</span>
            <span>Flight</span>
            <span>Traveller</span>
            <span style={{ textAlign: "right" }}>Connect</span>
          </div>

          {visibleEntries.map((entry) => {
            const sent = Boolean(wavedIds[entry.id]);
            return (
              <article key={entry.id} className="ledger-row">
                <div className="ledger-meta">
                  <div>
                    <div className="ledger-cell__primary">{entry.route}</div>
                    <div className="ledger-cell__secondary">{entry.departure}</div>
                  </div>

                  <div>
                    <div className="ledger-cell__primary">
                      {entry.flight} · {entry.seat}
                    </div>
                    <div className="ledger-cell__secondary">
                      {entry.seatMood === "window" ? "Window" : "Aisle"}
                    </div>
                  </div>
                </div>

                <div className="ledger-traveller">
                  <span
                    className={`avatar avatar--${entry.tone}`}
                    aria-hidden="true"
                  >
                    {entry.initials}
                  </span>
                  <div className="ledger-traveller__copy">
                    <h3 className="ledger-traveller__name">{entry.name}</h3>
                    <p className="ledger-traveller__note">{entry.note}</p>
                  </div>
                </div>

                <div className="ledger-action">
                  <Button
                    variant={sent ? "wave-sent" : "secondary"}
                    size="sm"
                    onClick={() => toggleWave(entry.id)}
                  >
                    {sent && <Icon name="check" size={14} />}
                    <span>{sent ? "Wave sent" : "Say hi"}</span>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>

        <p className="ledger-foot">
          Example entries shown prior to sign-in. Add your own itinerary to view live
          matches on your route.
        </p>
      </div>
    </section>
  );
}
