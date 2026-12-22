export const MAX_INTERESTS = 20;
export const MAX_INTEREST_LENGTH = 50;

export const SUGGESTED_INTERESTS = [
  "Coffee",
  "Travel",
  "Music",
  "Reading",
  "Design",
  "Startups",
  "Photography",
  "Hiking",
] as const;

export const GENDER_SUGGESTIONS = [
  "Female",
  "Male",
  "Non-binary",
  "Prefer not to say",
] as const;

export function parseInterests(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

export function validateInterests(interests: string[]): string | null {
  if (
    !interests.length ||
    interests.length > MAX_INTERESTS ||
    interests.some((item) => item.length > MAX_INTEREST_LENGTH)
  ) {
    return `Enter 1–${MAX_INTERESTS} interests, up to ${MAX_INTEREST_LENGTH} characters each.`;
  }
  return null;
}

export function appendInterest(raw: string, tag: string): string {
  const existing = parseInterests(raw);
  if (existing.some((item) => item.toLowerCase() === tag.toLowerCase())) {
    return existing.join(", ");
  }
  return [...existing, tag].join(", ");
}

export function getInitials(name: string | null | undefined): string {
  const clean = (name ?? "").trim();
  if (!clean) return "WA";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
