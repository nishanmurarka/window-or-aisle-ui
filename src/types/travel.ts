export interface Airport {
  id: number;
  iataCode: string;
  name: string;
  city: string;
  countryCode: string;
}

export type VerificationStatus =
  | "UNVERIFIED"
  | "PENDING"
  | "VERIFIED"
  | "REJECTED";

export interface Traveller {
  userId: string;
  name: string;
  profession: string;
  verificationStatus: VerificationStatus;
  age?: number | null;
  gender?: string | null;
  pictureUrl?: string | null;
  interests?: string[] | null;
}

export interface TravellerDiscoveryResponse {
  travellers: Traveller[];
  limit: number;
  hasNext: boolean;
  nextCursor: string | null;
}

export interface TravellerDiscoveryParams {
  flightNumber: string;
  departureDate: string;
  originAirport: string;
  destinationAirport: string;
  limit?: number;
  afterUserId?: string;
}

export type FlightSearchMode = "route" | "flight";

export interface FlightSearchFormValues {
  mode: FlightSearchMode;
  originAirport: string;
  destinationAirport: string;
  airlineCode: string;
  flightNumber: string;
  departureDate: string;
}

export type FlightSearchParams =
  | {
      mode: "route";
      originAirport: string;
      destinationAirport: string;
      departureDate: string;
    }
  | {
      mode: "flight";
      airlineCode: string;
      flightNumber: string;
      departureDate: string;
    };

export interface FlightSearchHeader {
  date?: string;
  title?: string;
  originAirport: string;
  originCity?: string;
  originName?: string;
  originTimeZone?: string;
  destinationAirport: string;
  destinationCity?: string;
  destinationName?: string;
  destinationTimeZone?: string;
}

export interface FlightOption {
  id: string;
  flightId?: string;
  originAirport: string;
  destinationAirport: string;
  airlineCode: string;
  displayAirlineCode: string;
  airlineName?: string;
  flightNumber: string;
  departureDate?: string;
  departureAt: string;
  departureTimeLabel: string;
  departureTimeAMPM?: string;
  arrivalTimeLabel?: string;
  arrivalTimeAMPM?: string;
  arrivesNextDay: boolean;
  durationLabel?: string;
  originTerminal?: string;
  destinationTerminal?: string;
  statusLabel?: string;
  aircraftName?: string;
  isCodeshare: boolean;
  operatedBy?: string;
  codeshareLabels: string[];
}

export interface FlightSearchResult {
  header?: FlightSearchHeader;
  flights: FlightOption[];
}

export interface TripSearchPayload {
  originAirport: string;
  destinationAirport: string;
  airlineCode: string;
  departureAt: string;
  flightNumber?: string;
}
