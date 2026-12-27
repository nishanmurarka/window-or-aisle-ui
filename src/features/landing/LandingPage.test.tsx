// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LandingPage } from "./LandingPage";

afterEach(cleanup);

describe("LandingPage", () => {
  it("Google sign-in uses the backend authorization entry point and honest landing copy", () => {
    const authUrl = "http://localhost:8080/oauth2/authorization/google";
    render(<LandingPage loginUrl={authUrl} />);

    expect(
      screen.getByRole("heading", { name: /Find people on your flight/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Sign in with Google" }).getAttribute("href"),
    ).toBe(authUrl);
    expect(
      screen.getByRole("link", { name: "Continue with Google" }).getAttribute("href"),
    ).toBe(authUrl);
    expect(screen.getByText(/Example entries only/i)).toBeTruthy();
    expect(screen.queryByText(/No PNR required/i)).toBeNull();
    expect(screen.queryByText(/overlapping flights/i)).toBeNull();
  });

  it("shows example entries without Window/Aisle tabs and uses local demo wave wording", () => {
    render(<LandingPage loginUrl="http://localhost:8080/oauth2/authorization/google" />);

    expect(screen.getByText("Ananya Rao")).toBeTruthy();
    expect(screen.getByText("Rohan Kulkarni")).toBeTruthy();
    expect(screen.getByText("Meera Nair")).toBeTruthy();

    expect(screen.queryByRole("button", { name: "All seats" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Window" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Aisle" })).toBeNull();

    const waveBtn = screen.getAllByRole("button", { name: "Try a demo wave" })[0];
    fireEvent.click(waveBtn);
    expect(screen.getByRole("button", { name: "Demo only—no message sent" })).toBeTruthy();
    expect(screen.queryByText(/Wave sent/i)).toBeNull();
  });
});
