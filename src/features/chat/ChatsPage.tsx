import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, EmptyState, Icon, Problem } from "@/components";
import { ApiError } from "@/lib/api-error";
import { queryKeys } from "@/lib/query-client";
import {
  blockUser,
  getConversation,
  getConversationMessages,
  ignoreConversation,
  listConversations,
  markConversationRead,
} from "./api";
import { BlockedUsersDialog, ConfirmActionDialog, ReportDialog } from "./ChatDialogs";
import { useChat } from "./ChatProvider";
import {
  CHAT_PAGE_LIMIT,
  MESSAGE_MAX_CODE_POINTS,
  compareSequence,
  computeContiguousSequence,
  countCodePoints,
  deriveConversationMode,
  describeChatError,
  formatChatTimestamp,
  isChatDisabledError,
  isNotFoundError,
  mergeConversations,
  mergeMessages,
  parseSequence,
  validateChatText,
  type ChatConversation,
  type ChatFolder,
  type ChatInboxCache,
  type ChatInboxFilter,
  type ChatMessage,
  type ChatMessagesCache,
} from "./types";

const INBOX_TABS: Array<{ id: ChatInboxFilter; label: string }> = [
  { id: "OPEN", label: "Active" },
  { id: "HISTORY", label: "Hidden" },
];

function parseInitialFilter(raw: string | null): ChatInboxFilter {
  return raw === "HISTORY" ? "HISTORY" : "OPEN";
}

function statusBadgeForConversation(conversation: ChatConversation): string | null {
  const mode = deriveConversationMode(conversation);
  if (mode === "incoming") return "Request";
  if (mode === "outgoing") return "Awaiting reply";
  if (mode === "history") return "Read-only";
  return null;
}

function realtimeNotice(
  status: string,
  isOffline: boolean,
  chatDisabled: boolean,
): { label: string; canRetry: boolean } | null {
  if (chatDisabled) {
    return { label: "Chat is currently unavailable.", canRetry: true };
  }
  if (isOffline || status === "offline") {
    return { label: "You're offline. Messages you've loaded stay visible.", canRetry: false };
  }
  if (status === "reconnecting") {
    return { label: "Reconnecting live updates…", canRetry: true };
  }
  if (status === "rest-only") {
    return { label: "Live updates paused. Refreshing automatically.", canRetry: true };
  }
  return null;
}

