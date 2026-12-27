import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SESSION_EXPIRED_EVENT } from "@/lib/http";
import { queryKeys } from "@/lib/query-client";
import { fetchCurrentUser, logoutSession } from "./api";

export function useAuth() {
  const queryClient = useQueryClient();
  const lastUserIdRef = useRef<string | null>(null);

  const userQuery = useQuery({
    queryKey: queryKeys.currentUser,
    queryFn: fetchCurrentUser,
    staleTime: 60_000,
    retry: false,
  });

  // Clear private trip and discovery caches whenever the authenticated account switches or signs out.
  useEffect(() => {
    const nextUserId = userQuery.data?.id ?? null;
    if (lastUserIdRef.current && lastUserIdRef.current !== nextUserId) {
      queryClient.removeQueries({ queryKey: queryKeys.myTrips(lastUserIdRef.current) });
      queryClient.removeQueries({
        queryKey: queryKeys.travellersRoot(lastUserIdRef.current),
      });
      queryClient.removeQueries({
        queryKey: queryKeys.profileSnapshot(lastUserIdRef.current),
      });
    }
    lastUserIdRef.current = nextUserId;
  }, [queryClient, userQuery.data?.id]);

  useEffect(() => {
    const handleExpired = () => {
      queryClient.clear();
      queryClient.setQueryData(queryKeys.currentUser, null);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired);
  }, [queryClient]);

  const logoutMutation = useMutation({
    mutationFn: logoutSession,
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(queryKeys.currentUser, null);
    },
  });

  return {
    user: userQuery.data ?? null,
    isPending: userQuery.isPending,
    isError: userQuery.isError,
    error: userQuery.error,
    refetch: userQuery.refetch,
    signOut: () => logoutMutation.mutate(),
    signingOut: logoutMutation.isPending,
    logoutError: logoutMutation.error,
  };
}
