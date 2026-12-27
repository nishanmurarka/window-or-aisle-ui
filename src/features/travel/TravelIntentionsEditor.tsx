import { useEffect, useId, useState } from "react";
import type { FlightIdentity, TravelIntention } from "@/types/travel";
import { Button, Icon } from "@/components";
import {
  TRAVEL_INTENTIONS,
  areIntentionListsEqual,
  normalizeIntentions,
} from "./intentions";
import { useTripPreferences } from "./useTripPreferences";
import { mapPreferencesErrorMessage } from "./verification";

interface TravelIntentionsEditorProps {
  userId: string;
  itineraryId: number;
  flight: FlightIdentity;
  savedIntentions: TravelIntention[];
  disabled?: boolean;
  closed?: boolean;
  heading?: string;
  compact?: boolean;
  onSaved?: (intentions: TravelIntention[]) => void;
}

export function TravelIntentionsEditor({
  userId,
  itineraryId,
  flight,
  savedIntentions,
  disabled = false,
  closed = false,
  heading = "What are you up for?",
  compact = false,
  onSaved,
}: TravelIntentionsEditorProps) {
  const groupLabelId = useId();
  const normalizedSaved = normalizeIntentions(savedIntentions);
  const savedKey = normalizedSaved.join(",");

  const [draft, setDraft] = useState<TravelIntention[]>(normalizedSaved);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const preferencesMutation = useTripPreferences(userId);

  useEffect(() => {
    setDraft(normalizeIntentions(savedIntentions));
    setErrorMessage(null);
  }, [itineraryId, savedKey]);

  const isLocked = disabled || closed || preferencesMutation.isPending;
  const isDirty = !areIntentionListsEqual(draft, normalizedSaved);

  function toggle(code: TravelIntention) {
    if (isLocked) return;
    setSavedNotice(false);
    setErrorMessage(null);
    setDraft((prev) =>
      prev.includes(code)
        ? prev.filter((item) => item !== code)
        : normalizeIntentions([...prev, code]),
    );
  }

  function handleClearSelection() {
    if (isLocked) return;
    setSavedNotice(false);
    setErrorMessage(null);
    setDraft([]);
  }

  function handleSave() {
    if (isLocked || (!isDirty && draft.length === normalizedSaved.length)) {
      return;
    }
    setSavedNotice(false);
    setErrorMessage(null);
    const payload = normalizeIntentions(draft);

    preferencesMutation.mutate(
      {
        itineraryId,
        flight,
        patch: { intentions: payload },
      },
      {
        onSuccess: (updated) => {
          const next = normalizeIntentions(updated.intentions);
          setDraft(next);
          setSavedNotice(true);
          onSaved?.(next);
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
          ? "intentions-editor intentions-editor--compact"
          : "intentions-editor"
      }
    >
      <div className="intentions-editor__head">
        <span id={groupLabelId} className="intentions-editor__title">
          {heading}
        </span>
        {closed && (
          <span className="intentions-editor__note">
            Discovery has closed for this trip.
          </span>
        )}
      </div>

      <div
        className="intentions-chips"
        role="group"
        aria-labelledby={groupLabelId}
      >
        {TRAVEL_INTENTIONS.map((item) => {
          const selected = draft.includes(item.code);
          return (
            <button
              key={item.code}
              type="button"
              className={
                selected
                  ? "intention-chip intention-chip--selected"
                  : "intention-chip"
              }
              aria-pressed={selected}
              disabled={isLocked}
              onClick={() => toggle(item.code)}
            >
              <Icon name={item.icon} size={14} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {!closed && (
        <div className="intentions-editor__actions">
          <Button
            type="button"
            variant={isDirty ? "primary" : "secondary"}
            size="sm"
            disabled={disabled || !isDirty || preferencesMutation.isPending}
            loading={preferencesMutation.isPending}
            onClick={handleSave}
          >
            {preferencesMutation.isPending ? "Saving…" : "Save vibe"}
          </Button>
          {draft.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isLocked}
              onClick={handleClearSelection}
            >
              Clear selection
            </Button>
          )}
          {savedNotice && !isDirty && (
            <span className="intentions-editor__saved" role="status">
              <Icon name="check" size={14} />
              <span>Saved</span>
            </span>
          )}
        </div>
      )}

      {errorMessage && (
        <div className="alert alert--error" role="alert">
          <Icon name="alert" size={16} />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
