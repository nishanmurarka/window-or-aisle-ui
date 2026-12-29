import { Client, type IMessage, type StompSubscription } from "@stomp/stompjs";
import { isUnauthorized } from "@/lib/api-error";
import { wsChatUrl } from "@/lib/env";
import {
  SESSION_EXPIRED_EVENT,
  ensureAccessToken,
  parseJwtExpiryMs,
  refreshAccessToken,
} from "@/lib/http";
import { isValidChatChangedEvent, type ChatRealtimeStatus } from "./types";

const DESTINATION = "/user/queue/chat-events";
const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30_000;
const REST_ONLY_POLL_MIN_MS = 30_000;
const REST_ONLY_POLL_MAX_MS = 60_000;
const REST_ONLY_RECONNECT_MS = 60_000;
const MAX_CONSECUTIVE_REJECTS = 3;
const BROADCAST_CHANNEL_NAME = "window-or-aisle-chat";

type StatusListener = (status: ChatRealtimeStatus) => void;
type ReconcileHandler = (userId: string, reason: string) => Promise<void>;

/**
 * Single application-level native WebSocket + STOMP manager per authenticated
 * browser tab. React Strict Mode safe via deferred release. Never logs tokens,
 * frames, message content, or private identifiers.
 */
class ChatSocketManager {
  private userId: string | null = null;
  private refCount = 0;
  private releaseTimer: number | null = null;
  private client: Client | null = null;
  private subscription: StompSubscription | null = null;
  private reconnectTimer: number | null = null;
  private pollTimer: number | null = null;
  private expiryTimer: number | null = null;
  private attempt = 0;
  private consecutiveRejects = 0;
  private status: ChatRealtimeStatus = "idle";
  private disabled = false;
  private authFailed = false;
  private listenersAdded = false;
  private channel: BroadcastChannel | null = null;
  private reconciling = false;
  private dirty = false;
  private generation = 0;

  private readonly statusListeners = new Set<StatusListener>();
  private reconcileHandler: ReconcileHandler | null = null;

  getStatus(): ChatRealtimeStatus {
    return this.status;
  }

  subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  setReconcileHandler(handler: ReconcileHandler | null): void {
    this.reconcileHandler = handler;
  }

