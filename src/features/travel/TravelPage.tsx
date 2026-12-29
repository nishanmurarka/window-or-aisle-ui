import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import type {
  Airport,
  FlightIdentity,
  FlightOption,
  FlightSearchFormValues,
  FlightSearchMode,
  TravellerView,
  ViewerAccess,
} from "@/types/travel";
import {
  AirlineLogo,
  AirportAutocomplete,
  Button,
  Card,
  EmptyState,
  Field,
  Icon,
  Problem,
  TravellerSkeletonGrid,
} from "@/components";
import { ApiError } from "@/lib/api-error";
import { queryKeys } from "@/lib/query-client";
import { formatAirportDisplay } from "./airportSearch";
import { discoverTravellers, searchFlights } from "./api";
import { FlightResultsList } from "./FlightResultsList";
import { formatShortFlightDate } from "./journey";
import { TravellerResults } from "./TravellerResults";
import { useAirports } from "./useAirports";
import { useSavedTrips } from "./useSavedTrips";
import {
  buildFlightIdentityKey,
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

interface DepartureDateOption {
  value: string;
  label: string;
  shortLabel: string;
  fullLabel: string;
}

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDepartureDateOptions(base = new Date()): DepartureDateOption[] {
  const shortFormatter = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  });
  const fullFormatter = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return [0, 1, 2].map((offset) => {
    const date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
    const shortLabel = shortFormatter.format(date);
    return {
      value: toLocalIsoDate(date),
      label: offset === 0 ? "Today" : shortLabel,
      shortLabel,
      fullLabel:
        offset === 0
          ? `Today, ${fullFormatter.format(date)}`
          : fullFormatter.format(date),
    };
  });
}

