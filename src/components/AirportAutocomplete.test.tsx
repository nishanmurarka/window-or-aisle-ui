// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Airport } from "@/types/travel";
import { formatAirportDisplay } from "@/features/travel/airportSearch";
import { AirportAutocomplete } from "./AirportAutocomplete";

afterEach(cleanup);

const AIRPORTS: Airport[] = [
  {
    id: 1,
    iataCode: "BLR",
    name: "Kempegowda International Airport",
    city: "Bengaluru",
    countryCode: "IN",
  },
  {
    id: 2,
    iataCode: "BOM",
    name: "Chhatrapati Shivaji Maharaj International Airport",
    city: "Mumbai",
    countryCode: "IN",
  },
  {
    id: 3,
    iataCode: "DEL",
    name: "Indira Gandhi International Airport",
    city: "Delhi",
    countryCode: "IN",
  },
];

function StatefulHarness({
  airports = AIRPORTS,
  isLoading = false,
  isError = false,
  onRetry,
  excludeIataCode,
}: {
  airports?: Airport[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  excludeIataCode?: string;
}) {
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<Airport | null>(null);

  return (
    <div>
      <AirportAutocomplete
        label="Origin airport"
        inputValue={text}
        selectedAirport={selected}
        airports={airports}
        isLoading={isLoading}
        isError={isError}
        onRetry={onRetry}
        excludeIataCode={excludeIataCode}
        onInputChange={setText}
        onSelect={(airport) => {
          setSelected(airport);
          setText(formatAirportDisplay(airport));
        }}
        onClearSelection={() => setSelected(null)}
      />
      <output data-testid="selected-code">{selected?.iataCode ?? "NONE"}</output>
      <button type="button">Outside</button>
    </div>
  );
}

describe("AirportAutocomplete", () => {
  it("shows suggestions after 2 characters with city, country, name, and IATA", () => {
    render(<StatefulHarness />);
    const input = screen.getByRole("combobox", { name: "Origin airport" });

    fireEvent.change(input, { target: { value: "b" } });
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.change(input, { target: { value: "bang" } });
    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(screen.getByText("Bengaluru, IN")).toBeTruthy();
    expect(screen.getByText("Kempegowda International Airport")).toBeTruthy();
    expect(screen.getByText("BLR")).toBeTruthy();
  });

  it("supports keyboard selection and clears selection when input is modified", () => {
    render(<StatefulHarness />);
    const input = screen.getByRole("combobox", { name: "Origin airport" });

    fireEvent.change(input, { target: { value: "de" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.getByTestId("selected-code").textContent).toBe("DEL");
    expect((input as HTMLInputElement).value).toBe("Delhi (DEL)");

    // Editing the displayed string clears the stored airport object
    fireEvent.change(input, { target: { value: "Delhi (DE" } });
    expect(screen.getByTestId("selected-code").textContent).toBe("NONE");
  });

  it("handles click-outside dismissal and Escape", () => {
    render(<StatefulHarness />);
    const input = screen.getByRole("combobox", { name: "Origin airport" });

    fireEvent.change(input, { target: { value: "mu" } });
    expect(screen.getByRole("listbox")).toBeTruthy();

    fireEvent.mouseDown(screen.getByRole("button", { name: "Outside" }));
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.focus(input);
    expect(screen.getByRole("listbox")).toBeTruthy();

    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("renders loading, error with retry, no-results, and duplicate-airport notice", () => {
    const onRetry = vi.fn();
    const { rerender } = render(<StatefulHarness isLoading />);
    const input = screen.getByRole("combobox", { name: "Origin airport" });

    fireEvent.change(input, { target: { value: "bl" } });
    expect(screen.getByText("Loading airports…")).toBeTruthy();

    rerender(<StatefulHarness isError onRetry={onRetry} />);
    expect(screen.getByText("Couldn't load airports.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(<StatefulHarness />);
    fireEvent.change(input, { target: { value: "zzzz" } });
    expect(screen.getByText("No matching airports found.")).toBeTruthy();

    rerender(<StatefulHarness excludeIataCode="BLR" />);
    fireEvent.change(input, { target: { value: "blr" } });
    expect(
      screen.getByText("Choose a different airport from the other field."),
    ).toBeTruthy();
  });
});
