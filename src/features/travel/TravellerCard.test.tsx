// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { TravellerCard } from "./TravellerCard";

afterEach(cleanup);

describe("TravellerCard", () => {
  it("shows only the first initial and never exposes the full name", () => {
    const { container } = render(
      <TravellerCard
        index={0}
        traveller={{
          userId: "u1",
          name: "Ananya Rao",
          profession: "Designer",
          verificationStatus: "VERIFIED",
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: "A" })).toBeTruthy();
    expect(container.textContent).not.toContain("Ananya");
    expect(container.textContent).not.toContain("Rao");
  });

  it("renders initial,age heading, gender, photo, interests, and Ticket matched badge", () => {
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
          interests: ["Coffee", "Music"],
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: "N,24" })).toBeTruthy();
    expect(container.textContent).not.toContain("Neha");
    expect(container.textContent).not.toContain("Sharma");
    const img = screen.getByRole("img", { name: "Traveller profile photo" });
    expect(img.getAttribute("src")).toBe("https://example.com/avatar.jpg");
    expect(screen.getByText("Female · Engineer")).toBeTruthy();
    expect(screen.getByText("Coffee")).toBeTruthy();
    expect(screen.getByText("Music")).toBeTruthy();
    expect(screen.getByText("Ticket matched")).toBeTruthy();
  });
});
