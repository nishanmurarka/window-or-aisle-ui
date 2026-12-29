import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-error";
import { SESSION_EXPIRED_EVENT } from "@/lib/http";
import { queryKeys } from "@/lib/query-client";
import {
  getConversation,
  getConversationMessages,
  getUnreadSummary,
  listConversations,
  sendMessage,
} from "./api";
import { chatSocketManager } from "./chatSocketManager";
import {
  CHAT_PAGE_LIMIT,
  MAX_CATCHUP_PAGES,
  compareSequence,
  computeContiguousSequence,
  describeChatError,
  isChatDisabledError,
  isNotFoundError,
  isPermanentChatError,
  mergeConversations,
  mergeMessages,
  parseSequence,
  totalUnreadBadge,
  type ChatConversation,
  type ChatFolder,
  type ChatInboxCache,
  type ChatInboxFilter,
  type ChatMessagesCache,
  type ChatRealtimeStatus,
  type ChatUnreadSummary,
  type PendingMessageSend,
} from "./types";

interface ChatContextValue {
  userId: string;
  realtimeStatus: ChatRealtimeStatus;
  chatDisabled: boolean;
  isOffline: boolean;
  unreadSummary: ChatUnreadSummary | undefined;
  unreadBadgeLabel: string | null;
  unreadBadgeCount: bigint;
  setActiveConversationId: (id: string | null) => void;
  setActiveInboxFilter: (filter: ChatInboxFilter | null) => void;
  reconcileNow: (reason?: string) => void;
  retryRealtime: () => void;
  getDraft: (conversationId: string) => string;
  setDraft: (conversationId: string, value: string) => void;
  getPendingSends: (conversationId: string) => PendingMessageSend[];
  sendWithRetry: (
    conversationId: string,
    text: string,
    existingClientMessageId?: string,
  ) => Promise<{ ok: boolean; error?: string; conversation?: ChatConversation }>;
  dismissPendingSend: (conversationId: string, clientMessageId: string) => void;
  mergeConfirmedSent: (conversation: ChatConversation, message?: ChatMessagesCache["items"][number]) => void;
  evictConversation: (conversationId: string) => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

function filterToApiParam(filter: ChatInboxFilter): ChatFolder | undefined {
  return filter === "OPEN" ? undefined : filter;
}

export function ChatProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [realtimeStatus, setRealtimeStatus] = useState<ChatRealtimeStatus>(
    chatSocketManager.getStatus(),
  );
  const [chatDisabled, setChatDisabled] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine === false : false,
  );
  const [draftsVersion, setDraftsVersion] = useState(0);
  const [pendingVersion, setPendingVersion] = useState(0);

  const sessionVersionRef = useRef(0);
  const activeConversationRef = useRef<string | null>(null);
  const activeInboxFilterRef = useRef<ChatInboxFilter | null>(null);
  const draftsRef = useRef(new Map<string, string>());
  const pendingRef = useRef(new Map<string, PendingMessageSend[]>());
  const inFlightKeysRef = useRef(new Set<string>());

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Reset all in-memory drafts/pending sends and cancel queries when user changes or logs out.
  useEffect(() => {
    sessionVersionRef.current += 1;
    draftsRef.current.clear();
    pendingRef.current.clear();
    inFlightKeysRef.current.clear();
    setChatDisabled(false);
    setDraftsVersion((v) => v + 1);
    setPendingVersion((v) => v + 1);
    return () => {
      sessionVersionRef.current += 1;
      void queryClient.cancelQueries({ queryKey: queryKeys.chatRoot(userId) });
    };
  }, [queryClient, userId]);

  useEffect(() => {
    const handleExpired = () => {
      sessionVersionRef.current += 1;
      draftsRef.current.clear();
      pendingRef.current.clear();
      inFlightKeysRef.current.clear();
      chatSocketManager.stop();
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired);
  }, []);

  const unreadQuery = useQuery({
    queryKey: queryKeys.chatUnread(userId),
    queryFn: async ({ signal }) => {
      try {
        const summary = await getUnreadSummary(signal);
        setChatDisabled(false);
        return summary;
      } catch (error) {
        if (isChatDisabledError(error)) {
          setChatDisabled(true);
          chatSocketManager.markChatDisabled();
        }
        throw error;
      }
    },
    staleTime: 30_000,
    retry: false,
  });

  const evictConversation = useCallback(
    (conversationId: string) => {
      queryClient.removeQueries({
        queryKey: queryKeys.chatConversation(userId, conversationId),
      });
      queryClient.removeQueries({
        queryKey: queryKeys.chatMessages(userId, conversationId),
      });
      for (const filter of ["OPEN", "INCOMING", "OUTGOING", "ACTIVE", "HISTORY"] as const) {
        queryClient.setQueryData<ChatInboxCache>(
          queryKeys.chatInbox(userId, filter),
          (prev) =>
            prev
              ? { ...prev, items: prev.items.filter((item) => item.id !== conversationId) }
              : prev,
        );
      }
      pendingRef.current.delete(conversationId);
      setPendingVersion((v) => v + 1);
    },
    [queryClient, userId],
  );

  const mergeConfirmedSent = useCallback(
    (conversation: ChatConversation, message?: ChatMessagesCache["items"][number]) => {
      queryClient.setQueryData(
        queryKeys.chatConversation(userId, conversation.id),
        conversation,
      );
      if (message) {
        queryClient.setQueryData<ChatMessagesCache>(
          queryKeys.chatMessages(userId, conversation.id),
          (prev) => {
            const merged = mergeMessages(prev?.items ?? [], [message]);
            const { contiguous, hasGap } = computeContiguousSequence(
              prev?.contiguousSequence ?? "0",
              merged,
            );
            const nextLatest =
              compareSequence(conversation.latestSequence, prev?.latestSequence ?? "0") >= 0
                ? conversation.latestSequence
                : (prev?.latestSequence ?? conversation.latestSequence);
            return {
              items: merged,
              hasOlder: prev?.hasOlder ?? false,
              oldestCursor: prev?.oldestCursor ?? (merged[0]?.sequence ?? null),
              latestSequence: nextLatest,
              contiguousSequence: contiguous,
              hasGap,
            };
          },
        );
      }
      for (const filter of ["OPEN", "ACTIVE", "OUTGOING", "INCOMING"] as const) {
        queryClient.setQueryData<ChatInboxCache>(
          queryKeys.chatInbox(userId, filter),
          (prev) => {
            if (!prev) return prev;
            const belongs =
              filter === "OPEN"
                ? conversation.effectiveStatus !== "UNAVAILABLE"
                : filter === "ACTIVE"
                  ? conversation.effectiveStatus === "ACTIVE"
                  : filter === "OUTGOING"
                    ? conversation.effectiveStatus === "PENDING" && !conversation.canReply
                    : conversation.effectiveStatus === "PENDING" && conversation.canReply;
            if (!belongs) {
              return { ...prev, items: prev.items.filter((i) => i.id !== conversation.id) };
            }
            return {
              ...prev,
              items: mergeConversations(prev.items, [conversation]),
            };
          },
        );
      }
    },
    [queryClient, userId],
  );

  const runReconciliation = useCallback(
    async (targetUserId: string) => {
      const startVersion = sessionVersionRef.current;
      const isCurrent = () =>
        sessionVersionRef.current === startVersion && targetUserId === userId;

      try {
        const summary = await getUnreadSummary();
        if (!isCurrent()) return;
        setChatDisabled(false);
        queryClient.setQueryData(queryKeys.chatUnread(targetUserId), summary);
      } catch (error) {
        if (!isCurrent()) return;
        if (isChatDisabledError(error)) {
          setChatDisabled(true);
          chatSocketManager.markChatDisabled();
          return;
        }
        // Keep cached UI intact on transient REST errors.
      }

      const activeFilter = activeInboxFilterRef.current;
      if (activeFilter) {
        try {
          const head = await listConversations({
            filter: filterToApiParam(activeFilter),
            limit: CHAT_PAGE_LIMIT,
          });
          if (!isCurrent()) return;
          queryClient.setQueryData<ChatInboxCache>(
            queryKeys.chatInbox(targetUserId, activeFilter),
            (prev) => {
              if (!prev || prev.items.length === 0) {
                return head;
              }
              return {
                items: mergeConversations(prev.items, head.items),
                hasMore: prev.hasMore || head.hasMore,
                nextCursor: prev.nextCursor ?? head.nextCursor,
              };
            },
          );
        } catch (error) {
          if (!isCurrent()) return;
          if (isChatDisabledError(error)) {
            setChatDisabled(true);
            chatSocketManager.markChatDisabled();
            return;
          }
        }
      }

      const convId = activeConversationRef.current;
      if (convId) {
        try {
          const detail = await getConversation(convId);
          if (!isCurrent()) return;
          queryClient.setQueryData(
            queryKeys.chatConversation(targetUserId, convId),
            detail,
          );

          const cached = queryClient.getQueryData<ChatMessagesCache>(
            queryKeys.chatMessages(targetUserId, convId),
          );
          if (!cached || cached.hasGap || parseSequence(cached.contiguousSequence) === 0n) {
            const latest = await getConversationMessages(convId, { limit: CHAT_PAGE_LIMIT });
            if (!isCurrent()) return;
            const ascending = mergeMessages([], latest.messages.items);
            const { contiguous, hasGap } = computeContiguousSequence(
              cached?.contiguousSequence ?? "0",
              ascending,
              true,
            );
            queryClient.setQueryData<ChatMessagesCache>(
              queryKeys.chatMessages(targetUserId, convId),
              {
                items: cached ? mergeMessages(cached.items, ascending) : ascending,
                hasOlder: cached ? cached.hasOlder : latest.messages.hasMore,
                oldestCursor: cached?.oldestCursor ?? latest.messages.nextCursor,
                latestSequence: latest.latestSequence,
                contiguousSequence: contiguous,
                hasGap,
              },
            );
          } else if (compareSequence(detail.latestSequence, cached.contiguousSequence) > 0) {
            let cursor = cached.contiguousSequence;
            let merged = cached.items;
            let latestSeq = detail.latestSequence;
            for (let page = 0; page < MAX_CATCHUP_PAGES; page += 1) {
              const delta = await getConversationMessages(convId, {
                afterSequence: cursor,
                limit: 100,
              });
              if (!isCurrent()) return;
              latestSeq = delta.latestSequence;
              if (delta.messages.items.length === 0) break;
              merged = mergeMessages(merged, delta.messages.items);
              const step = computeContiguousSequence(cursor, merged);
              if (step.hasGap) {
                // Gap detected: reset cleanly from the latest page on next reconcile.
                queryClient.setQueryData<ChatMessagesCache>(
                  queryKeys.chatMessages(targetUserId, convId),
                  {
                    items: merged,
                    hasOlder: cached.hasOlder,
                    oldestCursor: cached.oldestCursor,
                    latestSequence: latestSeq,
                    contiguousSequence: step.contiguous,
                    hasGap: true,
                  },
                );
                break;
              }
              cursor = step.contiguous;
              if (!delta.messages.hasMore) break;
            }
            if (!isCurrent()) return;
            const finalStep = computeContiguousSequence(cached.contiguousSequence, merged);
            queryClient.setQueryData<ChatMessagesCache>(
              queryKeys.chatMessages(targetUserId, convId),
              {
                items: merged,
                hasOlder: cached.hasOlder,
                oldestCursor: cached.oldestCursor,
                latestSequence: latestSeq,
                contiguousSequence: finalStep.contiguous,
                hasGap: finalStep.hasGap,
              },
            );
          }
        } catch (error) {
          if (!isCurrent()) return;
          if (isNotFoundError(error)) {
            evictConversation(convId);
          } else if (isChatDisabledError(error)) {
            setChatDisabled(true);
            chatSocketManager.markChatDisabled();
          }
        }
      }
    },
    [evictConversation, queryClient, userId],
  );

  useEffect(() => {
    chatSocketManager.setReconcileHandler(runReconciliation);
    const unsubStatus = chatSocketManager.subscribeStatus(setRealtimeStatus);
    const release = chatSocketManager.acquire(userId);
    return () => {
      unsubStatus();
      release();
    };
  }, [runReconciliation, userId]);

  const setActiveConversationId = useCallback((id: string | null) => {
    activeConversationRef.current = id;
  }, []);

  const setActiveInboxFilter = useCallback((filter: ChatInboxFilter | null) => {
    activeInboxFilterRef.current = filter;
  }, []);

  const reconcileNow = useCallback((reason = "manual") => {
    chatSocketManager.requestReconcile(reason);
  }, []);

  const retryRealtime = useCallback(() => {
    setChatDisabled(false);
    chatSocketManager.clearDisabledAndRetry();
  }, []);

  const getDraft = useCallback(
    (conversationId: string) => {
      void draftsVersion;
      return draftsRef.current.get(conversationId) ?? "";
    },
    [draftsVersion],
  );

  const setDraft = useCallback((conversationId: string, value: string) => {
    if (value) {
      draftsRef.current.set(conversationId, value);
    } else {
      draftsRef.current.delete(conversationId);
    }
    setDraftsVersion((v) => v + 1);
  }, []);

  const updatePendingList = useCallback(
    (conversationId: string, updater: (prev: PendingMessageSend[]) => PendingMessageSend[]) => {
      const next = updater(pendingRef.current.get(conversationId) ?? []);
      if (next.length === 0) {
        pendingRef.current.delete(conversationId);
      } else {
        pendingRef.current.set(conversationId, next);
      }
      setPendingVersion((v) => v + 1);
    },
    [],
  );

  const getPendingSends = useCallback(
    (conversationId: string) => {
      void pendingVersion;
      return pendingRef.current.get(conversationId) ?? [];
    },
    [pendingVersion],
  );

  const dismissPendingSend = useCallback(
    (conversationId: string, clientMessageId: string) => {
      updatePendingList(conversationId, (prev) =>
        prev.filter((item) => item.clientMessageId !== clientMessageId),
      );
    },
    [updatePendingList],
  );

  const sendWithRetry = useCallback(
    async (
      conversationId: string,
      text: string,
      existingClientMessageId?: string,
    ): Promise<{ ok: boolean; error?: string; conversation?: ChatConversation }> => {
      const clientMessageId = existingClientMessageId ?? crypto.randomUUID();
      if (inFlightKeysRef.current.has(clientMessageId)) {
        return { ok: false };
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        updatePendingList(conversationId, (prev) => {
          const exists = prev.some((p) => p.clientMessageId === clientMessageId);
          const item: PendingMessageSend = {
            clientMessageId,
            text,
            createdAt: new Date().toISOString(),
            status: "retryable",
            errorMessage: "You're offline. Retry when reconnected.",
          };
          return exists
            ? prev.map((p) => (p.clientMessageId === clientMessageId ? item : p))
            : [...prev, item];
        });
        return { ok: false, error: "You're offline. Retry when reconnected." };
      }

      const startVersion = sessionVersionRef.current;
      inFlightKeysRef.current.add(clientMessageId);
      updatePendingList(conversationId, (prev) => {
        const nextItem: PendingMessageSend = {
          clientMessageId,
          text,
          createdAt:
            prev.find((p) => p.clientMessageId === clientMessageId)?.createdAt ??
            new Date().toISOString(),
          status: "pending",
        };
        return prev.some((p) => p.clientMessageId === clientMessageId)
          ? prev.map((p) => (p.clientMessageId === clientMessageId ? nextItem : p))
          : [...prev, nextItem];
      });

      try {
        const sent = await sendMessage(conversationId, { clientMessageId, text });
        if (sessionVersionRef.current !== startVersion) {
          return { ok: false };
        }
        updatePendingList(conversationId, (prev) =>
          prev.filter((p) => p.clientMessageId !== clientMessageId),
        );
        mergeConfirmedSent(sent.conversation, sent.message);
        void queryClient.invalidateQueries({ queryKey: queryKeys.chatUnread(userId) });
        chatSocketManager.notifyLocalChange();
        return { ok: true, conversation: sent.conversation };
      } catch (error) {
        if (sessionVersionRef.current !== startVersion) {
          return { ok: false };
        }
        if (isChatDisabledError(error)) {
          setChatDisabled(true);
          chatSocketManager.markChatDisabled();
        }
        if (isNotFoundError(error)) {
          evictConversation(conversationId);
        }
        const message = describeChatError(error);
        const permanent = isPermanentChatError(error);
        const retryAfterMs =
          error instanceof ApiError && error.retryAfterSeconds
            ? Date.now() + error.retryAfterSeconds * 1000
            : undefined;
        updatePendingList(conversationId, (prev) =>
          prev.map((p) =>
            p.clientMessageId === clientMessageId
              ? {
                  ...p,
                  status: permanent ? "failed" : "retryable",
                  errorMessage: message,
                  retryAfterMs,
                }
              : p,
          ),
        );
        if (error instanceof ApiError && error.status === 409) {
          chatSocketManager.requestReconcile("send-conflict");
        }
        return { ok: false, error: message };
      } finally {
        inFlightKeysRef.current.delete(clientMessageId);
      }
    },
    [evictConversation, mergeConfirmedSent, queryClient, updatePendingList, userId],
  );

  const badge = useMemo(() => totalUnreadBadge(unreadQuery.data), [unreadQuery.data]);

  const value = useMemo<ChatContextValue>(
    () => ({
      userId,
      realtimeStatus,
      chatDisabled,
      isOffline,
      unreadSummary: unreadQuery.data,
      unreadBadgeLabel: badge.label,
      unreadBadgeCount: badge.raw,
      setActiveConversationId,
      setActiveInboxFilter,
      reconcileNow,
      retryRealtime,
      getDraft,
      setDraft,
      getPendingSends,
      sendWithRetry,
      dismissPendingSend,
      mergeConfirmedSent,
      evictConversation,
    }),
    [
      badge.label,
      badge.raw,
      chatDisabled,
      dismissPendingSend,
      evictConversation,
      getDraft,
      getPendingSends,
      isOffline,
      mergeConfirmedSent,
      realtimeStatus,
      reconcileNow,
      retryRealtime,
      sendWithRetry,
      setActiveConversationId,
      setActiveInboxFilter,
      setDraft,
      unreadQuery.data,
      userId,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat(): ChatContextValue {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error("useChat must be used within ChatProvider.");
  }
  return ctx;
}

export function useOptionalChat(): ChatContextValue | null {
  return useContext(ChatContext);
}
