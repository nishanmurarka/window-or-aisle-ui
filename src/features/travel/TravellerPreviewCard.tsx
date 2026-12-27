import { Button, Card, Icon } from "@/components";

export function TravellerPreviewCard({
  count,
  onUnlockClick,
}: {
  count: number | undefined;
  onUnlockClick: () => void;
}) {
  const hasKnownCount = typeof count === "number";
  const heading =
    hasKnownCount && count > 0
      ? `${count} ${count === 1 ? "person is" : "people are"} visible on this flight.`
      : hasKnownCount && count === 0
        ? "Nobody here yet."
        : "Verify your ticket to see who's flying.";

  const description =
    hasKnownCount && count === 0
      ? "Profiles are unlocked by ticket matching. Counts cover eligible visible accounts only, not the passenger manifest."
      : "Verify your ticket to see who's flying. Counts cover eligible visible accounts only, not the passenger manifest. Individual profiles stay private until your ticket details match this flight.";

  return (
    <Card paddedLarge className="preview-summary-card">
      <div className="preview-summary-card__icon" aria-hidden="true">
        <Icon name="lock" size={20} />
      </div>
      <div className="preview-summary-card__copy">
        <h3 className="preview-summary-card__title">{heading}</h3>
        <p className="preview-summary-card__text">{description}</p>
      </div>
      <div>
        <Button variant="primary" size="md" onClick={onUnlockClick}>
          <Icon name="ticket" size={15} />
          <span>Verify your ticket</span>
        </Button>
      </div>
    </Card>
  );
}
