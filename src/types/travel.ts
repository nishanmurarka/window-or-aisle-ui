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
  | "DOCUMENT_MATCHED"
  | "REJECTED";

export type VerificationMethod = "BARCODE";

export type VerificationOutcome =
  | "DOCUMENT_MATCHED"
  | "REJECTED"
  | "INCONCLUSIVE";

export type ItineraryStatus = "ACTIVE" | "CANCELLED" | "COMPLETED";

export interface FlightIdentity {
  flightNumber: string;
  originAirport: string;
  destinationAirport: string;
  departureDate: string;
}

export interface VerifyItineraryResponse {
  itineraryId: number;
  flightId: number;
  flightNumber: string;
  departureDate: string;
  originAirport: string;
  destinationAirport: string;
  verificationStatus: VerificationStatus;
  verificationMethod?: VerificationMethod | null;
  itineraryStatus: ItineraryStatus;
  isVisible: boolean;
  verifiedAt?: string | null;
  alreadyRegistered: boolean;
  verificationOutcome: VerificationOutcome;
  reasonCode?: string | null;
  mismatchedFields?: string[] | null;
}

export interface ItineraryResponse {
  id: number;
  flightId: number;
  flightNumber: string;
  departureDate: string;
  originAirport: string;
  destinationAirport: string;
  departureAt?: string | null;
  arrivalAt?: string | null;
  verificationStatus: VerificationStatus;
  verificationMethod?: VerificationMethod | null;
  itineraryStatus: ItineraryStatus;
  isVisible: boolean;
  verifiedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  alreadyRegistered?: boolean;
}

export interface SavedTripRecord {
  itineraryId: number;
  flightId: number;
  flightNumber: string;
  departureDate: string;
  originAirport: string;
  destinationAirport: string;
  departureAt?: string | null;
  arrivalAt?: string | null;
  verificationStatus: VerificationStatus;
  verificationMethod?: VerificationMethod | null;
  itineraryStatus: ItineraryStatus;
  isVisible: boolean;
  verifiedAt?: string | null;
  lastOutcome?: VerificationOutcome;
  lastReasonCode?: string | null;
  lastMismatchedFields?: string[];
}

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

export interface LimitedTraveller {
  name: string;
  profession: string;
  age?: number | null;
}

export type TravellerView = Traveller | LimitedTraveller;

export interface TravellerDiscoveryResponse {
  travellers: TravellerView[];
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
