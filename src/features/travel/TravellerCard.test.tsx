// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { TravellerCard } from "./TravellerCard";

afterEach(cleanup);

describe("TravellerCard", () => {
  it("shows only initial, omits disabled Connect button and non-shared interest chips, and hides full name/score", () => {
    const { container } = render(
      <TravellerCard
        index={0}
        traveller={{
          userId: "u1",
          name: "Ananya Rao",
          profession: "Designer",
          verificationStatus: "VERIFIED",
          interests: ["Chess"],
          intentions: ["JUST_BROWSING"],
          sharedIntentions: [],
          sharedInterests: [],
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: "A" })).toBeTruthy();
    expect(container.textContent).not.toContain("Ananya");
    expect(container.textContent).not.toContain("Rao");
    expect(container.textContent).not.toMatch(/score|%|match pts|top match|coming soon/i);
    expect(screen.getByText("Just browsing")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Connect/i })).toBeNull();
    // Non-shared interests stay collapsed under More details rather than implying shared commonality.
    expect(container.querySelector(".traveller-row__interests")).toBeNull();
    expect(screen.getByText("More details")).toBeTruthy();
  });

  it("renders minimal row layout with initial, age, verified icon, primary shared intention, and at most 2 shared interests", () => {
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
          sharedInterests: ["Coffee", "Music", "Travel"],
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: "N, 24" })).toBeTruthy();
    expect(container.textContent).not.toContain("Neha");
    expect(container.textContent).not.toContain("Sharma");
    const img = screen.getByRole("img", { name: "Profile photo for N, 24" });
    expect(img.getAttribute("src")).toBe("https://example.com/avatar.jpg");
    expect(screen.getByText("Engineer")).toBeTruthy();
    expect(screen.getByText("Also up for coffee")).toBeTruthy();
    expect(screen.getByText("Coffee")).toBeTruthy();
    expect(screen.getByText("Music")).toBeTruthy();
    expect(screen.queryByText("Travel")).toBeNull();
    expect(screen.getByText("+1 more shared")).toBeTruthy();
    expect(
      screen.getByRole("img", { name: "Ticket details matched" }),
    ).toBeTruthy();
  });

  it("renders primary shared intention with +N more and accessible aria-label", () => {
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

    const primary = screen.getByText("Also up for coffee");
    expect(screen.getByText("+1 more")).toBeTruthy();
    expect(primary.parentElement?.getAttribute("aria-label")).toContain(
      "Airport coffee, Conversations",
    );
  });
});