const MAX_TIMER_DELAY_MS = 24 * 60 * 60 * 1000;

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

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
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

  const dateGroupLabelId = useId();
  const dateOptions = useMemo(() => getDepartureDateOptions(), []);
  const [form, setForm] = useState<FlightSearchFormValues>(() => ({
    mode: "route",
    originAirport: "",
    destinationAirport: "",
    flightNumber: "",
    departureDate: dateOptions[0].value,
  }));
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
  const [resultsCollapsed, setResultsCollapsed] = useState(false);
  const [searchFormCollapsed, setSearchFormCollapsed] = useState(false);
  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);

  const [discoveredTravellers, setDiscoveredTravellers] = useState<
    TravellerView[]
  >([]);
  const [viewerAccess, setViewerAccess] = useState<ViewerAccess | undefined>(
    undefined,
  );
  const [discoveryClosesAt, setDiscoveryClosesAt] = useState<string | null>(
    null,
  );
  const [totalVisibleTravellers, setTotalVisibleTravellers] = useState<
    number | undefined
  >(undefined);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMoreTravellers, setHasMoreTravellers] = useState(false);
  const [hasSearchedTravellers, setHasSearchedTravellers] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<Error | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<Error | null>(null);
  const [listRefreshedNotice, setListRefreshedNotice] = useState(false);

  const searchFormRef = useRef<HTMLFormElement>(null);
  const flightResultsRef = useRef<HTMLDivElement>(null);
  const travellersSectionRef = useRef<HTMLElement>(null);
  const travellersHeadingRef = useRef<HTMLHeadingElement>(null);
  const shouldScrollToTravellersRef = useRef(false);
  const shouldFocusFlightListRef = useRef(false);
  const shouldFocusSearchInputRef = useRef(false);
  const activeTravellerRequestKeyRef = useRef<string>("");
  const requestGenerationRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const staleRecoveryUsedRef = useRef(false);
  const deepLinkHandledRef = useRef<string>("");

  const abortActiveDiscovery = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      deepLinkHandledRef.current = "";
      abortActiveDiscovery();
    };
  }, [abortActiveDiscovery]);

  const executeDiscovery = useCallback(
    async (
      identity: FlightIdentity,
      options: { afterUserId?: string; isStaleRecovery?: boolean } = {},
    ) => {
      const { afterUserId, isStaleRecovery = false } = options;
      const reqKey = buildFlightIdentityKey(identity);
      const isPagination = Boolean(afterUserId);

      // Cancel any obsolete in-flight discovery request before starting a new one.
      abortActiveDiscovery();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const generation = (requestGenerationRef.current += 1);
      activeTravellerRequestKeyRef.current = reqKey;
      setActiveFlightIdentity(identity);

      if (!isPagination) {
        if (!isStaleRecovery) {
          staleRecoveryUsedRef.current = false;
          setListRefreshedNotice(false);
        }
        setDiscoveredTravellers([]);
        setNextCursor(null);
        setHasMoreTravellers(false);
        setLoadMoreError(null);
        setDiscoveryError(null);
        setIsLoadingInitial(true);
        setIsLoadingMore(false);
      } else {
        setLoadMoreError(null);
        setIsLoadingMore(true);
      }

      try {
        const data = await discoverTravellers(
          {
            ...identity,
            ...(afterUserId ? { afterUserId } : {}),
          },
          controller.signal,
        );

        // Guard against stale responses after switching flights, user change, or newer requests.
        if (
          requestGenerationRef.current !== generation ||
          activeTravellerRequestKeyRef.current !== reqKey
        ) {
          return;
        }

        const access: ViewerAccess =
          data?.viewerAccess === "FULL" ||
          data?.viewerAccess === "CLOSED" ||
          data?.viewerAccess === "PREVIEW"
            ? data.viewerAccess
            : "PREVIEW";

        // Enforce server access strictly: only FULL keeps individual profiles or pagination cursor.
        const rawBatch =
          access === "FULL" && Array.isArray(data?.travellers)
            ? data.travellers.filter(isFullTravellerSummary)
            : [];

        setViewerAccess(access);
        setDiscoveryClosesAt(data?.discoveryClosesAt ?? null);
        // Never infer 0 or rawBatch.length when the server omits/suppresses count on PREVIEW.
        setTotalVisibleTravellers(
          typeof data?.totalVisibleTravellers === "number"
            ? data.totalVisibleTravellers
            : access === "CLOSED"
              ? 0
              : undefined,
        );
        setHasSearchedTravellers(true);
        setHasMoreTravellers(
          access === "FULL" && Boolean(data?.hasNext && data?.nextCursor),
        );
        setNextCursor(access === "FULL" ? (data?.nextCursor ?? null) : null);

        if (!isPagination) {
          setDiscoveredTravellers(rawBatch);
          shouldScrollToTravellersRef.current = true;
        } else {
          // Preserve exact server order and defensively deduplicate repeated IDs on append.
          setDiscoveredTravellers((prev) => {
            const seen = new Set(
              prev.filter(isFullTravellerSummary).map((item) => item.userId),
            );
            const appended = rawBatch.filter((item) => {
              if (seen.has(item.userId)) return false;
              seen.add(item.userId);
              return true;
            });
            return [...prev, ...appended];
          });
        }

        const scope =
          access === "FULL"
            ? "matched"
            : access === "CLOSED"
              ? "closed"
              : "preview";
        queryClient.setQueryData(
          queryKeys.travellers(userId, identity, scope),
          rawBatch,
        );

        // If verification occurred in the background, refresh cached My Trips right away.
        const cachedTrips =
          queryClient.getQueryData<
            Array<{
              itineraryStatus: string;
              verificationStatus: string;
              originAirport: string;
              destinationAirport: string;
              flightNumber: string;
              departureDate: string;
            }>
          >(queryKeys.myTrips(userId)) ?? [];
        const matchedLocal = cachedTrips.some(
          (item) =>
            buildFlightIdentityKey(item) === reqKey &&
            item.itineraryStatus === "ACTIVE" &&
            isFlightIdentityMatched(item.verificationStatus as never),
        );
        if (access === "FULL" && !matchedLocal) {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.myTrips(userId),
          });
        }
      } catch (error) {
        if (isAbortError(error) || requestGenerationRef.current !== generation) {
          return;
        }

        if (
          error instanceof ApiError &&
          error.status === 409 &&
          error.code === "DISCOVERY_CURSOR_STALE"
        ) {
          // Discard old pages and restart from page one at most once.
          setDiscoveredTravellers([]);
          setNextCursor(null);
          setHasMoreTravellers(false);
          setLoadMoreError(null);

          if (!staleRecoveryUsedRef.current) {
            staleRecoveryUsedRef.current = true;
            setListRefreshedNotice(true);
            setIsLoadingMore(false);
            void executeDiscovery(identity, { isStaleRecovery: true });
            return;
          }
          setDiscoveryError(
            new Error(
              "Traveller availability kept changing. Please retry to refresh.",
            ),
          );
          setIsLoadingInitial(false);
          setIsLoadingMore(false);
          return;
        }

        if (isPagination) {
          setLoadMoreError(
            error instanceof Error
              ? error
              : new Error("Could not load more travellers."),
          );
        } else {
          // Never retain sensitive stale data after loss of access or failed initial request.
          setDiscoveredTravellers([]);
          setViewerAccess(undefined);
          setNextCursor(null);
          setHasMoreTravellers(false);
          setTotalVisibleTravellers(undefined);
          setDiscoveryError(
            error instanceof Error
              ? error
              : new Error("Could not load who's on your flight."),
          );
        }
      } finally {
        if (requestGenerationRef.current === generation) {
          setIsLoadingInitial(false);
          setIsLoadingMore(false);
        }
      }
    },
    [abortActiveDiscovery, queryClient, userId],
  );

  // Schedule a local cutoff timer solely for timely UI refresh (clears private cards at cutoff and refetches).
  useEffect(() => {
    if (
      !activeFlightIdentity ||
      !discoveryClosesAt ||
      viewerAccess === "CLOSED"
    ) {
      return;
    }
    const cutoffMs = Date.parse(discoveryClosesAt);
    if (!Number.isFinite(cutoffMs)) return;
    const delay = cutoffMs - Date.now();
    if (delay <= 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      setDiscoveredTravellers([]);
      setNextCursor(null);
      setHasMoreTravellers(false);
      setViewerAccess("CLOSED");
      setTotalVisibleTravellers(0);
      void executeDiscovery(activeFlightIdentity);
    }, Math.min(delay + 50, MAX_TIMER_DELAY_MS));

    return () => window.clearTimeout(timer);
  }, [activeFlightIdentity, discoveryClosesAt, executeDiscovery, viewerAccess]);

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
      setSearchFormCollapsed(result.flights.length > 0);
    },
    onError: () => {
      setSearchFormCollapsed(false);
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

  // If the user's own trip closes or loses visibility/verification via cache update, refresh active discovery.
  useEffect(() => {
    if (!activeFlightIdentity || !currentTrip || !hasSearchedTravellers) return;
    if (currentTrip.discoveryOpen === false && viewerAccess !== "CLOSED") {
      setDiscoveredTravellers([]);
      setNextCursor(null);
      setHasMoreTravellers(false);
      setViewerAccess("CLOSED");
      setTotalVisibleTravellers(0);
    }
  }, [activeFlightIdentity, currentTrip, hasSearchedTravellers, viewerAccess]);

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

  const focusTravellersHeading = useCallback(() => {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!searchFormCollapsed) {
      travellersSectionRef.current?.scrollIntoView?.({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    } else if (typeof window.scrollTo === "function") {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }
    travellersHeadingRef.current?.focus({ preventScroll: true });
  }, [searchFormCollapsed]);

  useEffect(() => {
    if (
      !shouldScrollToTravellersRef.current ||
      !hasSearchedTravellers ||
      isLoadingInitial ||
      verifyDialogOpen
    ) {
      return;
    }
    shouldScrollToTravellersRef.current = false;
    focusTravellersHeading();
  }, [focusTravellersHeading, hasSearchedTravellers, isLoadingInitial, verifyDialogOpen]);

  useEffect(() => {
    if (resultsCollapsed || !shouldFocusFlightListRef.current) return;
    shouldFocusFlightListRef.current = false;
    const container = flightResultsRef.current;
    const selectedRadio = container?.querySelector<HTMLButtonElement>(
      'button[role="radio"][aria-checked="true"], button[role="radio"]',
    );
    selectedRadio?.focus();
  }, [resultsCollapsed]);

  const focusFirstSearchInput = useCallback(() => {
    const firstInput = searchFormRef.current?.querySelector<HTMLInputElement>(
      "input:not([disabled])",
    );
    firstInput?.focus();
    searchFormRef.current?.scrollIntoView?.({
      behavior:
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      block: "nearest",
    });
  }, []);

  useEffect(() => {
    if (searchFormCollapsed || !shouldFocusSearchInputRef.current) return;
    shouldFocusSearchInputRef.current = false;
    focusFirstSearchInput();
  }, [focusFirstSearchInput, searchFormCollapsed]);

  // Deep link from Home or My Trips loads discovery directly without repeating a flight search.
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
    setResultsCollapsed(true);
    setSearchFormCollapsed(true);
    void executeDiscovery(identity);
    // Keep URL search params intact so reload/back preserves the direct link!
  }, [executeDiscovery, searchParams]);

  function clearTravellerResults() {
    abortActiveDiscovery();
    requestGenerationRef.current += 1;
    activeTravellerRequestKeyRef.current = "";
    staleRecoveryUsedRef.current = false;
    setActiveFlightIdentity(null);
    setDiscoveredTravellers([]);
    setViewerAccess(undefined);
    setDiscoveryClosesAt(null);
    setTotalVisibleTravellers(undefined);
    setNextCursor(null);
    setHasMoreTravellers(false);
    setHasSearchedTravellers(false);
    setIsLoadingInitial(false);
    setIsLoadingMore(false);
    setDiscoveryError(null);
    setLoadMoreError(null);
    setListRefreshedNotice(false);
  }

  function resetResults() {
    setSelectedFlight(null);
    setShowCodeshares(false);
    setResultsCollapsed(false);
    setSearchFormCollapsed(false);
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
    setResultsCollapsed(false);
    clearTravellerResults();
    deepLinkHandledRef.current = "";
    if (searchParams.size > 0) {
      setSearchParams({}, { replace: true });
    }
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

  function handleChangeFlight() {
    clearTravellerResults();
    deepLinkHandledRef.current = "";
    if (searchParams.size > 0) {
      setSearchParams({}, { replace: true });
    }
    shouldFocusFlightListRef.current = true;
    setResultsCollapsed(false);
  }

  function handleEditSearch() {
    if (!searchFormCollapsed) {
      focusFirstSearchInput();
      return;
    }
    shouldFocusSearchInputRef.current = true;
    setSearchFormCollapsed(false);
  }

  function handleExploreReset() {
    if (flightsMutation.data) {
      handleChangeFlight();
      return;
    }
    clearTravellerResults();
    deepLinkHandledRef.current = "";
    if (searchParams.size > 0) {
      setSearchParams({}, { replace: true });
    }
    handleEditSearch();
  }

  function handleFindFromSelection() {
    if (!selectedFlight) return;
    const params = flightToDiscoveryParams(selectedFlight, form.departureDate);
    const identity: FlightIdentity = {
      flightNumber: params.flightNumber,
      originAirport: params.originAirport,
      destinationAirport: params.destinationAirport,
      departureDate: params.departureDate,
    };
    const key = buildFlightIdentityKey(identity);
    deepLinkHandledRef.current = key;
    setResultsCollapsed(true);
    setSearchFormCollapsed(true);
    setSearchParams(
      {
        flightNumber: identity.flightNumber,
        departureDate: identity.departureDate,
        originAirport: identity.originAirport,
        destinationAirport: identity.destinationAirport,
      },
      { replace: true },
    );
    void executeDiscovery(identity);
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
      void executeDiscovery(activeFlightIdentity);
    }
  }

  const routePreview =
    form.mode === "route"
      ? `${form.originAirport || "ORG"} → ${form.destinationAirport || "DST"}`
      : parsedFlightNumber
        ? `${parsedFlightNumber.airlineCode} ${parsedFlightNumber.flightNumber}`
        : form.flightNumber.trim() || "XX 0000";

  const departureDateSelector = (
    <div className="field departure-date-field">
      <span id={dateGroupLabelId} className="field__label">
        Departure date
      </span>
      <div
        className="date-choice-group"
        role="group"
        aria-labelledby={dateGroupLabelId}
      >
        {dateOptions.map((option) => {
          const selected = form.departureDate === option.value;
          return (
            <button
              key={option.value}
              type="button"
              className={
                selected
                  ? "date-choice-btn date-choice-btn--selected"
                  : "date-choice-btn"
              }
              aria-pressed={selected}
              title={option.fullLabel}
              disabled={flightsMutation.isPending}
              onClick={() => updateField("departureDate", option.value)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  const summaryDate = activeFlightIdentity
    ? formatShortFlightDate(activeFlightIdentity.departureDate)
    : formatShortFlightDate(form.departureDate);
  const summaryLogoCode = activeFlightIdentity
    ? activeFlightIdentity.flightNumber
    : form.mode === "flight" && parsedFlightNumber
      ? parsedFlightNumber.airlineCode
      : null;

  return (
    <section className="page-section page-section--tight">
      <div className="container">
        {!searchFormCollapsed && (
          <header className="travel-hero">
            <h1 className="travel-hero__title">
              Welcome aboard{name ? `, ${name}` : ""}
            </h1>
          </header>
        )}

        {searchFormCollapsed ? (
          <>
            <h1 className="sr-only">Explore flights</h1>
            <div className="search-summary-bar" role="region" aria-label="Active flight search">
            <div className="search-summary-bar__info">
              <div className="search-summary-bar__main">
                {summaryLogoCode && (
                  <AirlineLogo flightNumberOrCode={summaryLogoCode} size={20} />
                )}
                <span className="mono search-summary-bar__text">
                  {activeFlightIdentity ? (
                    <>
                      {activeFlightIdentity.flightNumber} ·{" "}
                      <span className="search-summary-bar__nowrap">
                        {activeFlightIdentity.originAirport} →{" "}
                        {activeFlightIdentity.destinationAirport}
                      </span>{" "}
                      ·{" "}
                      <span className="search-summary-bar__nowrap">
                        {summaryDate}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="search-summary-bar__nowrap">
                        {routePreview}
                      </span>{" "}
                      ·{" "}
                      <span className="search-summary-bar__nowrap">
                        {summaryDate}
                      </span>
                    </>
                  )}
                </span>
              </div>
            </div>
            <div className="search-summary-bar__actions">
              {flightsMutation.data && resultsCollapsed && activeFlightIdentity && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleChangeFlight}
                >
                  Change flight
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-expanded={false}
                onClick={handleEditSearch}
              >
                Edit search
              </Button>
            </div>
          </div>
          </>
        ) : (
          <Card paddedLarge className="explore-console-card">
          <form
            ref={searchFormRef}
            className="route-console"
            onSubmit={handleFlightSearch}
          >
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
            </div>

            {form.mode === "route" ? (
              <div className="explore-grid-route">
                <div className="explore-route-pair">
                  <div className="explore-route-pair__origin">
                    <AirportAutocomplete
                      label="Origin airport"
                      hideLabel
                      icon="takeoff"
                      placeholder="Flying from"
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
                  </div>

                  <button
                    type="button"
                    className="icon-btn swap-btn"
                    aria-label="Swap airports"
                    onClick={swapAirports}
                    disabled={flightsMutation.isPending}
                  >
                    <Icon name="swap" size={17} />
                  </button>

                  <div className="explore-route-pair__destination">
                    <AirportAutocomplete
                      label="Destination airport"
                      hideLabel
                      icon="landing"
                      placeholder="Flying to"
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
                  </div>
                </div>

                {departureDateSelector}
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

                {departureDateSelector}
              </div>
            )}

            {sameAirport && <Problem message="Choose two different airports." />}

            <div className="route-console__footer">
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
        )}

        {flightsMutation.error && (
          <div className="results-section stack-sm">
            <Problem error={flightsMutation.error} />
            <div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (formValid && !flightsMutation.isPending) {
                    flightsMutation.mutate(form);
                  }
                }}
              >
                Retry search
              </Button>
            </div>
          </div>
        )}

        {flightsMutation.isPending && (
          <section className="results-section" aria-live="polite">
            <h2 style={{ fontSize: "var(--text-xl)" }}>Searching flights…</h2>
            <p className="flight-header-meta mono">
              {routePreview}
              {form.departureDate ? ` · ${form.departureDate}` : ""}
            </p>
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
          resultsCollapsed && activeFlightIdentity ? null : (
            <section
              ref={flightResultsRef}
              className="results-section"
              aria-live="polite"
            >
              {visibleFlights.length === 0 ? (
                <EmptyState
                  title={
                    form.mode === "flight"
                      ? `No flights found for ${routePreview} on ${form.departureDate}`
                      : `No flights found from ${form.originAirport} to ${form.destinationAirport} on ${form.departureDate}`
                  }
                  description="Check the airport codes, flight number, or departure date and try searching again."
                  action={
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleEditSearch}
                    >
                      Edit search
                    </Button>
                  }
                />
              ) : (
                <>
                  <div className="results-header results-header--flights">
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <h2 style={{ fontSize: "var(--text-2xl)" }}>
                        Select your flight
                      </h2>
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
                      {hasCodeshares && (
                        <p className="codeshare-legend">
                          The same aircraft may be listed under more than one
                          airline&apos;s flight number.
                        </p>
                      )}
                    </div>

                    {hasCodeshares && operatingFlights.length > 0 ? (
                      <div
                        className="tab-group"
                        role="group"
                        aria-label="Filter flight numbers"
                      >
                        <button
                          type="button"
                          className="tab-btn"
                          aria-pressed={!showCodeshares}
                          onClick={() => handleToggleCodeshares(false)}
                        >
                          Operating flights ({operatingFlights.length})
                        </button>
                        <button
                          type="button"
                          className="tab-btn"
                          aria-pressed={showCodeshares}
                          onClick={() => handleToggleCodeshares(true)}
                        >
                          All flight numbers ({allFlights.length})
                        </button>
                      </div>
                    ) : (
                      <span className="pill pill--window mono">
                        {allFlights.length}{" "}
                        {allFlights.length === 1 ? "flight" : "flights"}
                      </span>
                    )}
                  </div>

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
                          <span className="inline-flight-code mono" style={{ fontSize: "0.9rem" }}>
                            <AirlineLogo
                              flightNumberOrCode={
                                selectedFlight.airlineCode ||
                                selectedFlight.displayAirlineCode
                              }
                              size={20}
                            />
                            <span>
                              {selectedFlight.displayAirlineCode}
                              {selectedFlight.flightNumber
                                ? ` ${selectedFlight.flightNumber}`
                                : ""}{" "}
                              · {selectedFlight.originAirport} →{" "}
                              {selectedFlight.destinationAirport} ·{" "}
                              {selectedFlight.departureTimeLabel}
                            </span>
                          </span>
                        </>
                      ) : (
                        <span
                          style={{
                            fontSize: "var(--text-sm)",
                            color: "var(--ink-secondary)",
                          }}
                        >
                          Select one flight above to see who&apos;s flying.
                        </span>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      disabled={!selectedFlight}
                      loading={isLoadingInitial}
                      onClick={handleFindFromSelection}
                    >
                      {!isLoadingInitial && <Icon name="users" size={16} />}
                      <span>
                        {isLoadingInitial ? "Loading…" : "See who's flying"}
                      </span>
                    </Button>
                  </div>
                </>
              )}
            </section>
          )
        )}

        {discoveryError && (
          <div className="results-section stack-sm">
            <Problem error={discoveryError} />
            {activeFlightIdentity && (
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void executeDiscovery(activeFlightIdentity)}
                >
                  Retry
                </Button>
              </div>
            )}
          </div>
        )}

        {isLoadingInitial && !discoveryError && (
          <section className="results-section" aria-live="polite">
            <h2 style={{ fontSize: "var(--text-2xl)" }}>
              Checking who&apos;s on your flight…
            </h2>
            <TravellerSkeletonGrid />
          </section>
        )}

        {hasSearchedTravellers && !isLoadingInitial && !discoveryError && (
          <TravellerResults
            sectionRef={travellersSectionRef}
            headingRef={travellersHeadingRef}
            userId={userId}
            flight={activeFlightIdentity}
            trip={currentTrip}
            viewerAccess={viewerAccess}
            totalVisibleTravellers={totalVisibleTravellers}
            travellers={discoveredTravellers}
            hasMore={hasMoreTravellers}
            isLoadingMore={isLoadingMore}
            loadMoreError={loadMoreError}
            listRefreshedNotice={listRefreshedNotice}
            onLoadMore={() => {
              if (activeFlightIdentity && nextCursor && !isLoadingMore) {
                void executeDiscovery(activeFlightIdentity, {
                  afterUserId: nextCursor,
                });
              }
            }}
            onVerifyClick={() => setVerifyDialogOpen(true)}
            onPreferencesSaved={() => {
              if (activeFlightIdentity) {
                void executeDiscovery(activeFlightIdentity);
              }
            }}
            onExploreClick={handleExploreReset}
            hideFlightSummaryRow={searchFormCollapsed}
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
        onPreferencesSaved={() => {
          if (activeFlightIdentity) {
            void executeDiscovery(activeFlightIdentity);
          }
        }}
        onCompleteAfterMatch={() => {
          shouldScrollToTravellersRef.current = true;
        }}
      />
    </section>
  );
}
