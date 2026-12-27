import type { VerificationStatus } from "@/types/travel";
import { Icon } from "@/components";

const STATUS_CONFIG: Record<
  string,
  { label: string; className: string; showCheck?: boolean }
> = {
  DOCUMENT_MATCHED: {
    label: "Ticket details matched",
    className: "pill pill--window",
    showCheck: true,
  },
  VERIFIED: {
    label: "Verified",
    className: "pill pill--window",
    showCheck: true,
  },
  PENDING: {
    label: "Pending",
    className: "pill pill--aisle",
  },
  UNVERIFIED: {
    label: "Needs verification",
    className: "pill",
  },
  REJECTED: {
    label: "Needs verification",
    className: "pill pill--crimson",
  },
};

export function VerificationStatusBadge({
  status,
  labelOverride,
}: {
  status: VerificationStatus | string | undefined;
  labelOverride?: string;
}) {
  const config =
    (status ? STATUS_CONFIG[status] : undefined) ?? STATUS_CONFIG.UNVERIFIED;

  return (
    <span className={config.className}>
      {config.showCheck && <Icon name="check" size={11} />}
      <span>{labelOverride ?? config.label}</span>
    </span>
  );
}
