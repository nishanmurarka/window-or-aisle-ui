// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LandingPage } from "./LandingPage";

afterEach(cleanup);

describe("LandingPage", () => {
  it("Google sign-in uses the backend authorization entry point", () => {
    const authUrl = "http://localhost:8080/oauth2/authorization/google";
    render(<LandingPage loginUrl={authUrl} />);

    expect(
      screen.getByRole("link", { name: "Sign in with Google" }).getAttribute("href"),
    ).toBe(authUrl);
  });

  it("filters preview boarding passes by seat preference", () => {
    render(<LandingPage loginUrl="http://localhost:8080/oauth2/authorization/google" />);

    expect(screen.getByText("Ananya Rao")).toBeTruthy();
    expect(screen.getByText("Rohan Kulkarni")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Aisle" }));

    expect(screen.queryByText("Ananya Rao")).toBeNull();
    expect(screen.getByText("Rohan Kulkarni")).toBeTruthy();
  });
});
