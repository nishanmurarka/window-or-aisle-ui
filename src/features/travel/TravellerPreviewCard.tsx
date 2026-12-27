import { Button, Card, Icon } from "@/components";

export function TravellerPreviewCard({
  count,
  isUnknownFlight = false,
  onUnlockClick,
}: {
  count: number;
  isUnknownFlight?: boolean;
  onUnlockClick: () => void;
}) {
  return (
    <Card paddedLarge className="preview-summary-card">
      <div className="preview-summary-card__icon" aria-hidden="true">
        <Icon name="lock" size={20} />
      </div>
      <div className="preview-summary-card__copy">
        <h3 className="preview-summary-card__title">
          {count > 0
            ? `${count} eligible ${count === 1 ? "traveller is" : "travellers are"} on this flight`
            : isUnknownFlight
              ? "No matched travellers registered yet"
              : "No visible travellers yet"}
        </h3>
        <p className="preview-summary-card__text">
          Individual profiles stay private until you match your ticket barcode for
          this flight. Names, ages, and professions are never shown before
          matching.
        </p>
      </div>
      <div>
        <Button variant="primary" size="md" onClick={onUnlockClick}>
          <Icon name="ticket" size={15} />
          <span>Match your ticket</span>
        </Button>
      </div>
    </Card>
  );
}
