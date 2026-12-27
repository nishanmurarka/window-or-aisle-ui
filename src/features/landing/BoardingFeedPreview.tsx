import { useState } from "react";
import { Button, Icon } from "@/components";
import { DEPARTURE_ENTRIES } from "./data";

export function BoardingFeedPreview() {
  const [wavedIds, setWavedIds] = useState<Record<string, boolean>>({});

  function toggleWave(id: string) {
    setWavedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <section id="departures" className="page-section">
      <div className="container stack-md">
        <div className="section-header">
          <span className="eyebrow">Example entries</span>
          <h2 className="section-title">Sample flight board</h2>
          <p className="ledger-demo-note">
            Example entries only—these are not live flights, people, or counts.
          </p>
        </div>

        <div className="ledger">
          <div className="ledger-head" aria-hidden="true">
            <span>Route</span>
            <span>Flight</span>
            <span>Example profile</span>
            <span style={{ textAlign: "right" }}>Preview</span>
          </div>

          {DEPARTURE_ENTRIES.map((entry) => {
            const sent = Boolean(wavedIds[entry.id]);
            return (
              <article key={entry.id} className="ledger-row">
                <div className="ledger-meta">
                  <div>
                    <div className="ledger-cell__primary">{entry.route}</div>
                    <div className="ledger-cell__secondary">{entry.departure}</div>
                  </div>

                  <div>
                    <div className="ledger-cell__primary">{entry.flight}</div>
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
                    aria-pressed={sent}
                    onClick={() => toggleWave(entry.id)}
                  >
                    {sent && <Icon name="check" size={14} />}
                    <span>
                      {sent ? "Demo only—no message sent" : "Try a demo wave"}
                    </span>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>

        <p className="ledger-foot">
          Connections and messaging aren&apos;t available yet. Sign in and verify
          your ticket to see eligible visible people on your flight.
        </p>
      </div>
    </section>
  );
}
