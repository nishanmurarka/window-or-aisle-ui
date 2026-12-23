import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  Airport,
  FlightOption,
  FlightSearchFormValues,
  FlightSearchMode,
  Traveller,
} from "@/types/travel";
import {
  AirportAutocomplete,
  Button,
  Card,
  EmptyState,
  Field,
  Icon,
  Problem,
  TravellerSkeletonGrid,
} from "@/components";
import { queryKeys } from "@/lib/query-client";
import { formatAirportDisplay } from "./airportSearch";
import { discoverTravellers, searchFlights } from "./api";
import { FlightResultsList } from "./FlightResultsList";
import { TravellerCard } from "./TravellerCard";
import type { SavedSessionTrip } from "./TripsPage";
import { useAirports } from "./useAirports";
import {
  flightToDiscoveryParams,
  flightToTripPayload,
  getTodayIsoDate,
  isFlightSearchFormValid,
  isValidDepartureDate,
  toFlightSearchParams,
} from "./validation";

const INITIAL_FORM: FlightSearchFormValues = {
  mode: "route",
  originAirport: "",
  destinationAirport: "",
  airlineCode: "",
  flightNumber: "",
  departureDate: "",
};

export function TravelPage({
  userId,
  name,
}: {
  userId: string;
  name: string | null;
}) {
  const queryClient = useQueryClient();
  const airportsQuery = useAirports();
  const airports = airportsQuery.data ?? [];

  const [form, setForm] = useState<FlightSearchFormValues>(INITIAL_FORM);
  const [originQuery, setOriginQuery] = useState("");
  const [originAirport, setOriginAirport] = useState<Airport | null>(null);
  const [destinationQuery, setDestinationQuery] = useState("");
  const [destinationAirport, setDestinationAirport] = useState<Airport | null>(
    null,
  );
  const [selectedFlight, setSelectedFlight] = useState<FlightOption | null>(
    null,
  );
  const [showCodeshares, setShowCodeshares] = useState(false);
  const [discoveredTravellers, setDiscoveredTravellers] = useState<Traveller[]>(
    [],
  );
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMoreTravellers, setHasMoreTravellers] = useState(false);
  const [hasSearchedTravellers, setHasSearchedTravellers] = useState(false);
  const today = getTodayIsoDate();

  const flightsMutation = useMutation({
    mutationFn: (values: FlightSearchFormValues) =>
      searchFlights(toFlightSearchParams(values)),
    onSuccess: (result, variables) => {
      const hasOperating = result.flights.some((flight) => !flight.isCodeshare);
      const shouldShowAll = variables.mode === "flight" || !hasOperating;
      setShowCodeshares(shouldShowAll);
      const visible = shouldShowAll
        ? result.flights
        : result.flights.filter((flight) => !flight.isCodeshare);
      setSelectedFlight(visible.length === 1 ? visible[0] : null);
    },
  });

  const travellersMutation = useMutation({
    mutationFn: ({
      flight,
      afterUserId,
    }: {
      flight: FlightOption;
      afterUserId?: string;
    }) =>
      discoverTravellers(
        flightToDiscoveryParams(flight, form.departureDate, afterUserId),
      ),
    onSuccess: (data, variables) => {
      setHasSearchedTravellers(true);
      setHasMoreTravellers(Boolean(data.hasNext && data.nextCursor));
      setNextCursor(data.nextCursor ?? null);
      setDiscoveredTravellers((prev) => {
        if (!variables.afterUserId) {
          return data.travellers;
        }
        const seen = new Set(prev.map((item) => item.userId));
        const appended = data.travellers.filter((item) => !seen.has(item.userId));
        return [...prev, ...appended];
      });

      if (!variables.afterUserId) {
        const payload = flightToTripPayload(variables.flight);
        const entry: SavedSessionTrip = {
          ...payload,
          searchedAt: new Date().toISOString(),
        };
        const existing =
          queryClient.getQueryData<SavedSessionTrip[]>(
            queryKeys.sessionTrips(userId),
          ) ?? [];
        const deduped = existing.filter(
          (item) =>
            !(
              item.originAirport === entry.originAirport &&
              item.destinationAirport === entry.destinationAirport &&
              item.airlineCode === entry.airlineCode &&
              item.departureAt === entry.departureAt
            ),
        );
        queryClient.setQueryData<SavedSessionTrip[]>(
          queryKeys.sessionTrips(userId),
          [entry, ...deduped],
        );
      }
    },
  });

  const sameAirport =
    form.mode === "route" &&
    Boolean(form.originAirport) &&
    form.originAirport === form.destinationAirport;
  const pastDate =
    Boolean(form.departureDate) && !isValidDepartureDate(form.departureDate, today);
  const formValid = isFlightSearchFormValid(form, today);

  const allFlights = flightsMutation.data?.flights ?? [];
  const operatingFlights = allFlights.filter((flight) => !flight.isCodeshare);
  const hasCodeshares = allFlights.some((flight) => flight.isCodeshare);
  const visibleFlights = showCodeshares ? allFlights : operatingFlights;
  const header = flightsMutation.data?.header;

  function clearTravellerResults() {
    setDiscoveredTravellers([]);
    setNextCursor(null);
    setHasMoreTravellers(false);
    setHasSearchedTravellers(false);
    travellersMutation.reset();
  }

  function resetResults() {
    setSelectedFlight(null);
    setShowCodeshares(false);
    flightsMutation.reset();
    clearTravellerResults();
  }

  function switchMode(nextMode: FlightSearchMode) {
    if (form.mode === nextMode) return;
    setForm((prev) => ({ ...prev, mode: nextMode }));
  }

  function updateField(
    key: Exclude<keyof FlightSearchFormValues, "mode">,
    value: string,
  ) {
    setForm((prev) => ({
      ...prev,
      [key]: key === "departureDate" ? value : value.trim().toUpperCase(),
    }));
    resetResults();
  }

  function handleSelectOrigin(airport: Airport) {
    setOriginAirport(airport);
    setOriginQuery(formatAirportDisplay(airport));
    setForm((prev) => ({ ...prev, originAirport: airport.iataCode }));
    resetResults();
  }

  function handleClearOrigin() {
    setOriginAirport(null);
    setForm((prev) => ({ ...prev, originAirport: "" }));
    resetResults();
  }

  function handleSelectDestination(airport: Airport) {
    setDestinationAirport(airport);
    setDestinationQuery(formatAirportDisplay(airport));
    setForm((prev) => ({ ...prev, destinationAirport: airport.iataCode }));
    resetResults();
  }

  function handleClearDestination() {
    setDestinationAirport(null);
    setForm((prev) => ({ ...prev, destinationAirport: "" }));
    resetResults();
  }

  function swapAirports() {
    setOriginAirport(destinationAirport);
    setDestinationAirport(originAirport);
    setOriginQuery(destinationQuery);
    setDestinationQuery(originQuery);
    setForm((prev) => ({
      ...prev,
      originAirport: prev.destinationAirport,
      destinationAirport: prev.originAirport,
    }));
    resetResults();
  }

  function handleFlightSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!formValid || flightsMutation.isPending) return;
    setSelectedFlight(null);
    clearTravellerResults();
    flightsMutation.mutate(form);
  }

  function handleSelectFlight(flight: FlightOption) {
    setSelectedFlight(flight);
    clearTravellerResults();
  }

  function handleToggleCodeshares(nextShowAll: boolean) {
    setShowCodeshares(nextShowAll);
    if (!nextShowAll && selectedFlight?.isCodeshare) {
      setSelectedFlight(null);
      clearTravellerResults();
    }
  }

  function runTravellerSearch(afterUserId?: string) {
    if (!selectedFlight || travellersMutation.isPending) return;
    if (!afterUserId) {
      setDiscoveredTravellers([]);
      setNextCursor(null);
      setHasMoreTravellers(false);
      setHasSearchedTravellers(false);
    }
    travellersMutation.mutate({ flight: selectedFlight, afterUserId });
  }

  const routePreview =
    form.mode === "route"
      ? `${form.originAirport || "ORG"} → ${form.destinationAirport || "DST"}`
      : `${form.airlineCode || "XX"} ${form.flightNumber || "0000"}`;

  return (
    <section className="page-section page-section--tight">
      <div className="container">
        <header className="travel-hero">
          <span className="eyebrow">Explore</span>
          <h1 className="travel-hero__title">
            Welcome aboard{name ? `, ${name}` : ""}
          </h1>
          <p className="section-subtitle" style={{ maxWidth: "56ch" }}>
            Search by route or flight number, select your flight, and find fellow
            travellers heading the same way.
          </p>
        </header>

        <Card paddedLarge>
          <form className="route-console" onSubmit={handleFlightSearch}>
            <div className="console-head">
              <div className="tab-group" role="tablist" aria-label="Search method">
                <button
                  type="button"
                  role="tab"
                  aria-selected={form.mode === "route"}
                  className="tab-btn"
                  onClick={() => switchMode("route")}
                >
                  By route
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={form.mode === "flight"}
                  className="tab-btn"
                  onClick={() => switchMode("flight")}
                >
                  By flight number
                </button>
              </div>
              <p className="console-note">
                Choose one search method and add your departure date.
              </p>
            </div>

            {form.mode === "route" ? (
              <div className="explore-grid-route">
                <AirportAutocomplete
                  label="Origin airport"
                  icon="takeoff"
                  placeholder="City, airport or IATA"
                  inputValue={originQuery}
                  selectedAirport={originAirport}
                  airports={airports}
                  isLoading={airportsQuery.isPending}
                  isError={airportsQuery.isError}
                  onRetry={() => void airportsQuery.refetch()}
                  excludeIataCode={destinationAirport?.iataCode}
                  disabled={flightsMutation.isPending}
                  required
                  onInputChange={setOriginQuery}
                  onSelect={handleSelectOrigin}
                  onClearSelection={handleClearOrigin}
                />

                <button
                  type="button"
                  className="icon-btn swap-btn"
                  aria-label="Swap airports"
                  onClick={swapAirports}
                  disabled={flightsMutation.isPending}
                >
                  <Icon name="swap" size={17} />
                </button>

                <AirportAutocomplete
                  label="Destination airport"
                  icon="landing"
                  placeholder="City, airport or IATA"
                  inputValue={destinationQuery}
                  selectedAirport={destinationAirport}
                  airports={airports}
                  isLoading={airportsQuery.isPending}
                  isError={airportsQuery.isError}
                  onRetry={() => void airportsQuery.refetch()}
                  excludeIataCode={originAirport?.iataCode}
                  disabled={flightsMutation.isPending}
                  required
                  onInputChange={setDestinationQuery}
                  onSelect={handleSelectDestination}
                  onClearSelection={handleClearDestination}
                />

                <Field
                  label="Departure date"
                  icon="calendar"
                  type="date"
                  min={today}
                  required
                  value={form.departureDate}
                  onChange={(e) => updateField("departureDate", e.target.value)}
                  disabled={flightsMutation.isPending}
                />
              </div>
            ) : (
              <div className="flight-meta-row">
                <Field
                  label="Airline code"
                  icon="airline"
                  mono
                  value={form.airlineCode}
                  onChange={(e) => updateField("airlineCode", e.target.value)}
                  placeholder="AI"
                  maxLength={3}
                  required
                  disabled={flightsMutation.isPending}
                />

                <Field
                  label="Flight number"
                  icon="ticket"
                  mono
                  value={form.flightNumber}
                  onChange={(e) => updateField("flightNumber", e.target.value)}
                  placeholder="9533"
                  maxLength={8}
                  required
                  disabled={flightsMutation.isPending}
                />

                <Field
                  label="Departure date"
                  icon="calendar"
                  type="date"
                  min={today}
                  required
                  value={form.departureDate}
                  onChange={(e) => updateField("departureDate", e.target.value)}
                  disabled={flightsMutation.isPending}
                />
              </div>
            )}

            {sameAirport && <Problem message="Choose two different airports." />}
            {pastDate && (
              <Problem message="Choose today or a future departure date." />
            )}

            <div className="route-console__footer">
              <div className="route-indicator" aria-hidden="true">
                <Icon name="plane" size={15} />
                <span>{routePreview}</span>
                {form.departureDate && (
                  <span style={{ color: "var(--ink-muted)" }}>
                    · {form.departureDate}
                  </span>
                )}
              </div>

              <Button
                type="submit"
                variant={allFlights.length > 0 ? "secondary" : "primary"}
                size="lg"
                disabled={!formValid}
                loading={flightsMutation.isPending}
              >
                {!flightsMutation.isPending && <Icon name="takeoff" size={16} />}
                <span>
                  {flightsMutation.isPending ? "Searching…" : "Search flights"}
                </span>
              </Button>
            </div>
          </form>
        </Card>

        {/* Step 2: Flight Search Error / Loading / Selection List */}
        {flightsMutation.error && (
          <div style={{ marginTop: "var(--space-6)" }}>
            <Problem error={flightsMutation.error} />
          </div>
        )}

        {flightsMutation.isPending && (
          <section className="results-section" aria-live="polite">
            <h2 style={{ fontSize: "var(--text-xl)" }}>Searching flights…</h2>
            <div className="flight-ledger" aria-hidden="true">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="flight-option" style={{ cursor: "default" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div className="skeleton" style={{ width: 120, height: 18 }} />
                    <div className="skeleton" style={{ width: 160, height: 12 }} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div className="skeleton" style={{ width: 84, height: 16 }} />
                    <div className="skeleton" style={{ width: 180, height: 12 }} />
                  </div>
                  <div className="skeleton" style={{ width: 68, height: 24 }} />
                </div>
              ))}
            </div>
          </section>
        )}

        {flightsMutation.data && !flightsMutation.isPending && (
          <section className="results-section" aria-live="polite">
            <div className="results-header results-header--flights">
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <h2 style={{ fontSize: "var(--text-2xl)" }}>Select your flight</h2>
                {header && (
                  <p className="flight-header-meta mono">
                    {header.originCity
                      ? `${header.originCity} (${header.originAirport})`
                      : header.originAirport}{" "}
                    →{" "}
                    {header.destinationCity
                      ? `${header.destinationCity} (${header.destinationAirport})`
                      : header.destinationAirport}
                    {header.date ? ` · ${header.date}` : ""}
                  </p>
                )}
              </div>

              {hasCodeshares && operatingFlights.length > 0 ? (
                <div
                  className="tab-group"
                  role="group"
                  aria-label="Filter codeshare flights"
                >
                  <button
                    type="button"
                    className="tab-btn"
                    aria-pressed={!showCodeshares}
                    onClick={() => handleToggleCodeshares(false)}
                  >
                    Operating ({operatingFlights.length})
                  </button>
                  <button
                    type="button"
                    className="tab-btn"
                    aria-pressed={showCodeshares}
                    onClick={() => handleToggleCodeshares(true)}
                  >
                    All incl. codeshares ({allFlights.length})
                  </button>
                </div>
              ) : (
                <span className="pill pill--window mono">
                  {allFlights.length}{" "}
                  {allFlights.length === 1 ? "flight" : "flights"}
                </span>
              )}
            </div>

            {visibleFlights.length === 0 ? (
              <EmptyState
                title="No flights found."
                description="Check the airport codes, flight number, or departure date and try searching again."
              />
            ) : (
              <>
                <FlightResultsList
                  flights={visibleFlights}
                  selectedId={selectedFlight?.id ?? null}
                  onSelect={handleSelectFlight}
                />

                <div className="selected-flight-bar">
                  <div className="selected-flight-bar__info">
                    {selectedFlight ? (
                      <>
                        <span className="eyebrow">Selected flight</span>
                        <span className="mono" style={{ fontSize: "0.9rem" }}>
                          {selectedFlight.displayAirlineCode}
                          {selectedFlight.flightNumber
                            ? ` ${selectedFlight.flightNumber}`
                            : ""}{" "}
                          · {selectedFlight.originAirport} →{" "}
                          {selectedFlight.destinationAirport} ·{" "}
                          {selectedFlight.departureTimeLabel}
                        </span>
                      </>
                    ) : (
                      <span
                        style={{
                          fontSize: "var(--text-sm)",
                          color: "var(--ink-secondary)",
                        }}
                      >
                        Select one flight above to discover fellow travellers.
                      </span>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    disabled={!selectedFlight}
                    loading={travellersMutation.isPending}
                    onClick={() => runTravellerSearch()}
                  >
                    {!travellersMutation.isPending && (
                      <Icon name="users" size={16} />
                    )}
                    <span>
                      {travellersMutation.isPending
                        ? "Searching…"
                        : "Find Fellow Travelers"}
                    </span>
                  </Button>
                </div>
              </>
            )}
          </section>
        )}

        {/* Step 3: Matched Fellow Travellers */}
        {travellersMutation.error && (
          <div style={{ marginTop: "var(--space-6)" }}>
            <Problem error={travellersMutation.error} />
          </div>
        )}

        {travellersMutation.isPending && discoveredTravellers.length === 0 && (
          <section className="results-section" aria-live="polite">
            <h2 style={{ fontSize: "var(--text-2xl)" }}>
              Searching fellow travellers…
            </h2>
            <TravellerSkeletonGrid />
          </section>
        )}

        {hasSearchedTravellers && (
          <section className="results-section" aria-live="polite">
            <div className="results-header">
              <h2 style={{ fontSize: "var(--text-2xl)" }}>Fellow travellers</h2>
              <span className="pill pill--window mono">
                {discoveredTravellers.length} shown
              </span>
            </div>

            {discoveredTravellers.length === 0 ? (
              <EmptyState
                title="No matching travellers yet."
                description="No visible travellers are listed on this flight right now. Check back closer to departure."
              />
            ) : (
              <div className="grid-3">
                {discoveredTravellers.map((traveller, index) => (
                  <TravellerCard
                    key={traveller.userId}
                    traveller={traveller}
                    index={index}
                  />
                ))}
              </div>
            )}

            {hasMoreTravellers && nextCursor && (
              <div className="pagination" style={{ justifyContent: "center" }}>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={travellersMutation.isPending}
                  onClick={() => runTravellerSearch(nextCursor)}
                >
                  {travellersMutation.isPending ? "Loading…" : "Load more"}
                </Button>
              </div>
            )}
          </section>
        )}
      </div>
    </section>
  );
}
