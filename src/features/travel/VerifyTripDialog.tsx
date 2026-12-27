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
import { TravelIntentionsEditor } from "./TravelIntentionsEditor";
import { useVerifyItinerary } from "./useVerifyItinerary";
import {
  buildFlightIdentityKey,
  formatFileSize,
  formatMismatchSummary,
  isFlightIdentityMatched,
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
}

export function VerifyTripDialog({
  open,
  userId,
  flight,
  alreadyMatched = false,
  onClose,
  onResult,
  onPreferencesSaved,
}: VerifyTripDialogProps) {
  const titleId = useId();
  const descId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const sessionRef = useRef(0);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isVisibleOptIn, setIsVisibleOptIn] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [latestResult, setLatestResult] =
    useState<VerifyItineraryResponse | null>(null);
  const [savedIntentions, setSavedIntentions] = useState<TravelIntention[]>([]);

  const verifyMutation = useVerifyItinerary(userId);
  const flightKey = flight ? buildFlightIdentityKey(flight) : "";
  const isUploading = verifyMutation.isPending;

  useEffect(() => {
    sessionRef.current += 1;
    setSelectedFile(null);
    setValidationError(null);
    setSubmitError(null);
    setIsVisibleOptIn(false);
    setIsDragging(false);
    setLatestResult(null);
    setSavedIntentions([]);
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
      if (event.key === "Escape" && !verifyMutation.isPending) {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      lastFocusedRef.current?.focus?.();
    };
  }, [open, onClose, verifyMutation.isPending]);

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
    const file = event.target.files?.[0] ?? null;
    applyFile(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    const file = event.dataTransfer.files?.[0] ?? null;
    applyFile(file);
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
          setLatestResult(response);
          setSavedIntentions(
            Array.isArray(response.intentions) ? response.intentions : [],
          );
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

  const matchedOutcome =
    latestResult?.verificationOutcome === "DOCUMENT_MATCHED" &&
    isFlightIdentityMatched(latestResult.verificationStatus);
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
        if (event.target === event.currentTarget && !isUploading) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
      >
        <header className="modal-header">
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span className="eyebrow">Ticket verification</span>
            <h2 id={titleId} className="modal-title">
              Verify your trip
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

        {matchedOutcome ? (
          <div className="modal-result" role="status" aria-live="polite">
            <div className="alert alert--success">
              <Icon name="check" size={18} />
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <strong>Ticket matched. Trip saved.</strong>
                <span>
                  {latestResult.alreadyRegistered
                    ? "Your existing trip record was updated for this flight."
                    : "Your itinerary is now saved in My Trips."}
                  {latestResult.isVisible
                    ? " Your profile is visible to eligible fellow travellers on this flight."
                    : discoveryClosed
                      ? " Discovery has closed for this trip, so your profile stays private."
                      : " Your profile stays private on this flight."}
                </span>
              </div>
            </div>

            {!discoveryClosed && (
              <div className="modal-preferences-step">
                <TravelIntentionsEditor
                  userId={userId}
                  itineraryId={latestResult.itineraryId}
                  flight={flight}
                  savedIntentions={savedIntentions}
                  heading="Optional: what are you up for?"
                  compact
                  onSaved={(next) => {
                    setSavedIntentions(next);
                    onPreferencesSaved?.(next);
                  }}
                />
              </div>
            )}

            <p className="modal-footnote">
              Barcode matching checks flight details only—it is not airline booking
              confirmation or passenger identity verification.
            </p>
            <div className="modal-actions">
              <Link
                to="/trips"
                className="btn btn--secondary"
                onClick={onClose}
              >
                View in My Trips
              </Link>
              <Button variant="primary" onClick={onClose}>
                Back to travellers
              </Button>
            </div>
          </div>
        ) : (
          <form className="modal-form" onSubmit={handleSubmit}>
            <p id={descId} className="modal-description">
              Upload your flight ticket or boarding pass with a readable barcode.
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
                  <span>
                    {preservedMatchOnFailedRetry
                      ? "The latest upload could not be matched, so your previous matched status was preserved."
                      : "Upload a clearer or correct ticket to unlock profiles."}
                  </span>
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
                Only eligible fellow travellers on this flight can see my profile
                (optional—matching alone keeps you private).
              </span>
            </label>

            {isUploading && (
              <div className="verify-progress" role="status" aria-live="polite">
                <div className="verify-progress__bar" aria-hidden="true">
                  <div className="verify-progress__fill" />
                </div>
                <span>Uploading and scanning ticket barcode…</span>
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

            <p className="modal-footnote">
              Barcode scanning checks flight number, route, and date on the server.
              Passenger name and PNR are ignored. This does not confirm airline
              booking or passenger identity.
            </p>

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
                {isUploading
                  ? "Scanning…"
                  : latestResult
                    ? "Retry verification"
                    : "Verify ticket"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
