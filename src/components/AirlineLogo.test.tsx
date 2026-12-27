// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AirlineLogo, resolveAirlineCode } from "./AirlineLogo";

afterEach(cleanup);

describe("AirlineLogo", () => {
  it("resolves carrier codes from flight numbers and aliases", () => {
    expect(resolveAirlineCode("6E2384")).toBe("6E");
    expect(resolveAirlineCode("6E 2384")).toBe("6E");
    expect(resolveAirlineCode("AKJ123")).toBe("QP");
    expect(resolveAirlineCode("IX1353")).toBe("IX");
    expect(resolveAirlineCode("BZ*")).toBe("BZ");
  });

  it("renders bundled logo tiles with contrast-matched surface and falls back to code", () => {
    const { container } = render(
      <>
        <AirlineLogo flightNumberOrCode="6E2384" />
        <AirlineLogo flightNumberOrCode="AI9533" />
        <AirlineLogo flightNumberOrCode="IX1353" />
        <AirlineLogo flightNumberOrCode="AKJ101" />
        <AirlineLogo flightNumberOrCode="ZZ999" />
      </>,
    );

    const tiles = container.querySelectorAll(".airline-logo");
    expect(tiles).toHaveLength(5);
    expect(tiles[0].className).toContain("airline-logo--light");
    expect(tiles[1].className).toContain("airline-logo--dark");
    expect(tiles[2].className).toContain("airline-logo--light");
    expect(tiles[3].querySelector("img")).toBeTruthy();
    expect(tiles[4].className).toContain("airline-logo--fallback");
    expect(screen.getByText("ZZ")).toBeTruthy();
  });
});
