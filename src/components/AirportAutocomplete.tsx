import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type { Airport } from "@/types/travel";
import {
  MIN_AIRPORT_QUERY_LENGTH,
  formatAirportDisplay,
  normalizeAirportQuery,
  searchAirports,
} from "@/features/travel/airportSearch";
import { Icon, type IconName } from "./Icon";

export interface AirportAutocompleteProps {
  label: string;
  hideLabel?: boolean;
  icon?: IconName;
  placeholder?: string;
  inputValue: string;
  selectedAirport: Airport | null;
  airports: Airport[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  excludeIataCode?: string;
  disabled?: boolean;
  required?: boolean;
  onInputChange: (nextValue: string) => void;
  onSelect: (airport: Airport) => void;
  onClearSelection: () => void;
}

export function AirportAutocomplete({
  label,
  hideLabel = false,
  icon = "takeoff",
  placeholder,
  inputValue,
  selectedAirport,
  airports,
  isLoading = false,
  isError = false,
  onRetry,
  excludeIataCode,
  disabled = false,
  required = false,
  onInputChange,
  onSelect,
  onClearSelection,
}: AirportAutocompleteProps) {
  const inputId = useId();
  const listboxId = `${inputId}-listbox`;
  const containerRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const normalizedQuery = normalizeAirportQuery(inputValue);
  const meetsMinLength = normalizedQuery.length >= MIN_AIRPORT_QUERY_LENGTH;

  const suggestions = useMemo(() => {
    if (!meetsMinLength || isLoading || isError) return [];
    return searchAirports(airports, inputValue, { excludeIataCode });
  }, [airports, excludeIataCode, inputValue, isError, isLoading, meetsMinLength]);

  // Detect whether the only match was filtered out because it equals the opposite airport
  const blockedDuplicate = useMemo(() => {
    if (!excludeIataCode || !meetsMinLength || isLoading || isError || suggestions.length > 0) {
      return false;
    }
    const unfiltered = searchAirports(airports, inputValue);
    return unfiltered.some(
      (airport) => airport.iataCode.toUpperCase() === excludeIataCode.toUpperCase(),
    );
  }, [airports, excludeIataCode, inputValue, isError, isLoading, meetsMinLength, suggestions.length]);

  const showPopover = isOpen && meetsMinLength && !selectedAirport && !disabled;

  useEffect(() => {
    if (!showPopover) {
      setActiveIndex(-1);
      return;
    }
    setActiveIndex(suggestions.length > 0 ? 0 : -1);
  }, [showPopover, suggestions]);

  useEffect(() => {
    if (activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView?.({ block: "nearest" });
    }
  }, [activeIndex]);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerOutside(event: MouseEvent | TouchEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerOutside);
    document.addEventListener("touchstart", handlePointerOutside, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handlePointerOutside);
      document.removeEventListener("touchstart", handlePointerOutside);
    };
  }, [isOpen]);

  function commitSelection(airport: Airport) {
    onSelect(airport);
    setIsOpen(false);
    setActiveIndex(-1);
  }

  function handleChange(nextValue: string) {
    onInputChange(nextValue);
    if (selectedAirport && nextValue !== formatAirportDisplay(selectedAirport)) {
      onClearSelection();
    }
    setIsOpen(true);
  }

  function handleClear() {
    onInputChange("");
    onClearSelection();
    setIsOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      if (showPopover) {
        event.preventDefault();
        setIsOpen(false);
        setActiveIndex(-1);
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen && meetsMinLength && !selectedAirport) {
        setIsOpen(true);
        return;
      }
      if (suggestions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen && meetsMinLength && !selectedAirport) {
        setIsOpen(true);
        return;
      }
      if (suggestions.length > 0) {
        setActiveIndex((prev) =>
          prev <= 0 ? suggestions.length - 1 : prev - 1,
        );
      }
      return;
    }

    if (event.key === "Enter" && showPopover && activeIndex >= 0) {
      const target = suggestions[activeIndex];
      if (target) {
        event.preventDefault();
        commitSelection(target);
      }
    }
  }

  const activeOptionId =
    showPopover && activeIndex >= 0 && suggestions[activeIndex]
      ? `${listboxId}-opt-${suggestions[activeIndex].id}`
      : undefined;

  return (
    <div className="field autocomplete" ref={containerRef}>
      <label
        className={hideLabel ? "field__label sr-only" : "field__label"}
        htmlFor={inputId}
      >
        {label}
      </label>

      <div className="field__control">
        <span className="field__icon" aria-hidden="true">
          <Icon name={icon} size={17} />
        </span>

        <input
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-expanded={showPopover}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          value={inputValue}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          className="field__input field__input--with-icon autocomplete__input"
          onFocus={() => {
            if (!selectedAirport && meetsMinLength) {
              setIsOpen(true);
            }
          }}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
        />

        {inputValue && !disabled && (
          <button
            type="button"
            className="autocomplete__clear"
            aria-label={`Clear ${label}`}
            onClick={handleClear}
          >
            <Icon name="close" size={14} />
          </button>
        )}
      </div>

      {showPopover && (
        <div className="autocomplete__popover">
          {isLoading ? (
            <div className="autocomplete__state" role="status">
              <span className="spinner" aria-hidden="true" />
              <span>Loading airports…</span>
            </div>
          ) : isError ? (
            <div className="autocomplete__state autocomplete__state--error" role="alert">
              <span>Couldn&apos;t load airports.</span>
              {onRetry && (
                <button
                  type="button"
                  className="autocomplete__retry"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onRetry}
                >
                  Retry
                </button>
              )}
            </div>
          ) : suggestions.length === 0 ? (
            <div className="autocomplete__state" role="status">
              <span>
                {blockedDuplicate
                  ? "Choose a different airport from the other field."
                  : "No matching airports found."}
              </span>
            </div>
          ) : (
            <ul
              id={listboxId}
              role="listbox"
              aria-label={`${label} suggestions`}
              className="autocomplete__list"
            >
              {suggestions.map((airport, index) => {
                const isActive = index === activeIndex;
                return (
                  <li key={airport.id} role="none">
                    <button
                      ref={(el) => {
                        optionRefs.current[index] = el;
                      }}
                      id={`${listboxId}-opt-${airport.id}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={
                        isActive
                          ? "autocomplete__option autocomplete__option--active"
                          : "autocomplete__option"
                      }
                      onMouseEnter={() => setActiveIndex(index)}
                      onPointerDown={(e) => {
                        // Keep focus from dismissing the popover before click fires on touch/mouse
                        e.preventDefault();
                      }}
                      onClick={() => commitSelection(airport)}
                    >
                      <span className="autocomplete__main">
                        <span className="autocomplete__city">
                          {airport.city}, {airport.countryCode}
                        </span>
                        <span className="autocomplete__name">{airport.name}</span>
                      </span>
                      <span className="autocomplete__code mono">
                        {airport.iataCode}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
