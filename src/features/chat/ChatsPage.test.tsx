// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ApiError } from "@/lib/api-error";
import * as ChatApi from "./api";
import { IntroDialog } from "./ChatDialogs";
import { ChatProvider } from "./ChatProvider";
import { ChatsPage } from "./ChatsPage";
import type { ChatConversation, ChatMessage } from "./types";

vi.mock("./chatSocketManager", () => ({
  chatSocketManager: {
    getStatus: () => "live",
    subscribeStatus: (fn: (s: string) => void) => {
      fn("live");
      return () => undefined;
    },
    setReconcileHandler: vi.fn(),
    acquire: () => () => undefined,
    stop: vi.fn(),
    markChatDisabled: vi.fn(),
    clearDisabledAndRetry: vi.fn(),
    retryNow: vi.fn(),
    notifyLocalChange: vi.fn(),
    requestReconcile: vi.fn(),
  },
}));

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof ChatApi>("./api");
  return {
    ...actual,
    getUnreadSummary: vi.fn(),
    listConversations: vi.fn(),
    getConversation: vi.fn(),
    getConversationMessages: vi.fn(),
    sendMessage: vi.fn(),
    sendIntroduction: vi.fn(),
    markConversationRead: vi.fn(),
    ignoreConversation: vi.fn(),
    blockUser: vi.fn(),
    unblockUser: vi.fn(),
    listBlockedUsers: vi.fn(),
    reportConversation: vi.fn(),
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const baseConv: ChatConversation = {
  id: "conv-1",
  flightId: "42",
  flightNumber: "6E930",
  peerId: "peer-1",
  peerName: "Neha Sharma",
  effectiveStatus: "ACTIVE",
  canSend: true,
  canReply: false,
  expiresAt: "2099-12-26T00:00:00Z",
  purgeAt: "2100-01-01T00:00:00Z",
  latestSequence: "1",
  lastMessageAt: "2027-01-01T10:00:00Z",
  preview: "Hey!",
  unreadCount: "1",
};

const baseMsg: ChatMessage = {
  id: "101",
  senderId: "peer-1",
  sequence: "1",
  clientMessageId: "cm-1",
  text: '<img src=x onerror=alert(1)> Hello!',
  createdAt: "2027-01-01T10:00:00Z",
};

function renderChats(initialEntry = "/chats/conv-1") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <ChatProvider userId="me-1">
          <Routes>
            <Route path="/chats" element={<ChatsPage userId="me-1" />} />
            <Route path="/chats/:conversationId" element={<ChatsPage userId="me-1" />} />
          </Routes>
        </ChatProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ChatsPage and IntroDialog", () => {
  it("renders malicious HTML as plain text, sends monotonic read marker, and retries failed send with same clientMessageId", async () => {
    vi.mocked(ChatApi.getUnreadSummary).mockResolvedValue({
      unreadMessages: "1",
      incomingRequests: "0",
    });
    vi.mocked(ChatApi.listConversations).mockResolvedValue({
      items: [baseConv],
      hasMore: false,
      nextCursor: null,
    });
    vi.mocked(ChatApi.getConversation).mockResolvedValue(baseConv);
    vi.mocked(ChatApi.getConversationMessages).mockResolvedValue({
      messages: { items: [baseMsg], hasMore: false, nextCursor: null },
      latestSequence: "1",
    });
    vi.mocked(ChatApi.markConversationRead).mockResolvedValue(undefined);

    const { container } = renderChats();
    expect(await screen.findByText('<img src=x onerror=alert(1)> Hello!')).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();

    // Debounced monotonic read marker fires for sequence "1".
    await waitFor(() => {
      expect(ChatApi.markConversationRead).toHaveBeenCalledWith("conv-1", "1");
    });

    // First send fails transiently (network/503); Retry reuses the exact same clientMessageId.
    const sentKeys: string[] = [];
    vi.mocked(ChatApi.sendMessage)
      .mockImplementationOnce(async (_id, body) => {
        sentKeys.push(body.clientMessageId);
        throw new ApiError(503, "Chat temporarily unavailable.", "CHAT_UNAVAILABLE");
      })
      .mockImplementationOnce(async (_id, body) => {
        sentKeys.push(body.clientMessageId);
        return {
          conversation: { ...baseConv, latestSequence: "2", unreadCount: "0" },
          message: {
            id: "102",
            senderId: "me-1",
            sequence: "2",
            clientMessageId: body.clientMessageId,
            text: body.text,
            createdAt: "2027-01-01T10:01:00Z",
          },
        };
      });

    const input = screen.getByLabelText("Message");
    fireEvent.change(input, { target: { value: "See you at Gate 4" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByText("Not confirmed")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(screen.queryByText("Not confirmed")).toBeNull();
    });
    expect(sentKeys).toHaveLength(2);
    expect(sentKeys[0]).toBe(sentKeys[1]);
    expect(screen.getAllByText("See you at Gate 4")).toHaveLength(1);
  });

  it("handles outgoing pending lock, purged 404 redirect, feature-disabled 503, and report submission", async () => {
    vi.mocked(ChatApi.getUnreadSummary).mockResolvedValue({
      unreadMessages: "0",
      incomingRequests: "0",
    });
    vi.mocked(ChatApi.listConversations).mockResolvedValue({
      items: [{ ...baseConv, effectiveStatus: "PENDING", canSend: false, canReply: false, unreadCount: "0" }],
      hasMore: false,
      nextCursor: null,
    });
    vi.mocked(ChatApi.getConversation).mockResolvedValue({
      ...baseConv,
      effectiveStatus: "PENDING",
      canSend: false,
      canReply: false,
      unreadCount: "0",
    });
    vi.mocked(ChatApi.getConversationMessages).mockResolvedValue({
      messages: { items: [baseMsg], hasMore: false, nextCursor: null },
      latestSequence: "1",
    });
    vi.mocked(ChatApi.reportConversation).mockResolvedValue(undefined);

    const view = renderChats();
    expect(
      await screen.findByText("Waiting for their reply before you can send another message."),
    ).toBeTruthy();
    expect(screen.queryByLabelText("Message")).toBeNull();

    // Report selected peer message succeeds with empty 201.
    fireEvent.click(screen.getByRole("button", { name: "Report this message" }));
    expect(await screen.findByRole("dialog", { name: "Report conversation" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Submit report" }));
    await waitFor(() => {
      expect(ChatApi.reportConversation).toHaveBeenCalledWith("conv-1", {
        reason: "SAFETY",
        messageId: "101",
      });
    });
    expect(await screen.findByText("Report submitted privately.")).toBeTruthy();
    view.unmount();

    // Purged conversation (404) redirects cleanly to /chats.
    vi.mocked(ChatApi.getConversation).mockRejectedValueOnce(
      new ApiError(404, "Conversation unavailable.", "CONVERSATION_NOT_FOUND"),
    );
    const purgedView = renderChats("/chats/conv-gone");
    expect(await screen.findByText("That conversation is no longer available.")).toBeTruthy();
    purgedView.unmount();

    // Feature-disabled 503 shows calm empty state.
    vi.mocked(ChatApi.listConversations).mockRejectedValueOnce(
      new ApiError(503, "Chat is unavailable.", "CHAT_UNAVAILABLE"),
    );
    renderChats("/chats");
    expect(await screen.findByText("Chat is unavailable right now")).toBeTruthy();
  });

  it("IntroDialog reuses UUID on retry, rotates UUID on edit, and handles CONVERSATION_EXISTS and TRIP_VISIBILITY_REQUIRED", async () => {
    const onOpenExisting = vi.fn();
    const sentIds: string[] = [];
    vi.mocked(ChatApi.sendIntroduction)
      .mockImplementationOnce(async (body) => {
        sentIds.push(body.clientMessageId);
        throw new ApiError(503, "Chat temporarily unavailable.", "CHAT_UNAVAILABLE");
      })
      .mockImplementationOnce(async (body) => {
        sentIds.push(body.clientMessageId);
        throw new ApiError(409, "This conversation already exists.", "CONVERSATION_EXISTS", {
          conversationId: "existing-99",
        });
      });

    render(
      <MemoryRouter>
        <IntroDialog
          open
          flightId="42"
          flightNumber="6E930"
          recipientUserId="peer-2"
          recipientLabel="N, 24"
          onClose={vi.fn()}
          onSent={vi.fn()}
          onOpenExisting={onOpenExisting}
        />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Your introduction"), {
      target: { value: "Coffee before boarding?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send introduction" }));
    expect(await screen.findByText(/temporarily unavailable/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Retry send" }));
    expect(await screen.findByRole("button", { name: "Open existing conversation" })).toBeTruthy();
    expect(sentIds[0]).toBe(sentIds[1]);

    fireEvent.click(screen.getByRole("button", { name: "Open existing conversation" }));
    expect(onOpenExisting).toHaveBeenCalledWith("existing-99");

    // Editing text rotates clientMessageId.
    fireEvent.change(screen.getByLabelText("Your introduction"), {
      target: { value: "Updated intro text" },
    });
    vi.mocked(ChatApi.sendIntroduction).mockImplementationOnce(async (body) => {
      sentIds.push(body.clientMessageId);
      throw new ApiError(409, "Enable visibility", "TRIP_VISIBILITY_REQUIRED");
    });
    fireEvent.click(screen.getByRole("button", { name: "Send introduction" }));
    expect(await screen.findByRole("link", { name: "Go to My Trips" })).toBeTruthy();
    expect(sentIds[2]).not.toBe(sentIds[0]);
  });
});
