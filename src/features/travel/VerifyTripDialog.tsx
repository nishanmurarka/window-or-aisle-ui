import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import type {
  FlightIdentity,
  TravelIntention,
  VerifyItineraryResponse,
} from "@/types/travel";
import { Button, Icon } from "@/components";
import {
  TRAVEL_INTENTIONS,
  areIntentionListsEqual,
  normalizeIntentions,
} from "./intentions";
import { useTripPreferences } from "./useTripPreferences";
import { useVerifyItinerary } from "./useVerifyItinerary";
import {
  buildFlightIdentityKey,
  formatFileSize,
  formatMismatchSummary,
  isFlightIdentityMatched,
  mapPreferencesErrorMessage,
  mapVerifyErrorMessage,
  validateTicketFile,
} from "./verification";

export interface VerifyTripDialogProps {
  open: boolean;
  userId: string;
  flight: FlightIdentity | null;
  alreadyMatched?: boolean;
  onClose: () => void;
  onResult?: (response: VerifyItineraryResponse) => void;
  onPreferencesSaved?: (intentions: TravelIntention[]) => void;
  onCompleteAfterMatch?: () => void;
}

export function VerifyTripDialog({
  open,
  userId,
  flight,
  alreadyMatched = false,
  onClose,
  onResult,
  onPreferencesSaved,
  onCompleteAfterMatch,
}: VerifyTripDialogProps) {
  const titleId = useId();
  const descId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const sessionRef = useRef(0);
  const matchedOutcomeRef = useRef(false);
  const onCompleteAfterMatchRef = useRef(onCompleteAfterMatch);
  onCompleteAfterMatchRef.current = onCompleteAfterMatch;

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isVisibleOptIn, setIsVisibleOptIn] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [latestResult, setLatestResult] =
    useState<VerifyItineraryResponse | null>(null);
  const [initialIntentions, setInitialIntentions] = useState<TravelIntention[]>(
    [],
  );
  const [selectedIntentions, setSelectedIntentions] = useState<
    TravelIntention[]
  >([]);
  const [prefError, setPrefError] = useState<string | null>(null);

  const verifyMutation = useVerifyItinerary(userId);
  const preferencesMutation = useTripPreferences(userId);
  const flightKey = flight ? buildFlightIdentityKey(flight) : "";
  const isUploading = verifyMutation.isPending;
  const isSavingPrefs = preferencesMutation.isPending;
  const isBusy = isUploading || isSavingPrefs;

  useEffect(() => {
    sessionRef.current += 1;
    setSelectedFile(null);
    setValidationError(null);
    setSubmitError(null);
    setIsVisibleOptIn(false);
    setIsDragging(false);
    setLatestResult(null);
    setInitialIntentions([]);
    setSelectedIntentions([]);
    setPrefError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [open, flightKey]);

  useEffect(() => {
    if (!open) return;
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (!isBusy) {
          event.preventDefault();
          onClose();
          if (matchedOutcomeRef.current) {
            onCompleteAfterMatchRef.current?.();
          }
        }
        return;
      }

      if (event.key === "Tab") {
        const root = dialogRef.current;
        if (!root) return;
        const focusable = Array.from(
          root.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => {
          const isSrOnly = el.classList.contains("sr-only");
          return isSrOnly || el.offsetParent !== null;
        });
        if (focusable.length === 0) {
          event.preventDefault();
          root.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (event.shiftKey) {
          if (!active || active === first || active === root || !root.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !root.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (!matchedOutcomeRef.current && lastFocusedRef.current?.isConnected) {
        lastFocusedRef.current.focus();
      }
    };
  }, [open, onClose, isBusy]);

  if (!open || !flight) return null;

  function applyFile(file: File | null) {
    setLatestResult(null);
    setSubmitError(null);
    const error = validateTicketFile(file);
    if (error) {
      setSelectedFile(null);
      setValidationError(error);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setValidationError(null);
    setSelectedFile(file);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    applyFile(event.target.files?.[0] ?? null);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    applyFile(event.dataTransfer.files?.[0] ?? null);
  }

  function handleRemoveFile() {
    setSelectedFile(null);
    setValidationError(null);
    setSubmitError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!flight || isUploading) return;

    const error = validateTicketFile(selectedFile);
    if (error || !selectedFile) {
      setValidationError(error ?? "Choose a PDF, JPG, or PNG file.");
      return;
    }

    const requestSession = sessionRef.current;
    setValidationError(null);
    setSubmitError(null);

    verifyMutation.mutate(
      { flight, file: selectedFile, isVisible: isVisibleOptIn },
      {
        onSuccess: (response) => {
          if (sessionRef.current !== requestSession) return;
          const existing = normalizeIntentions(response.intentions);
          setLatestResult(response);
          setInitialIntentions(existing);
          setSelectedIntentions(existing);
          setPrefError(null);
          setSelectedFile(null);
          if (fileInputRef.current) fileInputRef.current.value = "";
          onResult?.(response);
        },
        onError: (err) => {
          if (sessionRef.current !== requestSession) return;
          setSubmitError(mapVerifyErrorMessage(err));
        },
      },
    );
  }

  function toggleIntention(code: TravelIntention) {
    if (isSavingPrefs) return;
    setPrefError(null);
    setSelectedIntentions((prev) =>
      prev.includes(code)
        ? prev.filter((item) => item !== code)
        : normalizeIntentions([...prev, code]),
    );
  }

  function handleFindFellowTravellers() {
    if (!flight || !latestResult || isSavingPrefs) return;
    const normalized = normalizeIntentions(selectedIntentions);
    if (areIntentionListsEqual(normalized, initialIntentions)) {
      onPreferencesSaved?.(normalized);
      onClose();
      onCompleteAfterMatch?.();
      return;
    }

    setPrefError(null);
    preferencesMutation.mutate(
      {
        itineraryId: latestResult.itineraryId,
        flight,
        patch: { intentions: normalized },
      },
      {
        onSuccess: (updated) => {
          const next = normalizeIntentions(updated.intentions);
          setInitialIntentions(next);
          setSelectedIntentions(next);
          onPreferencesSaved?.(next);
          onClose();
          onCompleteAfterMatch?.();
        },
        onError: (err) => {
          setPrefError(mapPreferencesErrorMessage(err));
        },
      },
    );
  }

  function handleSkipVibe() {
    if (isSavingPrefs) return;
    onClose();
    onCompleteAfterMatch?.();
  }

  const matchedOutcome =
    latestResult?.verificationOutcome === "DOCUMENT_MATCHED" &&
    isFlightIdentityMatched(latestResult.verificationStatus);
  matchedOutcomeRef.current = matchedOutcome;
  const preservedMatchOnFailedRetry =
    latestResult !== null &&
    !matchedOutcome &&
    (alreadyMatched || isFlightIdentityMatched(latestResult.verificationStatus));
  const mismatchDetail = latestResult ? formatMismatchSummary(latestResult) : null;
  const discoveryClosed = latestResult?.discoveryOpen === false;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={
          matchedOutcome && !discoveryClosed
            ? "modal-dialog modal-dialog--vibe"
            : "modal-dialog"
        }
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
      >
        {matchedOutcome ? (
          <div className="vibe-step">
            <button
              type="button"
              className="icon-btn vibe-step__close"
              aria-label="Close verification dialog"
              disabled={isBusy}
              onClick={handleSkipVibe}
            >
              <Icon name="close" size={18} />
            </button>

            <span className="vibe-step__check" aria-hidden="true">
              <Icon name="check" size={18} />
            </span>

            <span className="vibe-step__status" role="status" aria-live="polite">
              Ticket details matched
            </span>

            {discoveryClosed ? (
              <>
                <h2 id={titleId} className="vibe-step__title">
                  Trip saved to My Trips
                </h2>
                <p id={descId} className="vibe-step__subtitle">
                  Discovery has closed for this flight.
                </p>
                <div className="modal-actions" style={{ justifyContent: "center" }}>
                  <Link to="/trips" className="btn btn--primary" onClick={onClose}>
                    View in My Trips
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h2 id={titleId} className="vibe-step__title">
                  What&apos;s your travel vibe?
                </h2>
                <p id={descId} className="vibe-step__subtitle">
                  Find people looking for similar experiences.
                </p>

                <div
                  className="vibe-grid"
                  role="group"
                  aria-label="Select travel intentions"
                >
                  {TRAVEL_INTENTIONS.map((item) => {
                    const selected = selectedIntentions.includes(item.code);
                    return (
                      <button
                        key={item.code}
                        type="button"
                        className={
                          selected
                            ? "vibe-card vibe-card--selected"
                            : "vibe-card"
                        }
                        aria-pressed={selected}
                        disabled={isSavingPrefs}
                        onClick={() => toggleIntention(item.code)}
                      >
                        <span className="vibe-card__top">
                          <Icon name={item.icon} size={18} />
                          {selected && (
                            <span className="vibe-card__check" aria-hidden="true">
                              <Icon name="check" size={13} />
                            </span>
                          )}
                        </span>
                        <span className="vibe-card__label">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {prefError && (
                  <div className="alert alert--error" role="alert" style={{ width: "100%" }}>
                    <Icon name="alert" size={16} />
                    <span>{prefError}</span>
                  </div>
                )}

                <div className="vibe-step__actions">
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={isSavingPrefs}
                    onClick={handleFindFellowTravellers}
                  >
                    {isSavingPrefs ? "Saving…" : "See who's flying"}
                  </Button>
                  <button
                    type="button"
                    className="vibe-step__skip"
                    disabled={isSavingPrefs}
                    onClick={handleSkipVibe}
                  >
                    Skip for now
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            <header className="modal-header">
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span className="eyebrow">Ticket verification</span>
                <h2 id={titleId} className="modal-title">
                  Verify your flight
                </h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close verification dialog"
                disabled={isUploading}
                onClick={onClose}
              >
                <Icon name="close" size={18} />
              </button>
            </header>

            <div className="modal-flight-summary">
              <span className="mono modal-flight-summary__route">
                {flight.originAirport} → {flight.destinationAirport}
              </span>
              <span className="mono modal-flight-summary__meta">
                {flight.flightNumber} · {flight.departureDate}
              </span>
            </div>

            <form className="modal-form" onSubmit={handleSubmit}>
              <p id={descId} className="modal-description">
                Upload your boarding pass or ticket (PDF, JPG, or PNG · max 5 MB
                · up to 5 PDF pages).
              </p>

              {latestResult && !matchedOutcome && (
                <div
                  className={
                    preservedMatchOnFailedRetry
                      ? "alert alert--info"
                      : "alert alert--error"
                  }
                  role="alert"
                >
                  <Icon
                    name={preservedMatchOnFailedRetry ? "info" : "alert"}
                    size={18}
                  />
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <strong>
                      {preservedMatchOnFailedRetry
                        ? "Your existing ticket match is still active."
                        : "Trip saved. We couldn't match your ticket."}
                    </strong>
                    {mismatchDetail && <span>{mismatchDetail}</span>}
                  </div>
                </div>
              )}

              <div
                className={
                  isDragging
                    ? "dropzone dropzone--dragging"
                    : selectedFile
                      ? "dropzone dropzone--selected"
                      : "dropzone"
                }
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!isUploading) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <input
                  ref={fileInputRef}
                  id={`${titleId}-file`}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  aria-label="Upload boarding pass or ticket file"
                  className="sr-only"
                  disabled={isUploading}
                  onChange={handleFileChange}
                />

                {selectedFile ? (
                  <div className="dropzone__file">
                    <div className="dropzone__file-info">
                      <Icon name="file" size={20} />
                      <div style={{ minWidth: 0 }}>
                        <div className="dropzone__file-name">
                          {selectedFile.name}
                        </div>
                        <div className="dropzone__file-size mono">
                          {formatFileSize(selectedFile.size)}
                        </div>
                      </div>
                    </div>
                    <div className="dropzone__file-actions">
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        disabled={isUploading}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        disabled={isUploading}
                        onClick={handleRemoveFile}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <label
                    htmlFor={`${titleId}-file`}
                    className="dropzone__prompt"
                  >
                    <Icon name="upload" size={22} />
                    <span>
                      <strong>Choose a file</strong> or drop it here
                    </span>
                    <span className="dropzone__hint">
                      PDF, JPG, or PNG · Max 5 MB
                    </span>
                  </label>
                )}
              </div>

              <label className="verify-consent">
                <input
                  type="checkbox"
                  checked={isVisibleOptIn}
                  disabled={isUploading}
                  onChange={(event) => setIsVisibleOptIn(event.target.checked)}
                />
                <span>
                  Make my profile visible to eligible matched accounts on this
                  flight until the discovery cutoff. Leave unchecked to browse
                  privately.
                </span>
              </label>

              {isUploading && (
                <div className="verify-progress" role="status" aria-live="polite">
                  <div className="verify-progress__bar" aria-hidden="true">
                    <div className="verify-progress__fill" />
                  </div>
                  <span>Scanning ticket… Please wait before closing.</span>
                </div>
              )}

              {validationError && (
                <div className="alert alert--error" role="alert">
                  <Icon name="alert" size={17} />
                  <span>{validationError}</span>
                </div>
              )}

              {submitError && (
                <div className="alert alert--error" role="alert">
                  <Icon name="alert" size={17} />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="modal-actions">
                {latestResult && !matchedOutcome ? (
                  <Link
                    to="/trips"
                    className="btn btn--secondary"
                    onClick={onClose}
                  >
                    Later in My Trips
                  </Link>
                ) : (
                  <Button
                    variant="secondary"
                    disabled={isUploading}
                    onClick={onClose}
                  >
                    Cancel
                  </Button>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  disabled={!selectedFile}
                  loading={isUploading}
                >
                  {isUploading ? "Scanning…" : "Verify your ticket"}
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
