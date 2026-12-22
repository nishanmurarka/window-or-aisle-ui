import { describe, expect, it } from "vitest";
import {
  appendInterest,
  getInitials,
  parseInterests,
  validateInterests,
} from "./validation";

describe("profile validation", () => {
  it("parses and deduplicates comma-separated interests", () => {
    expect(parseInterests(" Travel,  Music , Travel , ")).toEqual([
      "Travel",
      "Music",
    ]);
  });

  it("validates count and per-interest character limits", () => {
    expect(validateInterests([])).toBeTruthy();
    expect(validateInterests(["x".repeat(51)])).toBeTruthy();
    expect(
      validateInterests(Array.from({ length: 21 }, (_, idx) => `item-${idx}`)),
    ).toBeTruthy();
    expect(validateInterests(["Coffee", "Jazz"])).toBeNull();
  });

  it("appends suggested interests without duplicates", () => {
    expect(appendInterest("Coffee", "coffee")).toBe("Coffee");
    expect(appendInterest("Coffee", "Music")).toBe("Coffee, Music");
  });

  it("computes initials cleanly", () => {
    expect(getInitials("Ananya Rao")).toBe("AR");
    expect(getInitials("Alex")).toBe("AL");
    expect(getInitials("")).toBe("WA");
  });
});
