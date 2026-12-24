import { BoardingPass, Button, Icon } from "@/components";

export function TravellerPreviewCard({
  onUnlockClick,
}: {
  onUnlockClick: () => void;
}) {
  return (
    <BoardingPass
      body={
        <div className="pass-head">
          <div className="pass-identity">
            <span className="avatar avatar--locked" aria-hidden="true">
              <Icon name="lock" size={16} />
            </span>
            <div className="pass-meta">
              <h3 className="pass-name">Anonymous traveller</h3>
              <p className="pass-route mono">Match ticket to view profile</p>
            </div>
          </div>
        </div>
      }
      stub={
        <>
          <span className="pass-flight mono">LOCKED</span>
          <Button variant="secondary" size="sm" onClick={onUnlockClick}>
            <Icon name="lock" size={13} />
            <span>Locked profile</span>
          </Button>
        </>
      }
    />
  );
}
