// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";
import { parseRetryAfterSeconds, rawRequest } from "@/lib/http";
import {
  computeContiguousSequence,
  countCodePoints,
  describeChatError,
  isChatDisabledError,
  isValidChatChangedEvent,
  mergeConversations,
  mergeMessages,
  totalUnreadBadge,
  validateChatText,
  type ChatConversation,
  type ChatMessage,
} from "./types";

afterEach(() => {
  vi.unstubAllGlobals();
});

function msg(id: string, sequence: string, clientMessageId: string, text = "hi"): ChatMessage {
  return {
    id,
    senderId: "u1",
    sequence,
    clientMessageId,
    text,
    createdAt: "2027-01-01T00:00:00Z",
  };
}

function conv(id: string, lastMessageAt: string): ChatConversation {
  return {
    id,
    flightId: "42",
    flightNumber: "6E100",
    peerId: "u2",
    peerName: "Peer",
    effectiveStatus: "ACTIVE",
    canSend: true,
    canReply: false,
    expiresAt: "2027-01-02T00:00:00Z",
    purgeAt: "2027-01-08T00:00:00Z",
    latestSequence: "1",
    lastMessageAt,
    preview: "hello",
    unreadCount: "0",
  };
}

describe("chat types and pure helpers", () => {
  it("compares BIGINT decimal strings and sums unread badges safely beyond Number.MAX_SAFE_INTEGER", () => {
    expect(totalUnreadBadge({ unreadMessages: "0", incomingRequests: "0" })).toEqual({
      raw: 0n,
      label: null,
    });
    expect(totalUnreadBadge({ unreadMessages: "3", incomingRequests: "2" })).toEqual({
      raw: 5n,
      label: "5",
    });
    const huge = totalUnreadBadge({
      unreadMessages: "9007199254740993",
      incomingRequests: "2",
    });
    expect(huge.raw).toBe(9007199254740995n);
    expect(huge.label).toBe("99+");
  });

  it("enforces Unicode whitespace trimming, code-point limits, NUL, and lone surrogates", () => {
    const emojis300 = "😀".repeat(300);
    expect(countCodePoints(emojis300)).toBe(300);
    expect(validateChatText(`\u00A0\u0085 ${emojis300} \u2003`, 300)).toEqual({
      ok: true,
      text: emojis300,
    });
    expect(validateChatText("😀".repeat(301), 300).ok).toBe(false);
    expect(validateChatText("\u00A0\u0085 ", 300).ok).toBe(false);
    expect(validateChatText("hello\u0000world", 300).ok).toBe(false);
    expect(validateChatText("bad\uD800surrogate", 300).ok).toBe(false);
  });

  it("deduplicates messages by id/sequence/clientMessageId and sorts ascending by BigInt sequence", () => {
    const merged = mergeMessages(
      [
        msg("10", "9007199254740995", "c-3", "old"),
        msg("9", "9007199254740993", "c-1", "first"),
      ],
      [
        msg("10", "9007199254740995", "c-3", "updated"),
        msg("11", "9007199254740994", "c-2", "middle"),
      ],
    );
    expect(merged.map((m) => m.sequence)).toEqual([
      "9007199254740993",
      "9007199254740994",
      "9007199254740995",
    ]);
    expect(merged[2].text).toBe("updated");
  });

  it("tracks contiguous sequence strictly and detects gaps", () => {
    const seeded = computeContiguousSequence(
      "0",
      [msg("31", "31", "c1"), msg("32", "32", "c2"), msg("33", "33", "c3")],
      true,
    );
    expect(seeded).toEqual({ contiguous: "33", hasGap: false });

    const gapped = computeContiguousSequence(
      "33",
      [msg("31", "31", "c1"), msg("32", "32", "c2"), msg("33", "33", "c3"), msg("35", "35", "c5")],
      false,
    );
    expect(gapped).toEqual({ contiguous: "33", hasGap: true });

    const filled = computeContiguousSequence(
      "33",
      [
        msg("31", "31", "c1"),
        msg("32", "32", "c2"),
        msg("33", "33", "c3"),
        msg("34", "34", "c4"),
        msg("35", "35", "c5"),
      ],
      false,
    );
    expect(filled).toEqual({ contiguous: "35", hasGap: false });
  });

  it("merges conversations by ID sorted by mutable lastMessageAt DESC", () => {
    const merged = mergeConversations(
      [conv("a", "2027-01-01T00:00:00Z"), conv("b", "2027-01-01T01:00:00Z")],
      [conv("a", "2027-01-01T02:00:00Z")],
    );
    expect(merged.map((c) => c.id)).toEqual(["a", "b"]);
    expect(merged[0].lastMessageAt).toBe("2027-01-01T02:00:00Z");
  });

  it("validates STOMP CHAT_CHANGED events strictly and distinguishes disabled vs transient 503", () => {
    expect(isValidChatChangedEvent('{"version":1,"type":"CHAT_CHANGED"}')).toBe(true);
    expect(isValidChatChangedEvent('{"version":2,"type":"CHAT_CHANGED"}')).toBe(false);
    expect(isValidChatChangedEvent('{"version":1,"type":"OTHER"}')).toBe(false);
    expect(isValidChatChangedEvent("not-json")).toBe(false);

    const disabled = new ApiError(503, "Chat is unavailable.", "CHAT_UNAVAILABLE");
    const transient = new ApiError(503, "Chat temporarily unavailable.", "CHAT_UNAVAILABLE", {
      retryAfterSeconds: 5,
    });
    expect(isChatDisabledError(disabled)).toBe(true);
    expect(isChatDisabledError(transient)).toBe(false);
    expect(describeChatError(disabled)).toContain("currently unavailable");
    expect(describeChatError(transient)).toContain("temporarily unavailable");
    expect(describeChatError(new ApiError(429, "slow", "RATE_LIMITED", { retryAfterSeconds: 7 }))).toContain("7s");
  });

  it("parses Retry-After, empty 201 bodies, and CONVERSATION_EXISTS conversationId in rawRequest", async () => {
    expect(parseRetryAfterSeconds("5")).toBe(5);
    expect(parseRetryAfterSeconds(null)).toBeUndefined();

    // Empty 201 (POST /conversations/{id}/reports) must NOT throw SyntaxError.
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response("", { status: 201 })),
    );
    await expect(rawRequest<void>("/conversations/1/reports", { method: "POST" })).resolves.toBeUndefined();

    // 409 CONVERSATION_EXISTS preserves conversationId and 429 preserves Retry-After.
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: "CONVERSATION_EXISTS",
            message: "This conversation already exists.",
            conversationId: "conv-123",
          }),
          { status: 409, headers: { "Retry-After": "9" } },
        ),
      ),
    );
    await expect(rawRequest("/conversations", { method: "POST" })).rejects.toMatchObject({
      status: 409,
      code: "CONVERSATION_EXISTS",
      conversationId: "conv-123",
      retryAfterSeconds: 9,
    });
  });
});