export function ChatsPage({ userId }: { userId: string }) {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const chat = useChat();

  const [filter, setFilter] = useState<ChatInboxFilter>(() =>
    parseInitialFilter(searchParams.get("filter")),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [loadingMoreInbox, setLoadingMoreInbox] = useState(false);
  const [inboxMoreError, setInboxMoreError] = useState<string | null>(null);
  const [blocksOpen, setBlocksOpen] = useState(false);

  const [confirmKind, setConfirmKind] = useState<"ignore" | "block" | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportMessage, setReportMessage] = useState<ChatMessage | null>(null);

  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState<string | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [showNewIndicator, setShowNewIndicator] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const restoreScrollRef = useRef<{ prevHeight: number; prevTop: number } | null>(null);
  const nearBottomRef = useRef(true);
  const lastSeqCountRef = useRef<string>("0");
  const lastReadSentRef = useRef<Map<string, string>>(new Map());
  const readTimerRef = useRef<number | null>(null);

  const {
    setActiveInboxFilter,
    setActiveConversationId,
    evictConversation,
    getPendingSends,
    getDraft,
    setDraft,
    sendWithRetry,
    dismissPendingSend,
    retryRealtime,
    chatDisabled,
    isOffline,
    realtimeStatus,
  } = chat;

  useEffect(() => {
    const paramFilter = searchParams.get("filter");
    if (paramFilter) {
      setFilter(parseInitialFilter(paramFilter));
    }
  }, [searchParams]);

  useEffect(() => {
    setActiveInboxFilter(filter);
    return () => setActiveInboxFilter(null);
  }, [setActiveInboxFilter, filter]);

  useEffect(() => {
    setActiveConversationId(conversationId ?? null);
    setComposerError(null);
    setOlderError(null);
    setShowNewIndicator(false);
    lastSeqCountRef.current = "0";
    nearBottomRef.current = true;
    return () => {
      setActiveConversationId(null);
      if (readTimerRef.current !== null) {
        window.clearTimeout(readTimerRef.current);
        readTimerRef.current = null;
      }
    };
  }, [setActiveConversationId, conversationId]);

  const apiFilter: ChatFolder | undefined = filter === "OPEN" ? undefined : filter;

  const inboxQuery = useQuery<ChatInboxCache>({
    queryKey: queryKeys.chatInbox(userId, filter),
    queryFn: async ({ signal }) => {
      try {
        return await listConversations({ filter: apiFilter, limit: CHAT_PAGE_LIMIT }, signal);
      } catch (err) {
        if (err instanceof ApiError && err.code === "INVALID_CURSOR") {
          return listConversations({ filter: apiFilter, limit: CHAT_PAGE_LIMIT }, signal);
        }
        throw err;
      }
    },
    staleTime: 15_000,
    retry: false,
  });

  const detailQuery = useQuery<ChatConversation>({
    queryKey: queryKeys.chatConversation(userId, conversationId ?? "__none__"),
    enabled: Boolean(conversationId),
    queryFn: async ({ signal }) => {
      return getConversation(conversationId!, signal);
    },
    staleTime: 10_000,
    retry: false,
  });

  const messagesQuery = useQuery<ChatMessagesCache>({
    queryKey: queryKeys.chatMessages(userId, conversationId ?? "__none__"),
    enabled: Boolean(conversationId) && !isNotFoundError(detailQuery.error),
    queryFn: async ({ signal }) => {
      const history = await getConversationMessages(
        conversationId!,
        { limit: CHAT_PAGE_LIMIT },
        signal,
      );
      const ascending = mergeMessages([], history.messages.items);
      const { contiguous, hasGap } = computeContiguousSequence("0", ascending, true);
      return {
        items: ascending,
        hasOlder: history.messages.hasMore,
        oldestCursor: history.messages.nextCursor,
        latestSequence: history.latestSequence,
        contiguousSequence: contiguous,
        hasGap,
      };
    },
    staleTime: 10_000,
    retry: false,
  });

  // Safe eviction & redirect when conversation is purged or inaccessible (404).
  useEffect(() => {
    if (!conversationId) return;
    if (isNotFoundError(detailQuery.error) || isNotFoundError(messagesQuery.error)) {
      evictConversation(conversationId);
      setNotice("That conversation is no longer available.");
      navigate("/chats", { replace: true });
    }
  }, [evictConversation, conversationId, detailQuery.error, messagesQuery.error, navigate]);

  const activeConversation = detailQuery.data ?? null;
  const messageState = messagesQuery.data ?? null;
  const confirmedMessages = messageState?.items ?? [];
  const pendingSends = conversationId ? getPendingSends(conversationId) : [];
  const draft = conversationId ? getDraft(conversationId) : "";

  const mode = activeConversation ? deriveConversationMode(activeConversation) : null;
  const canCompose = Boolean(
    activeConversation &&
      (mode === "active" || mode === "incoming") &&
      !chatDisabled,
  );
  const draftCodePoints = countCodePoints(draft);
  const isDraftOverLimit = draftCodePoints > MESSAGE_MAX_CODE_POINTS;

  // Restore scroll anchor strictly after older messages prepend.
  useLayoutEffect(() => {
    const restore = restoreScrollRef.current;
    const container = scrollContainerRef.current;
    if (restore && container) {
      restoreScrollRef.current = null;
      container.scrollTop = restore.prevTop + (container.scrollHeight - restore.prevHeight);
    }
  }, [confirmedMessages.length]);

  // Smart auto-scroll for new messages when near bottom.
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || restoreScrollRef.current) return;
    const latestSeq = confirmedMessages[confirmedMessages.length - 1]?.sequence ?? "0";
    const changed = compareSequence(latestSeq, lastSeqCountRef.current) > 0;
    if (lastSeqCountRef.current === "0" && latestSeq !== "0") {
      container.scrollTop = container.scrollHeight;
      lastSeqCountRef.current = latestSeq;
      return;
    }
    if (changed) {
      lastSeqCountRef.current = latestSeq;
      if (nearBottomRef.current) {
        container.scrollTop = container.scrollHeight;
        setShowNewIndicator(false);
      } else {
        setShowNewIndicator(true);
      }
    }
  }, [confirmedMessages]);

  // Debounced monotonic read marker strictly for displayed messages in visible open conversation.
  useEffect(() => {
    if (!conversationId || !activeConversation || !messageState) return;
    if (activeConversation.effectiveStatus !== "ACTIVE" && activeConversation.effectiveStatus !== "PENDING") {
      return;
    }
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    const maxDisplayed = confirmedMessages[confirmedMessages.length - 1]?.sequence;
    if (!maxDisplayed || parseSequence(maxDisplayed) <= 0n) return;
    const target =
      messageState.hasGap && parseSequence(messageState.contiguousSequence) > 0n
        ? messageState.contiguousSequence
        : maxDisplayed;
    if (parseSequence(activeConversation.unreadCount) <= 0n) return;
    const alreadySent = lastReadSentRef.current.get(conversationId) ?? "0";
    if (compareSequence(target, alreadySent) <= 0) return;

    if (readTimerRef.current !== null) {
      window.clearTimeout(readTimerRef.current);
    }
    readTimerRef.current = window.setTimeout(() => {
      readTimerRef.current = null;
      lastReadSentRef.current.set(conversationId, target);
      void markConversationRead(conversationId, target)
        .then(() => {
          queryClient.setQueryData<ChatConversation>(
            queryKeys.chatConversation(userId, conversationId),
            (prev) => (prev ? { ...prev, unreadCount: "0" } : prev),
          );
          void queryClient.invalidateQueries({ queryKey: queryKeys.chatUnread(userId) });
          void queryClient.invalidateQueries({ queryKey: queryKeys.chatInbox(userId, filter) });
        })
        .catch(() => {
          lastReadSentRef.current.delete(conversationId);
        });
    }, 350);
  }, [activeConversation, confirmedMessages, conversationId, filter, messageState, queryClient, userId]);

  const handleLoadMoreInbox = useCallback(async () => {
    const current = inboxQuery.data;
    if (!current?.hasMore || !current.nextCursor || loadingMoreInbox) return;
    setLoadingMoreInbox(true);
    setInboxMoreError(null);
    try {
      const next = await listConversations({
        filter: apiFilter,
        cursor: current.nextCursor,
        limit: CHAT_PAGE_LIMIT,
      });
      queryClient.setQueryData<ChatInboxCache>(
        queryKeys.chatInbox(userId, filter),
        (prev) => ({
          items: mergeConversations(prev?.items ?? [], next.items),
          hasMore: next.hasMore,
          nextCursor: next.nextCursor,
        }),
      );
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVALID_CURSOR") {
        setInboxMoreError("List updated. Refreshing from the top.");
        void inboxQuery.refetch();
      } else {
        setInboxMoreError(describeChatError(err));
      }
    } finally {
      setLoadingMoreInbox(false);
    }
  }, [apiFilter, filter, inboxQuery, loadingMoreInbox, queryClient, userId]);

  const handleLoadOlderMessages = useCallback(async () => {
    if (!conversationId || !messageState?.hasOlder || !messageState.oldestCursor || loadingOlder) {
      return;
    }
    const container = scrollContainerRef.current;
    if (container) {
      restoreScrollRef.current = {
        prevHeight: container.scrollHeight,
        prevTop: container.scrollTop,
      };
    }
    setLoadingOlder(true);
    setOlderError(null);
    try {
      const older = await getConversationMessages(conversationId, {
        beforeSequence: messageState.oldestCursor,
        limit: CHAT_PAGE_LIMIT,
      });
      queryClient.setQueryData<ChatMessagesCache>(
        queryKeys.chatMessages(userId, conversationId),
        (prev) => {
          const merged = mergeMessages(prev?.items ?? [], older.messages.items);
          const { contiguous, hasGap } = computeContiguousSequence(
            prev?.contiguousSequence ?? "0",
            merged,
            true,
          );
          return {
            items: merged,
            hasOlder: older.messages.hasMore,
            oldestCursor: older.messages.nextCursor,
            latestSequence: older.latestSequence,
            contiguousSequence: contiguous,
            hasGap,
          };
        },
      );
    } catch (err) {
      restoreScrollRef.current = null;
      if (isNotFoundError(err)) {
        evictConversation(conversationId);
        setNotice("That conversation is no longer available.");
        navigate("/chats", { replace: true });
      } else {
        setOlderError(describeChatError(err));
      }
    } finally {
      setLoadingOlder(false);
    }
  }, [evictConversation, conversationId, loadingOlder, messageState, navigate, queryClient, userId]);

  async function handleSend(event?: FormEvent) {
    event?.preventDefault();
    if (!conversationId || !canCompose) return;
    if (isOffline) {
      setComposerError("You're offline. Your draft is safe here until you reconnect.");
      return;
    }
    const checked = validateChatText(draft, MESSAGE_MAX_CODE_POINTS);
    if (!checked.ok) {
      setComposerError(checked.error);
      return;
    }
    setComposerError(null);
    setDraft(conversationId, "");
    nearBottomRef.current = true;
    const result = await sendWithRetry(conversationId, checked.text);
    if (!result.ok && result.error) {
      setComposerError(result.error);
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  }

  async function handleConfirmAction() {
    if (!conversationId || !activeConversation || !confirmKind || confirmBusy) return;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      if (confirmKind === "ignore") {
        await ignoreConversation(conversationId);
        evictConversation(conversationId);
        void queryClient.invalidateQueries({ queryKey: queryKeys.chatUnread(userId) });
        void queryClient.invalidateQueries({ queryKey: queryKeys.chatInbox(userId, "HISTORY") });
        setConfirmKind(null);
        setNotice("Request ignored.");
        navigate("/chats", { replace: true });
      } else {
        await blockUser(activeConversation.peerId);
        void queryClient.invalidateQueries({ queryKey: queryKeys.chatRoot(userId) });
        void queryClient.invalidateQueries({ queryKey: queryKeys.travellersRoot(userId) });
        setConfirmKind(null);
        setNotice("Passenger blocked across your flights.");
        navigate("/chats", { replace: true });
      }
    } catch (err) {
      setConfirmError(describeChatError(err));
    } finally {
      setConfirmBusy(false);
    }
  }

  const connBanner = realtimeNotice(realtimeStatus, isOffline, chatDisabled);
  const disabledFromQuery = isChatDisabledError(inboxQuery.error) || isChatDisabledError(detailQuery.error);
  const inboxItems = inboxQuery.data?.items ?? [];

  const titleMeta = useMemo(() => {
    if (!activeConversation) return null;
    if (mode === "incoming") return "Pending request · Reply to unlock chat";
    if (mode === "outgoing") return "Awaiting reply · Chat unlocks when they respond";
    if (mode === "history") return "Read-only history";
    return `Flight ${activeConversation.flightNumber}`;
  }, [activeConversation, mode]);

  return (
    <section className="page-section page-section--tight chat-page-section">
      <div className="container">
        <div className={conversationId ? "chat-shell chat-shell--thread-open" : "chat-shell"}>
          <aside className="chat-sidebar" aria-label="Conversations">
            <div className="chat-sidebar__head">
              <div>
                <h1 className="chat-sidebar__title">Chats</h1>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setBlocksOpen(true)}
                aria-label="Manage blocked passengers"
              >
                <Icon name="ban" size={14} />
                <span>Blocked</span>
              </Button>
            </div>

            {connBanner && (
              <div className="chat-conn-banner" role="status" aria-live="polite">
                <span>{connBanner.label}</span>
                {connBanner.canRetry && (
                  <button type="button" className="chat-inline-link" onClick={retryRealtime}>
                    Retry
                  </button>
                )}
              </div>
            )}

            {notice && !conversationId && (
              <div className="alert alert--info chat-notice" role="status">
                <Icon name="info" size={15} />
                <span>{notice}</span>
                <button
                  type="button"
                  className="chat-notice__close"
                  aria-label="Dismiss notice"
                  onClick={() => setNotice(null)}
                >
                  <Icon name="close" size={14} />
                </button>
              </div>
            )}

            <div className="chat-tabs" role="tablist" aria-label="Conversation filters">
              {INBOX_TABS.map((tab) => {
                const selected = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={selected ? "chat-tab chat-tab--active" : "chat-tab"}
                    onClick={() => {
                      setFilter(tab.id);
                      setSearchParams(tab.id === "OPEN" ? {} : { filter: tab.id }, { replace: true });
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="chat-list-wrap">
              {disabledFromQuery || chatDisabled ? (
                <EmptyState
                  title="Chat is unavailable right now"
                  description="Your flights, trips, and traveller discovery still work normally."
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        retryRealtime();
                        void inboxQuery.refetch();
                      }}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : inboxQuery.isPending ? (
                <p className="chat-muted chat-pad">Loading conversations…</p>
              ) : inboxQuery.isError ? (
                <div className="chat-pad">
                  <Problem error={new Error(describeChatError(inboxQuery.error))} />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void inboxQuery.refetch()}
                  >
                    Retry
                  </Button>
                </div>
              ) : inboxItems.length === 0 ? (
                <div className="chat-pad">
                  <EmptyState
                    title={filter === "HISTORY" ? "No hidden conversations" : "No active conversations"}
                    description={
                      filter === "HISTORY"
                        ? "Expired, ignored, and closed conversations appear here until purged."
                        : "Visit Explore to say hello to fellow verified passengers on your flight."
                    }
                    action={
                      filter !== "HISTORY" ? (
                        <Link to="/travel" className="btn btn--secondary btn--sm">
                          Explore flights
                        </Link>
                      ) : undefined
                    }
                  />
                </div>
              ) : (
                <>
                  <ul className="chat-list">
                    {inboxItems.map((item) => {
                      const active = item.id === conversationId;
                      const badgeLabel = statusBadgeForConversation(item);
                      const unread = parseSequence(item.unreadCount);
                      return (
                        <li key={item.id}>
                          <Link
                            to={`/chats/${item.id}`}
                            className={active ? "chat-item chat-item--active" : "chat-item"}
                            aria-current={active ? "page" : undefined}
                          >
                            <div className="chat-item__top">
                              <span className="chat-item__name">{item.peerName}</span>
                              <span className="chat-item__time mono">
                                {formatChatTimestamp(item.lastMessageAt)}
                              </span>
                            </div>
                            <div className="chat-item__meta">
                              <span className="mono">{item.flightNumber}</span>
                              {badgeLabel && <span className="chat-item__tag">{badgeLabel}</span>}
                              {unread > 0n && (
                                <span
                                  className="chat-badge"
                                  aria-label={`${unread.toString()} unread`}
                                >
                                  {unread > 99n ? "99+" : unread.toString()}
                                </span>
                              )}
                            </div>
                            {item.preview && <p className="chat-item__preview">{item.preview}</p>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  {inboxMoreError && <p className="chat-inline-error chat-pad">{inboxMoreError}</p>}
                  {inboxQuery.data?.hasMore && (
                    <div className="chat-pad">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        fullWidth
                        loading={loadingMoreInbox}
                        onClick={() => void handleLoadMoreInbox()}
                      >
                        Load more
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </aside>

          <div className="chat-main">
            {!conversationId ? (
              <Card paddedLarge className="chat-empty-pane">
                <EmptyState
                  title="Select a conversation"
                  description="Choose a thread from the left or head to Explore to say hello on your next flight."
                  action={
                    <Link to="/travel" className="btn btn--secondary btn--sm">
                      Explore flights
                    </Link>
                  }
                />
              </Card>
            ) : detailQuery.isPending && !activeConversation ? (
              <Card paddedLarge className="chat-empty-pane">
                <p className="chat-muted">Loading conversation…</p>
              </Card>
            ) : detailQuery.isError && !activeConversation ? (
              <Card paddedLarge className="chat-empty-pane">
                <Problem error={new Error(describeChatError(detailQuery.error))} />
                <Button variant="secondary" size="sm" onClick={() => void detailQuery.refetch()}>
                  Retry
                </Button>
              </Card>
            ) : activeConversation ? (
              <div className="chat-thread">
                <header className="chat-thread__header">
                  <div className="chat-thread__identity">
                    <Link
                      to="/chats"
                      className="icon-btn chat-back-btn"
                      aria-label="Back to chats"
                    >
                      <Icon name="arrow-left" size={18} />
                    </Link>
                    <div className="chat-thread__copy">
                      <h2 className="chat-thread__name">{activeConversation.peerName}</h2>
                      <p className="chat-thread__meta">
                        {titleMeta}
                        {mode === "active" && activeConversation.expiresAt
                          ? ` · Open until ${formatChatTimestamp(activeConversation.expiresAt)}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="chat-thread__actions">
                    {mode === "incoming" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setConfirmError(null);
                          setConfirmKind("ignore");
                        }}
                      >
                        Ignore
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Report conversation"
                      onClick={() => {
                        setReportMessage(null);
                        setReportOpen(true);
                      }}
                    >
                      <Icon name="flag" size={14} />
                      <span className="desktop-only">Report</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Block passenger"
                      onClick={() => {
                        setConfirmError(null);
                        setConfirmKind("block");
                      }}
                    >
                      <Icon name="ban" size={14} />
                      <span className="desktop-only">Block</span>
                    </Button>
                  </div>
                </header>

                {notice && (
                  <div className="alert alert--info chat-notice chat-notice--thread" role="status">
                    <Icon name="info" size={15} />
                    <span>{notice}</span>
                    <button
                      type="button"
                      className="chat-notice__close"
                      aria-label="Dismiss notice"
                      onClick={() => setNotice(null)}
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                )}

                <div
                  ref={scrollContainerRef}
                  className="chat-messages"
                  role="log"
                  aria-live="polite"
                  aria-label="Messages"
                  onScroll={(event) => {
                    const el = event.currentTarget;
                    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
                    const isNear = dist < 80;
                    nearBottomRef.current = isNear;
                    if (isNear && showNewIndicator) {
                      setShowNewIndicator(false);
                    }
                  }}
                >
                  {messageState?.hasOlder && (
                    <div className="chat-older-bar">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        loading={loadingOlder}
                        onClick={() => void handleLoadOlderMessages()}
                      >
                        Load older messages
                      </Button>
                    </div>
                  )}
                  {olderError && <p className="chat-inline-error">{olderError}</p>}
                  {messagesQuery.isPending && confirmedMessages.length === 0 && (
                    <p className="chat-muted">Loading messages…</p>
                  )}
                  {messagesQuery.isError && confirmedMessages.length === 0 && (
                    <div className="chat-pad">
                      <Problem error={new Error(describeChatError(messagesQuery.error))} />
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void messagesQuery.refetch()}
                      >
                        Retry
                      </Button>
                    </div>
                  )}

                  {confirmedMessages.map((msg) => {
                    const mine = msg.senderId === userId;
                    return (
                      <div
                        key={msg.id}
                        className={mine ? "chat-bubble-row chat-bubble-row--mine" : "chat-bubble-row"}
                      >
                        <div className={mine ? "chat-bubble chat-bubble--mine" : "chat-bubble"}>
                          <p className="chat-bubble__text">{msg.text}</p>
                          <div className="chat-bubble__meta">
                            <span className="mono">{formatChatTimestamp(msg.createdAt)}</span>
                            {!mine && (
                              <button
                                type="button"
                                className="chat-bubble__report"
                                aria-label="Report this message"
                                onClick={() => {
                                  setReportMessage(msg);
                                  setReportOpen(true);
                                }}
                              >
                                Report
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {pendingSends.map((pending) => {
                    const cooldownActive =
                      pending.retryAfterMs !== undefined && Date.now() < pending.retryAfterMs;
                    return (
                      <div
                        key={pending.clientMessageId}
                        className="chat-bubble-row chat-bubble-row--mine"
                      >
                        <div className="chat-bubble chat-bubble--mine chat-bubble--pending">
                          <p className="chat-bubble__text">{pending.text}</p>
                          <div className="chat-bubble__meta">
                            <span>
                              {pending.status === "pending"
                                ? "Sending…"
                                : pending.status === "retryable"
                                  ? "Not confirmed"
                                  : "Not sent"}
                            </span>
                            {pending.status === "retryable" && (
                              <button
                                type="button"
                                className="chat-inline-link"
                                disabled={isOffline || cooldownActive}
                                onClick={() =>
                                  void sendWithRetry(
                                    conversationId,
                                    pending.text,
                                    pending.clientMessageId,
                                  )
                                }
                              >
                                Retry
                              </button>
                            )}
                            {pending.status !== "pending" && (
                              <button
                                type="button"
                                className="chat-bubble__report"
                                onClick={() =>
                                  dismissPendingSend(conversationId, pending.clientMessageId)
                                }
                              >
                                Dismiss
                              </button>
                            )}
                          </div>
                          {pending.errorMessage && (
                            <p className="chat-bubble__error" role="alert">
                              {pending.errorMessage}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {showNewIndicator && (
                  <button
                    type="button"
                    className="chat-new-indicator"
                    onClick={() => {
                      const el = scrollContainerRef.current;
                      if (el) el.scrollTop = el.scrollHeight;
                      nearBottomRef.current = true;
                      setShowNewIndicator(false);
                    }}
                  >
                    New messages
                  </button>
                )}

                {canCompose ? (
                  <form className="chat-composer" onSubmit={(e) => void handleSend(e)}>
                    {composerError && (
                      <p className="chat-inline-error" role="alert">
                        {composerError}
                      </p>
                    )}
                    <div className="chat-composer__row">
                      <label htmlFor="chat-composer-input" className="sr-only">
                        Message
                      </label>
                      <textarea
                        id="chat-composer-input"
                        className="input chat-composer__input"
                        rows={1}
                        value={draft}
                        onChange={(e) => {
                          setDraft(conversationId, e.target.value);
                          setComposerError(null);
                        }}
                        onKeyDown={handleComposerKeyDown}
                        placeholder={
                          mode === "incoming"
                            ? "Reply to unlock chat…"
                            : "Write a message…"
                        }
                      />
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={isDraftOverLimit || !draft.trim() || isOffline}
                        aria-label="Send message"
                      >
                        <Icon name="send" size={15} />
                        <span>Send</span>
                      </Button>
                    </div>
                    <div className="chat-composer__foot">
                      <span>
                        {isOffline
                          ? "Offline — unsent drafts stay until you reload."
                          : "Plain text only."}
                      </span>
                      {(draftCodePoints > 1500 || isDraftOverLimit) && (
                        <span className={isDraftOverLimit ? "chat-counter chat-counter--error" : "chat-counter"}>
                          {draftCodePoints} / {MESSAGE_MAX_CODE_POINTS}
                        </span>
                      )}
                    </div>
                  </form>
                ) : (
                  <div className="chat-composer-locked" role="status">
                    {mode === "outgoing"
                      ? "Waiting for their reply before you can send another message."
                      : "This conversation is read-only. You can still read saved messages until history expires."}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <ConfirmActionDialog
        open={confirmKind === "ignore"}
        title="Ignore this request?"
        message="This request will move out of your inbox and cannot be reopened. The other passenger is not notified."
        confirmLabel="Ignore request"
        busy={confirmBusy}
        error={confirmError}
        onCancel={() => setConfirmKind(null)}
        onConfirm={() => void handleConfirmAction()}
      />

      <ConfirmActionDialog
        open={confirmKind === "block"}
        title="Block this passenger?"
        message="This blocks interaction across all flights and closes active conversations. Unblocking later will not reopen closed chats. They are not notified."
        confirmLabel="Block passenger"
        danger
        busy={confirmBusy}
        error={confirmError}
        onCancel={() => setConfirmKind(null)}
        onConfirm={() => void handleConfirmAction()}
      />

      {conversationId && (
        <ReportDialog
          open={reportOpen}
          conversationId={conversationId}
          selectedMessage={reportMessage}
          onClose={() => setReportOpen(false)}
          onSubmitted={() => {
            setReportOpen(false);
            setNotice("Report submitted privately.");
          }}
        />
      )}

      <BlockedUsersDialog
        open={blocksOpen}
        onClose={() => setBlocksOpen(false)}
        onUnblocked={() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.travellersRoot(userId) });
          setNotice("Passenger unblocked. Closed conversations stay closed.");
        }}
      />
    </section>
  );
}
