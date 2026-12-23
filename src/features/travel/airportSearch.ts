import type { Airport } from "@/types/travel";

export const MIN_AIRPORT_QUERY_LENGTH = 2;
export const MAX_AIRPORT_SUGGESTIONS = 10;

const CITY_ALIASES: Record<string, readonly string[]> = {
  // India
  bangalore: ["BLR"],
  bengaluru: ["BLR"],
  bombay: ["BOM"],
  mumbai: ["BOM"],
  calcutta: ["CCU"],
  kolkata: ["CCU"],
  madras: ["MAA"],
  chennai: ["MAA"],
  cochin: ["COK"],
  kochi: ["COK"],
  trivandrum: ["TRV"],
  thiruvananthapuram: ["TRV"],
  banaras: ["VNS"],
  benares: ["VNS"],
  varanasi: ["VNS"],
  poona: ["PNQ"],
  pune: ["PNQ"],
  baroda: ["BDQ"],
  vadodara: ["BDQ"],
  vizag: ["VTZ"],
  visakhapatnam: ["VTZ"],
  calicut: ["CCJ"],
  kozhikode: ["CCJ"],
  gauhati: ["GAU"],
  guwahati: ["GAU"],
  mangalore: ["IXE"],
  mangaluru: ["IXE"],
  "new delhi": ["DEL"],
  delhi: ["DEL"],
  ncr: ["DEL"],
  goa: ["GOI", "GOX"],
  // Global hubs
  london: ["LHR", "LGW", "STN", "LTN", "LCY"],
  "new york": ["JFK", "LGA", "EWR"],
  nyc: ["JFK", "LGA", "EWR"],
  "los angeles": ["LAX"],
  lax: ["LAX"],
  "san francisco": ["SFO"],
  sf: ["SFO"],
  chicago: ["ORD", "MDW"],
  washington: ["IAD", "DCA", "BWI"],
  toronto: ["YYZ", "YTZ"],
  montreal: ["YUL"],
  paris: ["CDG", "ORY"],
  dubai: ["DXB", "DWC"],
  singapore: ["SIN"],
  bangkok: ["BKK", "DMK"],
  tokyo: ["HND", "NRT"],
  seoul: ["ICN", "GMP"],
  beijing: ["PEK", "PKX"],
  peking: ["PEK", "PKX"],
  istanbul: ["IST", "SAW"],
  rome: ["FCO", "CIA"],
  milan: ["MXP", "LIN", "BGY"],
  moscow: ["SVO", "DME", "VKO", "ZIA"],
  "sao paulo": ["GRU", "CGH"],
  saigon: ["SGN"],
  "ho chi minh": ["SGN"],
  "st petersburg": ["LED"],
  leningrad: ["LED"],
};

const ALIAS_ENTRIES = Object.entries(CITY_ALIASES);

export function normalizeAirportQuery(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function formatAirportDisplay(airport: Airport): string {
  return `${airport.city} (${airport.iataCode})`;
}

function getAliasMatchRank(query: string): {
  exact: Set<string>;
  prefix: Set<string>;
} {
  const exact = new Set<string>();
  const prefix = new Set<string>();

  for (const [alias, codes] of ALIAS_ENTRIES) {
    if (alias === query) {
      for (const code of codes) exact.add(code);
    } else if (alias.startsWith(query)) {
      for (const code of codes) prefix.add(code);
    }
  }

  return { exact, prefix };
}

function hasWordPrefix(haystack: string, query: string): boolean {
  return haystack.split(/[\s\-/(),.]+/).some((word) => word.startsWith(query));
}

function computeRank(
  airport: Airport,
  query: string,
  aliasExact: Set<string>,
  aliasPrefix: Set<string>,
): number | null {
  const iata = normalizeAirportQuery(airport.iataCode);
  const city = normalizeAirportQuery(airport.city);
  const name = normalizeAirportQuery(airport.name);

  if (iata === query) return 0;
  if (iata.startsWith(query)) return 1;
  if (city === query || aliasExact.has(airport.iataCode.toUpperCase())) return 2;
  if (city.startsWith(query) || aliasPrefix.has(airport.iataCode.toUpperCase())) {
    return 3;
  }
  if (name.startsWith(query) || hasWordPrefix(city, query) || hasWordPrefix(name, query)) {
    return 4;
  }
  if (iata.includes(query) || city.includes(query) || name.includes(query)) {
    return 5;
  }

  return null;
}

export interface SearchAirportsOptions {
  excludeIataCode?: string;
  limit?: number;
}

export function searchAirports(
  airports: Airport[],
  rawQuery: string,
  options: SearchAirportsOptions = {},
): Airport[] {
  const query = normalizeAirportQuery(rawQuery);
  if (query.length < MIN_AIRPORT_QUERY_LENGTH) {
    return [];
  }

  const excluded = options.excludeIataCode?.trim().toUpperCase();
  const limit = options.limit ?? MAX_AIRPORT_SUGGESTIONS;
  const { exact: aliasExact, prefix: aliasPrefix } = getAliasMatchRank(query);

  const scored: { airport: Airport; rank: number }[] = [];

  for (const airport of airports) {
    if (excluded && airport.iataCode.toUpperCase() === excluded) {
      continue;
    }

    const rank = computeRank(airport, query, aliasExact, aliasPrefix);
    if (rank !== null) {
      scored.push({ airport, rank });
    }
  }

  scored.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    const cityCompare = a.airport.city.localeCompare(b.airport.city);
    if (cityCompare !== 0) return cityCompare;
    return a.airport.iataCode.localeCompare(b.airport.iataCode);
  });

  return scored.slice(0, limit).map((entry) => entry.airport);
}
