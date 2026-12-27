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
        <div className="visibility-control__copy">
          <span className="visibility-control__state">
            {isVisible ? "Visible to fellow travellers" : "Private on this flight"}
          </span>
          <span className="visibility-control__hint">
            Only eligible fellow travellers on this flight can see your profile.
            {!isMatched && !isVisible
              ? " Match your ticket first to enable visibility."
              : isClosed && !isVisible
                ? " Discovery has closed for this trip."
                : ""}
          </span>
        </div>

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
