import type { FlightOption } from "@/types/travel";
import { AirlineLogo, Icon } from "@/components";

interface FlightResultsListProps {
  flights: FlightOption[];
  selectedId: string | null;
  onSelect: (flight: FlightOption) => void;
}

export function FlightResultsList({
  flights,
  selectedId,
  onSelect,
}: FlightResultsListProps) {
  return (
    <div
      className="flight-ledger"
      role="radiogroup"
      aria-label="Select your flight"
    >
      {flights.map((flight) => {
        const selected = flight.id === selectedId;
        const flightLabel = flight.flightNumber
          ? `${flight.displayAirlineCode} ${flight.flightNumber}`
          : flight.displayAirlineCode;

        return (
          <button
            key={flight.id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={
              selected
                ? "flight-option flight-option--selected"
                : "flight-option"
            }
            onClick={() => onSelect(flight)}
          >
            <div className="flight-option__times">
              <div className="flight-option__clock">
                <span>{flight.departureTimeLabel}</span>
                {flight.arrivalTimeLabel && (
                  <>
                    <span className="flight-option__sep" aria-hidden="true">
                      →
                    </span>
                    <span>
                      {flight.arrivalTimeLabel}
                      {flight.arrivesNextDay && (
                        <sup className="next-day" title="Arrives next day">
                          +1
                        </sup>
                      )}
                    </span>
                  </>
                )}
              </div>
              <div className="flight-option__sub mono">
                {flight.originAirport && flight.destinationAirport
                  ? `${flight.originAirport}${
                      flight.originTerminal ? ` (${flight.originTerminal})` : ""
                    } → ${flight.destinationAirport}${
                      flight.destinationTerminal
                        ? ` (${flight.destinationTerminal})`
                        : ""
                    }`
                  : ""}
                {flight.durationLabel ? ` · ${flight.durationLabel}` : ""}
              </div>
            </div>

            <div className="flight-option__meta">
              <div className="flight-option__code-row">
                <AirlineLogo
                  flightNumberOrCode={flight.airlineCode || flight.displayAirlineCode}
                  size={24}
                />
                <span className="flight-option__code mono">{flightLabel}</span>
                {flight.isCodeshare && (
                  <span className="pill">Codeshare</span>
                )}
                {flight.statusLabel && (
                  <span className="pill pill--aisle">{flight.statusLabel}</span>
                )}
              </div>
              <div className="flight-option__sub">
                {[flight.airlineName, flight.operatedBy, flight.aircraftName]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
              {!flight.isCodeshare && flight.codeshareLabels.length > 0 && (
                <div className="flight-option__codeshares">
                  Also: {flight.codeshareLabels.join(", ")}
                </div>
              )}
            </div>

            <div className="flight-option__select">
              <span className={selected ? "pill pill--window" : "pill"}>
                {selected && <Icon name="check" size={12} />}
                <span>{selected ? "Selected" : "Select"}</span>
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
