import { authenticatedRequest } from "@/lib/http";
import {
  CHAT_PAGE_LIMIT,
  type ChatConversation,
  type ChatFolder,
  type ChatHistoryResponse,
  type ChatIntroRequest,
  type ChatPage,
  type ChatReportRequest,
  type ChatSendRequest,
  type ChatSentResponse,
  type ChatUnreadSummary,
} from "./types";

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      search.set(key, String(value));
    }
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export function sendIntroduction(
  body: ChatIntroRequest,
  signal?: AbortSignal,
): Promise<ChatSentResponse> {
  return authenticatedRequest<ChatSentResponse>("/conversations", "POST", body, signal);
}

export function listConversations(
  params: { filter?: ChatFolder; cursor?: string; limit?: number } = {},
  signal?: AbortSignal,
): Promise<ChatPage<ChatConversation>> {
  const qs = buildQuery({
    filter: params.filter,
    cursor: params.cursor,
    limit: params.limit ?? CHAT_PAGE_LIMIT,
  });
  return authenticatedRequest<ChatPage<ChatConversation>>(
    `/conversations${qs}`,
    "GET",
    undefined,
    signal,
  );
}

export function getConversation(
  conversationId: string,
  signal?: AbortSignal,
): Promise<ChatConversation> {
  return authenticatedRequest<ChatConversation>(
    `/conversations/${encodeURIComponent(conversationId)}`,
    "GET",
    undefined,
    signal,
  );
}

export function getConversationMessages(
  conversationId: string,
  params: { beforeSequence?: string; afterSequence?: string; limit?: number } = {},
  signal?: AbortSignal,
): Promise<ChatHistoryResponse> {
  const qs = buildQuery({
    beforeSequence: params.beforeSequence,
    afterSequence: params.afterSequence,
    limit: params.limit ?? CHAT_PAGE_LIMIT,
  });
  return authenticatedRequest<ChatHistoryResponse>(
    `/conversations/${encodeURIComponent(conversationId)}/messages${qs}`,
    "GET",
    undefined,
    signal,
  );
}

export function sendMessage(
  conversationId: string,
  body: ChatSendRequest,
  signal?: AbortSignal,
): Promise<ChatSentResponse> {
  return authenticatedRequest<ChatSentResponse>(
    `/conversations/${encodeURIComponent(conversationId)}/messages`,
    "POST",
    body,
    signal,
  );
}

export function markConversationRead(
  conversationId: string,
  throughSequence: string,
  signal?: AbortSignal,
): Promise<void> {
  return authenticatedRequest<void>(
    `/conversations/${encodeURIComponent(conversationId)}/read`,
    "PATCH",
    { throughSequence },
    signal,
  );
}

export function ignoreConversation(
  conversationId: string,
  signal?: AbortSignal,
): Promise<void> {
  return authenticatedRequest<void>(
    `/conversations/${encodeURIComponent(conversationId)}/ignore`,
    "PATCH",
    undefined,
    signal,
  );
}

export function getUnreadSummary(
  signal?: AbortSignal,
): Promise<ChatUnreadSummary> {
  return authenticatedRequest<ChatUnreadSummary>(
    "/conversations/unread-summary",
    "GET",
    undefined,
    signal,
  );
}

export function blockUser(
  userId: string,
  signal?: AbortSignal,
): Promise<void> {
  return authenticatedRequest<void>(
    `/users/${encodeURIComponent(userId)}/block`,
    "POST",
    undefined,
    signal,
  );
}

export function unblockUser(
  userId: string,
  signal?: AbortSignal,
): Promise<void> {
  return authenticatedRequest<void>(
    `/users/${encodeURIComponent(userId)}/unblock`,
    "POST",
    undefined,
    signal,
  );
}

export function listBlockedUsers(
  params: { cursor?: string; limit?: number } = {},
  signal?: AbortSignal,
): Promise<ChatPage<string>> {
  const qs = buildQuery({
    cursor: params.cursor,
    limit: params.limit ?? CHAT_PAGE_LIMIT,
  });
  return authenticatedRequest<ChatPage<string>>(
    `/users/me/blocks${qs}`,
    "GET",
    undefined,
    signal,
  );
}

export function reportConversation(
  conversationId: string,
  body: ChatReportRequest,
  signal?: AbortSignal,
): Promise<void> {
  return authenticatedRequest<void>(
    `/conversations/${encodeURIComponent(conversationId)}/reports`,
    "POST",
    body,
    signal,
  );
}

/**
 * Resolves an existing conversation ID for a discovery peer strictly through the
 * supported inbox endpoint (bounded scan), never by sending a duplicate POST.
 */
export async function resolveExistingConversationId(
  filter: ChatFolder,
  flightId: string,
  peerId: string,
  signal?: AbortSignal,
): Promise<string | null> {
  let cursor: string | undefined;
  for (let page = 0; page < 5; page += 1) {
    const res = await listConversations({ filter, cursor, limit: 100 }, signal);
    const match = res.items.find(
      (item) => String(item.flightId) === String(flightId) && item.peerId === peerId,
    );
    if (match) {
      return match.id;
    }
    if (!res.hasMore || !res.nextCursor) {
      break;
    }
    cursor = res.nextCursor;
  }
  return null;
}
