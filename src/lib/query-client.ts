import { QueryClient } from "@tanstack/react-query";
import type { FlightIdentity } from "@/types/travel";

export const queryKeys = {
  currentUser: ["me"] as const,
  airports: ["airports"] as const,
  profileSnapshot: (userId: string) => ["profile-snapshot", userId] as const,
  myTrips: (userId: string) => ["my-trips", userId] as const,
  travellersRoot: (userId: string) => ["travellers", userId] as const,
  travellersFlight: (userId: string, flight: FlightIdentity) =>
    [
      "travellers",
      userId,
      flight.originAirport.toUpperCase(),
      flight.destinationAirport.toUpperCase(),
      flight.flightNumber.toUpperCase(),
      flight.departureDate,
    ] as const,
  travellers: (
    userId: string,
    flight: FlightIdentity,
    scope: "preview" | "matched" | "closed",
  ) =>
    [
      "travellers",
      userId,
      flight.originAirport.toUpperCase(),
      flight.destinationAirport.toUpperCase(),
      flight.flightNumber.toUpperCase(),
      flight.departureDate,
      scope,
    ] as const,
  chatRoot: (userId: string) => ["chat", userId] as const,
  chatUnread: (userId: string) => ["chat", userId, "unread"] as const,
  chatInbox: (userId: string, filter: "OPEN" | "INCOMING" | "OUTGOING" | "ACTIVE" | "HISTORY") =>
    ["chat", userId, "inbox", filter] as const,
  chatConversation: (userId: string, conversationId: string) =>
    ["chat", userId, "conversation", conversationId] as const,
  chatMessages: (userId: string, conversationId: string) =>
    ["chat", userId, "messages", conversationId] as const,
  chatBlocks: (userId: string) => ["chat", userId, "blocks"] as const,
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