  acquire(userId: string): () => void {
    if (this.releaseTimer !== null) {
      window.clearTimeout(this.releaseTimer);
      this.releaseTimer = null;
    }

    if (this.userId !== userId) {
      this.teardown();
      this.userId = userId;
      this.disabled = false;
      this.authFailed = false;
      this.attempt = 0;
      this.consecutiveRejects = 0;
      this.attachGlobalListeners();
      this.openChannel();
      this.schedulePoll();
      void this.connect();
    }

    this.refCount += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.refCount = Math.max(0, this.refCount - 1);
      if (this.refCount === 0 && this.releaseTimer === null) {
        // Defer teardown one tick so React Strict Mode double-mount keeps the same socket.
        this.releaseTimer = window.setTimeout(() => {
          this.releaseTimer = null;
          if (this.refCount === 0) {
            this.teardown();
          }
        }, 0);
      }
    };
  }

  stop(): void {
    if (this.releaseTimer !== null) {
      window.clearTimeout(this.releaseTimer);
      this.releaseTimer = null;
    }
    this.refCount = 0;
    this.teardown();
  }

  markChatDisabled(): void {
    if (this.disabled) return;
    this.disabled = true;
    this.clearReconnectTimer();
    this.clearExpiryTimer();
    this.clearPollTimer();
    this.deactivateClient();
    this.setStatus("disabled");
  }

  clearDisabledAndRetry(): void {
    if (!this.userId || this.authFailed) return;
    this.disabled = false;
    this.attempt = 0;
    this.consecutiveRejects = 0;
    this.schedulePoll();
    void this.connect();
    this.requestReconcile("retry");
  }

  retryNow(): void {
    if (!this.userId || this.authFailed) return;
    if (!this.isOnline()) {
      this.setStatus("offline");
      return;
    }
    this.disabled = false;
    this.attempt = 0;
    this.consecutiveRejects = 0;
    this.clearReconnectTimer();
    this.schedulePoll();
    void this.connect();
    this.requestReconcile("manual");
  }

  notifyLocalChange(): void {
    try {
      this.channel?.postMessage({ type: "PING" });
    } catch {
      // Ignore BroadcastChannel errors in restricted browsers.
    }
  }

  requestReconcile(reason: string): void {
    if (!this.userId || this.authFailed || this.disabled) return;
    if (!this.isOnline()) {
      this.setStatus("offline");
      return;
    }
    if (this.reconciling) {
      this.dirty = true;
      return;
    }
    const targetUser = this.userId;
    const targetGen = this.generation;
    const handler = this.reconcileHandler;
    if (!handler) return;

    this.reconciling = true;
    this.dirty = false;
    void handler(targetUser, reason)
      .catch(() => {
        // Individual callers surface REST errors; keep reconciliation loop alive.
      })
      .finally(() => {
        if (this.generation !== targetGen || this.userId !== targetUser) {
          this.reconciling = false;
          this.dirty = false;
          return;
        }
        this.reconciling = false;
        if (this.dirty) {
          this.dirty = false;
          this.requestReconcile("buffered-hint");
        }
      });
  }

  private isOnline(): boolean {
    return typeof navigator === "undefined" || navigator.onLine !== false;
  }

  private isVisible(): boolean {
    return typeof document === "undefined" || document.visibilityState !== "hidden";
  }

  private setStatus(next: ChatRealtimeStatus): void {
    if (this.status === next) return;
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearPollTimer(): void {
    if (this.pollTimer !== null) {
      window.clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimer !== null) {
      window.clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }

  private deactivateClient(): void {
    this.clearExpiryTimer();
    const sub = this.subscription;
    this.subscription = null;
    try {
      sub?.unsubscribe();
    } catch {
      // Ignore unsubscribe errors during teardown.
    }
    const existing = this.client;
    this.client = null;
    if (existing) {
      try {
        void existing.deactivate();
      } catch {
        // Ignore deactivate errors during teardown.
      }
    }
  }

  private teardown(): void {
    this.generation += 1;
    this.userId = null;
    this.reconciling = false;
    this.dirty = false;
    this.clearReconnectTimer();
    this.clearPollTimer();
    this.deactivateClient();
    this.detachGlobalListeners();
    this.closeChannel();
    this.setStatus("idle");
  }

  private scheduleReconnect(delayMs?: number): void {
    if (!this.userId || this.disabled || this.authFailed) return;
    if (!this.isOnline()) {
      this.setStatus("offline");
      return;
    }
    if (this.reconnectTimer !== null) {
      return;
    }
    const computed =
      delayMs ??
      Math.round(
        Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, this.attempt)) *
          (0.75 + Math.random() * 0.5),
      );
    this.attempt = Math.min(this.attempt + 1, 6);
    if (this.consecutiveRejects < MAX_CONSECUTIVE_REJECTS) {
      this.setStatus("reconnecting");
    } else {
      this.setStatus("rest-only");
    }
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect();
    }, computed);
  }

  private schedulePoll(): void {
    this.clearPollTimer();
    if (!this.userId || this.disabled || this.authFailed) return;
    const delay =
      REST_ONLY_POLL_MIN_MS +
      Math.round(Math.random() * (REST_ONLY_POLL_MAX_MS - REST_ONLY_POLL_MIN_MS));
    this.pollTimer = window.setTimeout(() => {
      this.pollTimer = null;
      if (!this.userId || this.disabled || this.authFailed) return;
      if (this.isOnline() && this.isVisible()) {
        this.requestReconcile("poll");
      }
      this.schedulePoll();
    }, delay);
  }

  private scheduleTokenRefreshReconnect(token: string): void {
    this.clearExpiryTimer();
    const expMs = parseJwtExpiryMs(token);
    if (!expMs) return;
    const delay = Math.max(5_000, expMs - Date.now() - 30_000);
    this.expiryTimer = window.setTimeout(() => {
      this.expiryTimer = null;
      if (!this.userId || this.disabled || this.authFailed) return;
      void this.refreshAndReconnect();
    }, delay);
  }

  private async refreshAndReconnect(): Promise<void> {
    const gen = this.generation;
    const targetUser = this.userId;
    if (!targetUser || this.disabled || this.authFailed) return;
    try {
      await refreshAccessToken();
    } catch (error) {
      if (this.generation !== gen || this.userId !== targetUser) return;
      if (isUnauthorized(error)) {
        this.authFailed = true;
        this.deactivateClient();
        this.clearPollTimer();
        this.clearReconnectTimer();
        this.setStatus("auth-error");
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
        return;
      }
      this.scheduleReconnect();
      return;
    }
    if (this.generation !== gen || this.userId !== targetUser) return;
    this.deactivateClient();
    void this.connect();
  }

  private async connect(): Promise<void> {
    const gen = this.generation;
    const targetUser = this.userId;
    if (!targetUser || this.disabled || this.authFailed) return;
    if (!this.isOnline()) {
      this.setStatus("offline");
      return;
    }
    if (this.client) return;

    this.setStatus(this.attempt === 0 ? "connecting" : "reconnecting");

    let token: string;
    try {
      token = await ensureAccessToken();
    } catch (error) {
      if (this.generation !== gen || this.userId !== targetUser) return;
      if (isUnauthorized(error)) {
        this.authFailed = true;
        this.clearPollTimer();
        this.setStatus("auth-error");
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
        return;
      }
      this.scheduleReconnect();
      return;
    }

    if (this.generation !== gen || this.userId !== targetUser || this.disabled || this.authFailed) {
      return;
    }

    let rejectedInThisAttempt = false;
    const client = new Client({
      webSocketFactory: () => new WebSocket(wsChatUrl),
      // Exact case-sensitive STOMP 1.2 Authorization header; never query/cookie.
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      heartbeatIncoming: 15_000,
      heartbeatOutgoing: 15_000,
      reconnectDelay: 0, // Managed explicitly with exponential backoff + jitter.
      debug: () => {
        // Deliberately silent so frames, headers, and credentials are never logged.
      },
      onConnect: () => {
        if (this.generation !== gen || this.userId !== targetUser || this.client !== client) {
          try {
            void client.deactivate();
          } catch {
            // Ignore stale client cleanup error.
          }
          return;
        }
        try {
          this.subscription = client.subscribe(DESTINATION, (frame: IMessage) => {
            if (this.generation !== gen || this.userId !== targetUser) return;
            if (!isValidChatChangedEvent(frame.body)) return;
            this.requestReconcile("ws-hint");
          });
        } catch {
          this.deactivateClient();
          this.scheduleReconnect();
          return;
        }
        this.attempt = 0;
        this.consecutiveRejects = 0;
        this.setStatus("live");
        this.scheduleTokenRefreshReconnect(token);
        this.requestReconcile("ws-connected");
      },
      onStompError: () => {
        if (this.generation !== gen || this.userId !== targetUser || this.client !== client) {
          return;
        }
        rejectedInThisAttempt = true;
        this.consecutiveRejects += 1;
        this.deactivateClient();
        if (this.consecutiveRejects >= MAX_CONSECUTIVE_REJECTS) {
          this.setStatus("rest-only");
          this.scheduleReconnect(REST_ONLY_RECONNECT_MS);
          return;
        }
        void this.refreshAndReconnect();
      },
      onWebSocketClose: () => {
        if (this.generation !== gen || this.userId !== targetUser || this.client !== client) {
          return;
        }
        this.client = null;
        this.subscription = null;
        this.clearExpiryTimer();
        if (rejectedInThisAttempt) {
          return;
        }
        this.scheduleReconnect();
      },
      onWebSocketError: () => {
        // Close handler manages reconnect cleanly with backoff.
      },
    });

    this.client = client;
    try {
      client.activate();
    } catch {
      this.client = null;
      this.scheduleReconnect();
    }
  }

  private readonly handleOnline = () => {
    if (!this.userId || this.disabled || this.authFailed) return;
    this.attempt = 0;
    this.consecutiveRejects = 0;
    this.clearReconnectTimer();
    void this.connect();
    this.requestReconcile("online");
  };

  private readonly handleOffline = () => {
    if (!this.userId || this.disabled) return;
    this.clearReconnectTimer();
    this.deactivateClient();
    this.setStatus("offline");
  };

  private readonly handleFocus = () => {
    if (!this.userId || this.disabled || this.authFailed || !this.isOnline()) return;
    this.requestReconcile("focus");
    if (!this.client) {
      this.clearReconnectTimer();
      void this.connect();
    }
  };

  private readonly handleVisibility = () => {
    if (this.isVisible()) {
      this.handleFocus();
    }
  };

  private attachGlobalListeners(): void {
    if (this.listenersAdded || typeof window === "undefined") return;
    this.listenersAdded = true;
    window.addEventListener("online", this.handleOnline);
    window.addEventListener("offline", this.handleOffline);
    window.addEventListener("focus", this.handleFocus);
    document.addEventListener("visibilitychange", this.handleVisibility);
  }

  private detachGlobalListeners(): void {
    if (!this.listenersAdded || typeof window === "undefined") return;
    this.listenersAdded = false;
    window.removeEventListener("online", this.handleOnline);
    window.removeEventListener("offline", this.handleOffline);
    window.removeEventListener("focus", this.handleFocus);
    document.removeEventListener("visibilitychange", this.handleVisibility);
  }

  private openChannel(): void {
    if (typeof BroadcastChannel === "undefined" || this.channel) return;
    try {
      this.channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      this.channel.onmessage = (event: MessageEvent<{ type?: unknown }>) => {
        if (event.data?.type === "PING" && this.userId && !this.disabled && !this.authFailed) {
          this.requestReconcile("tab-sync");
        }
      };
    } catch {
      this.channel = null;
    }
  }

  private closeChannel(): void {
    if (!this.channel) return;
    try {
      this.channel.close();
    } catch {
      // Ignore close errors.
    }
    this.channel = null;
  }
}

export const chatSocketManager = new ChatSocketManager();
