import { ApiError } from "@/lib/api-error";

export type ChatFolder = "INCOMING" | "OUTGOING" | "ACTIVE" | "HISTORY";
export type ChatInboxFilter = "OPEN" | ChatFolder;
export type ChatEffectiveStatus = "PENDING" | "ACTIVE" | "UNAVAILABLE";
export type ChatReportReason = "HARASSMENT" | "SPAM" | "SAFETY" | "OTHER";

export type ChatRealtimeStatus =
  | "idle"
  | "connecting"
  | "live"
  | "reconnecting"
  | "rest-only"
  | "offline"
  | "disabled"
  | "auth-error";

export interface ChatMessage {
  id: string;
  senderId: string;
  sequence: string;
  clientMessageId: string;
  text: string;
  createdAt: string;
}

export interface ChatConversation {
  id: string;
  flightId: string;
  flightNumber: string;
  peerId: string;
  peerName: string;
  effectiveStatus: ChatEffectiveStatus;
  canSend: boolean;
  canReply: boolean;
  expiresAt: string;
  purgeAt: string;
  latestSequence: string;
  lastMessageAt: string;
  preview: string | null;
  unreadCount: string;
}

export interface ChatPage<T> {
  items: T[];
  hasMore: boolean;
  nextCursor: string | null;
}

export interface ChatHistoryResponse {
  messages: ChatPage<ChatMessage>;
  latestSequence: string;
}

export interface ChatUnreadSummary {
  unreadMessages: string;
  incomingRequests: string;
}

export interface ChatSentResponse {
  conversation: ChatConversation;
  message: ChatMessage;
}

export interface ChatIntroRequest {
  flightId: string;
  recipientUserId: string;
  clientMessageId: string;
  text: string;
}

export interface ChatSendRequest {
  clientMessageId: string;
  text: string;
}

export interface ChatReportRequest {
  reason: ChatReportReason;
  description?: string;
  messageId?: string;
}

export interface PendingMessageSend {
  clientMessageId: string;
  text: string;
  createdAt: string;
  status: "pending" | "retryable" | "failed";
  errorMessage?: string;
  retryAfterMs?: number;
}

export interface ChatInboxCache {
  items: ChatConversation[];
  hasMore: boolean;
  nextCursor: string | null;
}

export interface ChatMessagesCache {
  items: ChatMessage[];
  hasOlder: boolean;
  oldestCursor: string | null;
  latestSequence: string;
  contiguousSequence: string;
  hasGap: boolean;
}

export const INTRO_MAX_CODE_POINTS = 300;
export const MESSAGE_MAX_CODE_POINTS = 2000;
export const REPORT_DESCRIPTION_MAX_CODE_POINTS = 500;
export const CHAT_PAGE_LIMIT = 30;
export const MAX_CATCHUP_PAGES = 5;

const textEncoder = new TextEncoder();

export function parseSequence(value: string | null | undefined): bigint {
  if (!value || !/^\d+$/.test(value.trim())) {
    return 0n;
  }
  return BigInt(value.trim());
}

export function compareSequence(a: string, b: string): number {
  const ba = parseSequence(a);
  const bb = parseSequence(b);
  if (ba < bb) return -1;
  if (ba > bb) return 1;
  return 0;
}

export function totalUnreadBadge(
  summary: ChatUnreadSummary | null | undefined,
): { raw: bigint; label: string | null } {
  if (!summary) return { raw: 0n, label: null };
  const total = parseSequence(summary.unreadMessages) + parseSequence(summary.incomingRequests);
  if (total <= 0n) return { raw: 0n, label: null };
  return {
    raw: total,
    label: total > 99n ? "99+" : total.toString(),
  };
}

function isBoundaryWhitespace(cp: number): boolean {
  return (
    cp === 0x85 ||
    cp === 0x09 ||
    cp === 0x0a ||
    cp === 0x0b ||
    cp === 0x0c ||
    cp === 0x0d ||
    cp === 0x20 ||
    cp === 0xa0 ||
    cp === 0x1680 ||
    (cp >= 0x2000 && cp <= 0x200a) ||
    cp === 0x2028 ||
    cp === 0x2029 ||
    cp === 0x202f ||
    cp === 0x205f ||
    cp === 0x3000
  );
}

export function trimUnicodeWhitespace(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end) {
    const cp = value.codePointAt(start)!;
    if (!isBoundaryWhitespace(cp)) break;
    start += cp > 0xffff ? 2 : 1;
  }
  while (end > start) {
    const prev = value.charCodeAt(end - 1);
    let cp = prev;
    let width = 1;
    if (prev >= 0xdc00 && prev <= 0xdfff && end - 2 >= start) {
      const high = value.charCodeAt(end - 2);
      if (high >= 0xd800 && high <= 0xdbff) {
        cp = value.codePointAt(end - 2)!;
        width = 2;
      }
    }
    if (!isBoundaryWhitespace(cp)) break;
    end -= width;
  }
  return value.slice(start, end);
}

export function countCodePoints(value: string): number {
  let count = 0;
  for (let i = 0; i < value.length; ) {
    const cp = value.codePointAt(i)!;
    count += 1;
    i += cp > 0xffff ? 2 : 1;
  }
  return count;
}

export function validateChatText(
  raw: string,
  maxCodePoints: number,
): { ok: true; text: string } | { ok: false; error: string } {
  const trimmed = trimUnicodeWhitespace(raw);
  if (!trimmed) {
    return { ok: false, error: "Write a message before sending." };
  }
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code === 0) {
      return { ok: false, error: "Message contains an invalid character." };
    }
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = trimmed.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) {
        return { ok: false, error: "Message contains an invalid character." };
      }
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return { ok: false, error: "Message contains an invalid character." };
    }
  }
  const codePoints = countCodePoints(trimmed);
  if (codePoints > maxCodePoints) {
    return {
      ok: false,
      error: `Keep your message within ${maxCodePoints} characters.`,
    };
  }
  if (textEncoder.encode(trimmed).length > maxCodePoints * 4) {
    return {
      ok: false,
      error: `Message exceeds the maximum size allowed.`,
    };
  }
  return { ok: true, text: trimmed };
}

