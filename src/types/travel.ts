export interface Traveller {
  userId: string;
  name: string;
  profession: string;
  interests: string[];
}

export interface TravellerSearchResults {
  travellers: Traveller[];
  page: number;
  hasNext: boolean;
}

export interface TripFormValues {
  originAirport: string;
  destinationAirport: string;
  airlineCode: string;
  departureAt: string;
  flightNumber: string;
}

export interface TripSearchPayload {
  originAirport: string;
  destinationAirport: string;
  airlineCode: string;
  departureAt: string;
  flightNumber?: string;
}
