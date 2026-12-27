import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import type {
  Airport,
  FlightIdentity,
  FlightOption,
  FlightSearchFormValues,
  FlightSearchMode,
  TravellerView,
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
import { TravellerResults } from "./TravellerResults";
import { useAirports } from "./useAirports";
import { useSavedTrips } from "./useSavedTrips";
import {
  buildFlightIdentityKey,
  canUnlockTravellers,
  findTripForFlight,
  isFlightIdentityMatched,
  isFullTravellerSummary,
} from "./verification";
import { VerifyTripDialog } from "./VerifyTripDialog";
import {
  flightToDiscoveryParams,
  formatCanonicalFlightNumber,
  isFlightSearchFormValid,
  parseFlightNumberInput,
  toFlightSearchParams,
} from "./validation";

const INITIAL_FORM: FlightSearchFormValues = {
  mode: "route",
  originAirport: "",
  destinationAirport: "",
  flightNumber: "",
  departureDate: "",
};

function parseDeepLinkIdentity(params: URLSearchParams): FlightIdentity | null {
  const flightNumber = params.get("flightNumber")?.trim().toUpperCase();
  const originAirport = params.get("originAirport")?.trim().toUpperCase();
  const destinationAirport = params.get("destinationAirport")?.trim().toUpperCase();
  const departureDate = params.get("departureDate")?.trim();
  if (
    !flightNumber ||
    !originAirport ||
    !destinationAirport ||
    !departureDate ||
    !/^\d{4}-\d{2}-\d{2}$/.test(departureDate)
  ) {
    return null;
  }
  return { flightNumber, originAirport, destinationAirport, departureDate };
}

function toFlightIdentity(
  flight: FlightOption,
  fallbackDate: string,
): FlightIdentity {
  return {
    flightNumber: formatCanonicalFlightNumber(
      flight.airlineCode,
      flight.flightNumber,
    ),
    originAirport: flight.originAirport.toUpperCase(),
    destinationAirport: flight.destinationAirport.toUpperCase(),
    departureDate: flight.departureDate || fallbackDate,
  };
}

export function TravelPage({
  userId,
  name,
}: {
  userId: string;
  name: string | null;
}) {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const airportsQuery = useAirports();
  const savedTripsQuery = useSavedTrips(userId);
  const airports = airportsQuery.data ?? [];
  const savedTrips = savedTripsQuery.data ?? [];

  const [form, setForm] = useState<FlightSearchFormValues>(INITIAL_FORM);
  const [flightNumberTouched, setFlightNumberTouched] = useState(false);
  const [originQuery, setOriginQuery] = useState("");
  const [originAirport, setOriginAirport] = useState<Airport | null>(null);
  const [destinationQuery, setDestinationQuery] = useState("");
  const [destinationAirport, setDestinationAirport] = useState<Airport | null>(
    null,
  );
  const [selectedFlight, setSelectedFlight] = useState<FlightOption | null>(
    null,
  );
  const [activeFlightIdentity, setActiveFlightIdentity] =
    useState<FlightIdentity | null>(null);
  const [showCodeshares, setShowCodeshares] = useState(false);
  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  const [discoveredTravellers, setDiscoveredTravellers] = useState<
    TravellerView[]
  >([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMoreTravellers, setHasMoreTravellers] = useState(false);
  const [hasSearchedTravellers, setHasSearchedTravellers] = useState(false);

  const travellersSectionRef = useRef<HTMLElement>(null);
  const shouldScrollToTravellersRef = useRef(false);
  const activeTravellerRequestKeyRef = useRef<string>("");
  const deepLinkHandledRef = useRef<string>("");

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
      identity,
      afterUserId,
    }: {
      identity: FlightIdentity;
      afterUserId?: string;
    }) => discoverTravellers({ ...identity, ...(afterUserId ? { afterUserId } : {}) }),
    onSuccess: (data, variables) => {
      const reqKey = buildFlightIdentityKey(variables.identity);
      // Guard against stale responses after switching flights
      if (activeTravellerRequestKeyRef.current !== reqKey) return;

      const batch = Array.isArray(data?.travellers) ? data.travellers : [];
      setHasSearchedTravellers(true);
      setHasMoreTravellers(Boolean(data?.hasNext && data?.nextCursor));
      setNextCursor(data?.nextCursor ?? null);
      setDiscoveredTravellers((prev) => {
        if (!variables.afterUserId) {
          return batch;
        }
        const seen = new Set(
          prev.filter(isFullTravellerSummary).map((item) => item.userId),
        );
        const appended = batch.filter(
          (item) => !isFullTravellerSummary(item) || !seen.has(item.userId),
        );
        return [...prev, ...appended];
      });

      // Treat the server's actual response shape as authoritative for access scope
      const hasFullProfiles = batch.some(isFullTravellerSummary);
      const matchedTrip = findTripForFlight(
        queryClient.getQueryData(queryKeys.myTrips(userId)) ?? [],
        variables.identity,
      );
      const tripMatchedInCache = canUnlockTravellers(matchedTrip);
      const scope =
        hasFullProfiles || tripMatchedInCache ? "matched" : "preview";
      queryClient.setQueryData(
        queryKeys.travellers(userId, variables.identity, scope),
        batch,
      );

      // If verification finished in the background, refresh cached My Trips right away
      if (hasFullProfiles && !tripMatchedInCache) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.myTrips(userId),
        });
      }

      if (!variables.afterUserId) {
        shouldScrollToTravellersRef.current = true;
      }
    },
  });

  const currentTrip = useMemo(
    () => findTripForFlight(savedTrips, activeFlightIdentity),
    [savedTrips, activeFlightIdentity],
  );
  const selectedFlightIdentity = useMemo(
    () =>
      selectedFlight
        ? toFlightIdentity(selectedFlight, form.departureDate)
        : null,
    [selectedFlight, form.departureDate],
  );
  const verifyTargetFlight = activeFlightIdentity ?? selectedFlightIdentity;
  const verifyTargetTrip = useMemo(
    () => findTripForFlight(savedTrips, verifyTargetFlight),
    [savedTrips, verifyTargetFlight],
  );

  const parsedFlightNumber = useMemo(
    () => parseFlightNumberInput(form.flightNumber),
    [form.flightNumber],
  );
  const showFlightNumberError =
    flightNumberTouched &&
    form.flightNumber.trim().length > 0 &&
    !parsedFlightNumber;

  const sameAirport =
    form.mode === "route" &&
    Boolean(form.originAirport) &&
    form.originAirport === form.destinationAirport;
  const formValid = isFlightSearchFormValid(form);

  const allFlights = flightsMutation.data?.flights ?? [];
  const operatingFlights = allFlights.filter((flight) => !flight.isCodeshare);
  const hasCodeshares = allFlights.some((flight) => flight.isCodeshare);
  const visibleFlights = showCodeshares ? allFlights : operatingFlights;
  const header = flightsMutation.data?.header;

  useEffect(() => {
    if (!shouldScrollToTravellersRef.current || !hasSearchedTravellers) return;
    shouldScrollToTravellersRef.current = false;
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    travellersSectionRef.current?.scrollIntoView?.({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [hasSearchedTravellers, travellersMutation.data]);

  // Pre-populate and load travellers when navigated from My Trips "View travellers"
  useEffect(() => {
    const identity = parseDeepLinkIdentity(searchParams);
    if (!identity) return;
    const key = buildFlightIdentityKey(identity);
    if (deepLinkHandledRef.current === key) return;
    deepLinkHandledRef.current = key;

    const parsed = parseFlightNumberInput(identity.flightNumber);
    setForm({
      mode: "flight",
      originAirport: identity.originAirport,
      destinationAirport: identity.destinationAirport,
      flightNumber: parsed
        ? `${parsed.airlineCode} ${parsed.flightNumber}`
        : identity.flightNumber,
      departureDate: identity.departureDate,
    });
    setFlightNumberTouched(false);
    setActiveFlightIdentity(identity);
    activeTravellerRequestKeyRef.current = key;
    setDiscoveredTravellers([]);
    setNextCursor(null);
    setHasMoreTravellers(false);
    setHasSearchedTravellers(false);
    travellersMutation.mutate({ identity });
    // Clear query params after consuming so subsequent searches start clean
    setSearchParams({}, { replace: true });
  }, [searchParams]);

  function clearTravellerResults() {
    activeTravellerRequestKeyRef.current = "";
    setActiveFlightIdentity(null);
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
    if (key === "flightNumber" && value.trim() === "") {
      setFlightNumberTouched(false);
    }
    setForm((prev) => ({
      ...prev,
      [key]:
        key === "departureDate"
          ? value
          : key === "flightNumber"
            ? value.toUpperCase()
            : value.trim().toUpperCase(),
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

  function runTravellerSearch(
    identity: FlightIdentity,
    afterUserId?: string,
  ) {
    if (travellersMutation.isPending) return;
    activeTravellerRequestKeyRef.current = buildFlightIdentityKey(identity);
    setActiveFlightIdentity(identity);
    if (!afterUserId) {
      setDiscoveredTravellers([]);
      setNextCursor(null);
      setHasMoreTravellers(false);
      setHasSearchedTravellers(false);
    }
    travellersMutation.mutate({ identity, afterUserId });
  }

  function handleFindFromSelection() {
    if (!selectedFlight) return;
    const params = flightToDiscoveryParams(selectedFlight, form.departureDate);
    runTravellerSearch({
      flightNumber: params.flightNumber,
      originAirport: params.originAirport,
      destinationAirport: params.destinationAirport,
      departureDate: params.departureDate,
    });
  }

  function handleVerifyResult(response: {
    flightNumber: string;
    originAirport: string;
    destinationAirport: string;
    departureDate: string;
    verificationStatus: string;
  }) {
    if (
      activeFlightIdentity &&
      buildFlightIdentityKey(activeFlightIdentity) ===
        buildFlightIdentityKey(response) &&
      (response.verificationStatus === "DOCUMENT_MATCHED" ||
        response.verificationStatus === "VERIFIED")
    ) {
      // Re-fetch authorised traveller results for the same flight without reload
      activeTravellerRequestKeyRef.current = buildFlightIdentityKey(
        activeFlightIdentity,
      );
      travellersMutation.mutate({ identity: activeFlightIdentity });
    }
  }

  const routePreview =
    form.mode === "route"
      ? `${form.originAirport || "ORG"} → ${form.destinationAirport || "DST"}`
      : parsedFlightNumber
        ? `${parsedFlightNumber.airlineCode} ${parsedFlightNumber.flightNumber}`
        : form.flightNumber.trim() || "XX 0000";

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
                  required
                  value={form.departureDate}
                  onChange={(e) => updateField("departureDate", e.target.value)}
                  disabled={flightsMutation.isPending}
                />
              </div>
            ) : (
              <div className="flight-meta-row">
                <Field
                  label="Flight number"
                  icon="ticket"
                  mono
                  value={form.flightNumber}
                  onChange={(e) => updateField("flightNumber", e.target.value)}
                  onBlur={() => setFlightNumberTouched(true)}
                  placeholder="AI 9533"
                  hint={
                    showFlightNumberError
                      ? undefined
                      : "Airline code and number, e.g. AI 9533 or 6E 930."
                  }
                  error={
                    showFlightNumberError
                      ? "Enter airline code and flight number, e.g. AI 9533."
                      : undefined
                  }
                  maxLength={14}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  required
                  disabled={flightsMutation.isPending}
                />

                <Field
                  label="Departure date"
                  icon="calendar"
                  type="date"
                  required
                  value={form.departureDate}
                  onChange={(e) => updateField("departureDate", e.target.value)}
                  disabled={flightsMutation.isPending}
                />
              </div>
            )}

            {sameAirport && <Problem message="Choose two different airports." />}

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
                        {hasSearchedTravellers &&
                          !travellersMutation.isPending &&
                          discoveredTravellers.length === 0 && (
                            <span className="selected-flight-bar__status">
                              No traveller found on this flight yet.
                            </span>
                          )}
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
                    onClick={handleFindFromSelection}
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

        {/* Step 3: Gated Fellow Travellers Results */}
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
          <TravellerResults
            sectionRef={travellersSectionRef}
            flight={activeFlightIdentity}
            trip={currentTrip}
            travellers={discoveredTravellers}
            hasMore={hasMoreTravellers}
            isLoadingMore={travellersMutation.isPending}
            onLoadMore={() => {
              if (activeFlightIdentity && nextCursor) {
                runTravellerSearch(activeFlightIdentity, nextCursor);
              }
            }}
            onVerifyClick={() => setVerifyDialogOpen(true)}
          />
        )}
      </div>

      <VerifyTripDialog
        open={verifyDialogOpen}
        userId={userId}
        flight={verifyTargetFlight}
        alreadyMatched={isFlightIdentityMatched(
          verifyTargetTrip?.verificationStatus,
        )}
        onClose={() => setVerifyDialogOpen(false)}
        onResult={handleVerifyResult}
      />
    </section>
  );
}
