import { QueryClient } from "@tanstack/react-query";

export const queryKeys = {
  currentUser: ["me"] as const,
  airports: ["airports"] as const,
  profileSnapshot: (userId: string) => ["profile-snapshot", userId] as const,
  sessionTrips: (userId: string) => ["session-trips", userId] as const,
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