export function mergeMessages(
  existing: ChatMessage[],
  incoming: ChatMessage[],
): ChatMessage[] {
  const byKey = new Map<string, ChatMessage>();
  const seqToKey = new Map<string, string>();
  const clientToKey = new Map<string, string>();

  const upsert = (msg: ChatMessage) => {
    const existingKey =
      (msg.id && byKey.has(`id:${msg.id}`) ? `id:${msg.id}` : undefined) ??
      seqToKey.get(msg.sequence) ??
      clientToKey.get(msg.clientMessageId);
    const key = existingKey ?? `id:${msg.id}`;
    if (existingKey && existingKey !== key) {
      byKey.delete(existingKey);
    }
    byKey.set(key, msg);
    seqToKey.set(msg.sequence, key);
    clientToKey.set(msg.clientMessageId, key);
  };

  existing.forEach(upsert);
  incoming.forEach(upsert);

  return Array.from(byKey.values()).sort((a, b) => compareSequence(a.sequence, b.sequence));
}

export function mergeConversations(
  existing: ChatConversation[],
  incoming: ChatConversation[],
): ChatConversation[] {
  const map = new Map<string, ChatConversation>();
  for (const item of existing) {
    map.set(item.id, item);
  }
  for (const item of incoming) {
    map.set(item.id, item);
  }
  return Array.from(map.values()).sort((a, b) => {
    const timeDiff = Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt);
    if (Number.isFinite(timeDiff) && timeDiff !== 0) {
      return timeDiff;
    }
    if (a.id < b.id) return 1;
    if (a.id > b.id) return -1;
    return 0;
  });
}

export function computeContiguousSequence(
  previousContiguous: string,
  sortedMessages: ChatMessage[],
  seedFromFirst = false,
): { contiguous: string; hasGap: boolean } {
  let contiguous = parseSequence(previousContiguous);
  const seqs = sortedMessages.map((m) => parseSequence(m.sequence));
  if (seqs.length === 0) {
    return { contiguous: contiguous.toString(), hasGap: false };
  }
  if (contiguous === 0n && (seedFromFirst || seqs[0] === 1n)) {
    contiguous = seqs[0];
  }
  const seqSet = new Set(seqs.map((s) => s.toString()));
  while (seqSet.has((contiguous + 1n).toString())) {
    contiguous += 1n;
  }
  const maxSeq = seqs[seqs.length - 1];
  const hasGap = contiguous > 0n && maxSeq > contiguous;
  return { contiguous: contiguous.toString(), hasGap };
}

export function isValidChatChangedEvent(raw: string): boolean {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return (
      typeof parsed === "object" &&
      parsed !== null &&
      (parsed as { version?: unknown }).version === 1 &&
      (parsed as { type?: unknown }).type === "CHAT_CHANGED"
    );
  } catch {
    return false;
  }
}

export function isChatDisabledError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 503 &&
    error.code === "CHAT_UNAVAILABLE" &&
    error.message === "Chat is unavailable."
  );
}

export function isPermanentChatError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  return (
    error.status === 400 ||
    error.status === 401 ||
    error.status === 403 ||
    error.status === 404 ||
    error.status === 409 ||
    error.status === 413
  );
}

export function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function describeChatError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "TRIP_VISIBILITY_REQUIRED":
        return "Turn on trip visibility in My Trips before saying hello.";
      case "TRIP_DISCOVERY_CLOSED":
        return "Discovery has closed for this flight.";
      case "AWAITING_REPLY":
        return "Wait for their reply before sending another message.";
      case "CONVERSATION_CLOSED":
        return "Sending is no longer available in this conversation.";
      case "CONVERSATION_EXISTS":
        return "A conversation already exists for this flight.";
      case "IDEMPOTENCY_KEY_REUSED":
        return "Message text changed during retry. Send it as a new message.";
      case "TRAVELLER_UNAVAILABLE":
        return "This traveller is unavailable right now.";
      case "CONVERSATION_NOT_FOUND":
        return "This conversation is no longer available.";
      case "INVALID_CURSOR":
        return "This list updated. Refreshing from the top.";
      case "RATE_LIMITED":
        return error.retryAfterSeconds
          ? `Too many requests. Try again in about ${error.retryAfterSeconds}s.`
          : "Too many requests. Please wait a moment and try again.";
      case "PROCESSING_UNAVAILABLE":
        return "Chat is busy right now. Please try again shortly.";
      case "CHAT_UNAVAILABLE":
        return isChatDisabledError(error)
          ? "Chat is currently unavailable."
          : "Chat is temporarily unavailable. Your saved messages are safe.";
      default:
        break;
    }
    if (error.status === 401) {
      return "Your session expired. Sign in again to continue.";
    }
    if (error.status === 403) {
      return "Complete your profile before using chat.";
    }
    return error.message || "Something went wrong. Please try again.";
  }
  return "Connection interrupted. Check your network and retry.";
}

export function deriveConversationMode(
  conversation: ChatConversation,
): "incoming" | "outgoing" | "active" | "history" {
  if (conversation.effectiveStatus === "ACTIVE" && conversation.canSend) {
    return "active";
  }
  if (conversation.effectiveStatus === "PENDING") {
    return conversation.canReply ? "incoming" : "outgoing";
  }
  return "history";
}

export function formatChatTimestamp(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const date = new Date(ms);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
  }).format(date);
}
