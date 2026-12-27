import { useState } from "react";
import type { FlightIdentity } from "@/types/travel";
import { Button, Icon } from "@/components";
import { useTripPreferences } from "./useTripPreferences";
import { mapPreferencesErrorMessage } from "./verification";

interface VisibilityToggleControlProps {
  userId: string;
  itineraryId: number;
  flight: FlightIdentity;
  isVisible: boolean;
  isMatched: boolean;
  discoveryOpen: boolean | undefined;
  compact?: boolean;
  onUpdated?: (nextVisible: boolean) => void;
}

export function VisibilityToggleControl({
  userId,
  itineraryId,
  flight,
  isVisible,
  isMatched,
  discoveryOpen,
  compact = false,
  onUpdated,
}: VisibilityToggleControlProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const preferencesMutation = useTripPreferences(userId);

  const isClosed = discoveryOpen === false;
  const canEnable = !isVisible && isMatched && discoveryOpen === true;
  const canHide = isVisible;
  const buttonDisabled =
    preferencesMutation.isPending || (!canHide && !canEnable);
  const currentlyShownToOthers = isVisible && isMatched && !isClosed;

  function handleToggle() {
    if (buttonDisabled) return;
    setErrorMessage(null);
    const nextVisible = !isVisible;

    preferencesMutation.mutate(
      {
        itineraryId,
        flight,
        patch: { isVisible: nextVisible },
      },
      {
        onSuccess: (updated) => {
          onUpdated?.(updated.isVisible);
        },
        onError: (error) => {
          setErrorMessage(mapPreferencesErrorMessage(error));
        },
      },
    );
  }

  return (
    <div
      className={
        compact
          ? "visibility-control visibility-control--compact"
          : "visibility-control"
      }
    >
      <div className="visibility-control__row">
        <details className="visibility-disclosure">
          <summary className="visibility-disclosure__summary">
            What others see
          </summary>
          <p className="visibility-disclosure__text">
            {currentlyShownToOthers ? (
              <>
                Eligible matched viewers on this flight can receive these fields
                from the API: <strong>name</strong>, <strong>age</strong>,{" "}
                <strong>gender</strong>, <strong>profile photo URL</strong>,{" "}
                <strong>profession</strong>, <strong>interests</strong>,{" "}
                <strong>travel intentions</strong>, and{" "}
                <strong>verification status</strong>. Compact cards currently
                display your first initial, age, photo or initials, profession,
                verification mark, and travel intentions (with interests and
                additional intentions under More details). Email, PNR, ticket
                image, exact seat, and contact details are never included.
              </>
            ) : (
              <>
                Your profile is <strong>not shown to others</strong> for this
                trip right now. If enabled on an open, verified flight, the
                discovery API returns name, age, gender, profile photo URL,
                profession, interests, travel intentions, and verification status
                to eligible matched viewers on the same flight. Email, PNR,
                ticket image, exact seat, and contact details are never included.
              </>
            )}
          </p>
        </details>

        {(canEnable || canHide) && (
          <Button
            type="button"
            variant={canEnable ? "secondary" : "ghost"}
            size="sm"
            disabled={buttonDisabled}
            loading={preferencesMutation.isPending}
            onClick={handleToggle}
          >
            {preferencesMutation.isPending
              ? "Updating…"
              : isVisible
                ? "Hide my trip"
                : "Make my trip visible"}
          </Button>
        )}
      </div>

      {errorMessage && (
        <div className="alert alert--error" role="alert">
          <Icon name="alert" size={16} />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
