import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-client";
import { AIRPORTS_STALE_TIME_MS, fetchAirports } from "./api";

export function useAirports() {
  return useQuery({
    queryKey: queryKeys.airports,
    queryFn: fetchAirports,
    staleTime: AIRPORTS_STALE_TIME_MS,
    gcTime: Infinity,
  });
}
