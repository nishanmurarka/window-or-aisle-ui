// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
    expect(screen.queryByText("More details")).toBeNull();
    expect(screen.getByRole("button", { name: "Show details" }).getAttribute("aria-expanded")).toBe("false");
  });

  it("expands on card tap to reveal shared/other interests without Chat button triggering expansion", () => {
    const onChat = vi.fn();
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
        chatAction={{
          label: "Chat",
          ariaLabel: "Start chat with N, 24",
          icon: "forum",
          variant: "secondary",
          onClick: onChat,
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: "N, 24" })).toBeTruthy();
    expect(container.textContent).not.toContain("Neha");
    expect(container.textContent).not.toContain("Sharma");
    expect(screen.getByRole("img", { name: "Profile photo for N, 24" }).getAttribute("src")).toBe(
      "https://example.com/avatar.jpg",
    );
    expect(screen.getByText("Engineer · Female")).toBeTruthy();
    expect(screen.getByText("Also up for coffee")).toBeTruthy();
    expect(screen.queryByText("Shared interests")).toBeNull();

    // Clicking Chat does NOT expand card details.
    fireEvent.click(screen.getByRole("button", { name: "Start chat with N, 24" }));
    expect(onChat).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Shared interests")).toBeNull();

    // Clicking the chevron toggle expands details; clicking again collapses.
    fireEvent.click(screen.getByRole("button", { name: "Show details" }));
    expect(screen.getByText("Shared interests")).toBeTruthy();
    expect(screen.getByText("Coffee · Music · Travel")).toBeTruthy();
    expect(screen.getByText("Other interests")).toBeTruthy();
    expect(screen.getByText("Chess")).toBeTruthy();
    expect(
      screen.getByRole("img", { name: "Ticket details matched" }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hide details" }));
    expect(screen.queryByText("Shared interests")).toBeNull();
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

  it("renders a disabled button with blocked icon and reason instead of Unavailable text", () => {
    render(
      <TravellerCard
        index={0}
        traveller={{
          userId: "u4",
          name: "Priya",
          profession: "Designer",
          verificationStatus: "VERIFIED",
          relationshipStatus: "UNAVAILABLE",
          intentions: [],
          sharedIntentions: [],
          sharedInterests: [],
        }}
        chatAction={{
          label: "Chat",
          ariaLabel: "Chat unavailable",
          icon: "ban",
          reason: "Messaging isn't available for this passenger.",
          variant: "secondary",
          disabled: true,
        }}
      />,
    );

    const btn = screen.getByRole("button", { name: "Chat unavailable" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.textContent?.trim()).toBe("Chat");
    expect(btn.querySelector("svg")).not.toBeNull();
    expect(screen.getByText("Messaging isn't available for this passenger.")).toBeTruthy();
  });
});
