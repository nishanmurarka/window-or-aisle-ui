// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { TravellerCard } from "./TravellerCard";

afterEach(cleanup);

describe("TravellerCard", () => {
  it("shows only the first initial and never exposes the full name or compatibility score", () => {
    const { container } = render(
      <TravellerCard
        index={0}
        traveller={{
          userId: "u1",
          name: "Ananya Rao",
          profession: "Designer",
          verificationStatus: "VERIFIED",
          intentions: ["JUST_BROWSING"],
          sharedIntentions: [],
          sharedInterests: [],
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: "A" })).toBeTruthy();
    expect(container.textContent).not.toContain("Ananya");
    expect(container.textContent).not.toContain("Rao");
    expect(container.textContent).not.toMatch(/score|%|match pts|top match/i);
    expect(screen.getByText("Just looking around")).toBeTruthy();
  });

  it("renders Ticket details matched badge, shared intentions separately from shared interests, and keeps non-shared items visible", () => {
    const { container } = render(
      <TravellerCard
        index={1}
        traveller={{
          userId: "u2",
          name: "Neha Sharma",
          age: 24,
          gender: "Female",
          profession: "Engineer",
          verificationStatus: "DOCUMENT_MATCHED",
          pictureUrl: "https://example.com/avatar.jpg",
          interests: ["Coffee", "Music", "Chess"],
          intentions: ["AIRPORT_COFFEE", "EXPLORE_DESTINATION"],
          sharedIntentions: ["AIRPORT_COFFEE"],
          sharedInterests: ["Coffee", "Music"],
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: "N,24" })).toBeTruthy();
    expect(container.textContent).not.toContain("Neha");
    expect(container.textContent).not.toContain("Sharma");
    const img = screen.getByRole("img", { name: "Traveller profile photo" });
    expect(img.getAttribute("src")).toBe("https://example.com/avatar.jpg");
    expect(screen.getByText("Female · Engineer")).toBeTruthy();
    expect(screen.getByText("Also looking for airport coffee")).toBeTruthy();
    expect(screen.getByText("2 shared interests")).toBeTruthy();
    expect(screen.getByText("Airport coffee")).toBeTruthy();
    expect(screen.getByText("Explore together")).toBeTruthy();
    expect(screen.getByText("Chess")).toBeTruthy();
    expect(screen.getByText("Ticket details matched")).toBeTruthy();
  });

  it("renders multiple shared intentions summary with accessible labels", () => {
    render(
      <TravellerCard
        index={0}
        traveller={{
          userId: "u3",
          name: "Rohan",
          profession: "Architect",
          verificationStatus: "DOCUMENT_MATCHED",
          intentions: ["AIRPORT_COFFEE", "CASUAL_CONVERSATION"],
          sharedIntentions: ["AIRPORT_COFFEE", "CASUAL_CONVERSATION"],
          sharedInterests: [],
        }}
      />,
    );

    const badge = screen.getByText("2 shared intentions");
    expect(badge.parentElement?.getAttribute("aria-label")).toContain(
      "Airport coffee, Good conversations",
    );
  });
});
