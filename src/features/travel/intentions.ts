import type { IconName } from "@/components/Icon";
import type { TravelIntention } from "@/types/travel";

export interface TravelIntentionMeta {
  code: TravelIntention;
  label: string;
  shortReason: string;
  icon: IconName;
}

export const TRAVEL_INTENTIONS: readonly TravelIntentionMeta[] = [
  {
    code: "AIRPORT_COFFEE",
    label: "Airport coffee",
    shortReason: "Also up for coffee",
    icon: "coffee",
  },
  {
    code: "CASUAL_CONVERSATION",
    label: "Conversations",
    shortReason: "Up for conversations",
    icon: "forum",
  },
  {
    code: "SHARE_A_RIDE",
    label: "Share a cab",
    shortReason: "Looking to share a cab",
    icon: "car",
  },
  {
    code: "PROFESSIONAL_NETWORKING",
    label: "Networking",
    shortReason: "Open to networking",
    icon: "briefcase",
  },
  {
    code: "EXPLORE_DESTINATION",
    label: "Explore together",
    shortReason: "Wants to explore together",
    icon: "globe",
  },
  {
    code: "JUST_BROWSING",
    label: "Just browsing",
    shortReason: "Just browsing",
    icon: "eye",
  },
] as const;

const META_BY_CODE = new Map<TravelIntention, TravelIntentionMeta>(
  TRAVEL_INTENTIONS.map((item) => [item.code, item]),
);

const ORDER_BY_CODE = new Map<TravelIntention, number>(
  TRAVEL_INTENTIONS.map((item, idx) => [item.code, idx]),
);

export function isValidTravelIntention(value: unknown): value is TravelIntention {
  return typeof value === "string" && META_BY_CODE.has(value as TravelIntention);
}

export function normalizeIntentions(
  values: readonly TravelIntention[] | undefined | null,
): TravelIntention[] {
  if (!Array.isArray(values) || values.length === 0) return [];
  const seen = new Set<TravelIntention>();
  for (const item of values) {
    if (isValidTravelIntention(item)) {
      seen.add(item);
    }
  }
  return Array.from(seen).sort(
    (a, b) => (ORDER_BY_CODE.get(a) ?? 99) - (ORDER_BY_CODE.get(b) ?? 99),
  );
}

export function areIntentionListsEqual(
  a: readonly TravelIntention[],
  b: readonly TravelIntention[],
): boolean {
  const normA = normalizeIntentions(a);
  const normB = normalizeIntentions(b);
  if (normA.length !== normB.length) return false;
  return normA.every((item, idx) => item === normB[idx]);
}

export function getIntentionMeta(code: TravelIntention): TravelIntentionMeta {
  return (
    META_BY_CODE.get(code) ?? {
      code,
      label: code,
      shortReason: code.toLowerCase(),
      icon: "sparkle",
    }
  );
}

export function getIntentionLabel(code: TravelIntention): string {
  return getIntentionMeta(code).label;
}

export function formatSharedIntentionsSummary(
  sharedIntentions: readonly TravelIntention[],
): string | null {
  const normalized = normalizeIntentions(sharedIntentions);
  if (normalized.length === 0) return null;
  if (normalized.length === 1) {
    return getIntentionMeta(normalized[0]).shortReason;
  }
  return `${normalized.length} shared intentions`;
}

export function formatPrimarySharedIntention(
  sharedIntentions: readonly TravelIntention[],
): { meta: TravelIntentionMeta; text: string; extraCount: number; labels: string } | null {
  const normalized = normalizeIntentions(sharedIntentions);
  if (normalized.length === 0) return null;
  const meta = getIntentionMeta(normalized[0]);
  return {
    meta,
    text: meta.shortReason,
    extraCount: Math.max(0, normalized.length - 1),
    labels: normalized.map((code) => getIntentionMeta(code).label).join(", "),
  };
}

export function formatSharedInterestsSummary(
  sharedInterests: readonly string[],
): string | null {
  if (!Array.isArray(sharedInterests) || sharedInterests.length === 0) {
    return null;
  }
  if (sharedInterests.length === 1) {
    return "1 shared interest";
  }
  return `${sharedInterests.length} shared interests`;
}
