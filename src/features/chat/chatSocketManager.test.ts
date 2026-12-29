// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chatSocketManager } from "./chatSocketManager";

const activateSpy = vi.fn();
const deactivateSpy = vi.fn();
const subscribeSpy = vi.fn();
let lastClientConfig: Record<string, unknown> | null = null;
let constructedCount = 0;

vi.mock("@stomp/stompjs", () => ({
  Client: class MockStompClient {
    constructor(config: Record<string, unknown>) {
      constructedCount += 1;
      lastClientConfig = config;
    }
    activate() {
      activateSpy();
    }
    deactivate() {
      deactivateSpy();
      return Promise.resolve();
    }
    subscribe(dest: string, cb: (msg: { body: string }) => void) {
      subscribeSpy(dest, cb);
      return { unsubscribe: vi.fn() };
    }
  },
}));

import type * as HttpModule from "@/lib/http";

vi.mock("@/lib/http", async () => {
  const actual = await vi.importActual<typeof HttpModule>("@/lib/http");
  return {
    ...actual,
    ensureAccessToken: vi.fn().mockResolvedValue("header.eyJleHAiOjQxMDI0NDQ4MDB9.sig"),
    refreshAccessToken: vi.fn().mockResolvedValue("header.eyJleHAiOjQxMDI0NDQ4MDB9.sig"),
  };
});

beforeEach(() => {
  vi.useFakeTimers();
  constructedCount = 0;
  lastClientConfig = null;
  activateSpy.mockClear();
  deactivateSpy.mockClear();
  subscribeSpy.mockClear();
});

afterEach(() => {
  chatSocketManager.stop();
  chatSocketManager.setReconcileHandler(null);
  vi.useRealTimers();
});

describe("ChatSocketManager", () => {
  it("avoids duplicate connections under React Strict Mode and sends case-sensitive Authorization header", async () => {
    const release1 = chatSocketManager.acquire("user-a");
    release1();
    const release2 = chatSocketManager.acquire("user-a");
    await vi.runAllTicks();
    vi.advanceTimersByTime(10);
    await Promise.resolve();

    expect(constructedCount).toBe(1);
    expect(activateSpy).toHaveBeenCalledTimes(1);
    expect((lastClientConfig?.connectHeaders as Record<string, string>)?.Authorization).toMatch(
      /^Bearer /,
    );

    release2();
    vi.advanceTimersByTime(10);
    expect(deactivateSpy).toHaveBeenCalledTimes(1);
  });

  it("buffers hints received during reconciliation and ignores malformed payloads", async () => {
    let resolveFirst: (() => void) | null = null;
    const reconcile = vi.fn(() => {
      if (!resolveFirst) {
        return new Promise<void>((resolve) => {
          resolveFirst = resolve;
        });
      }
      return Promise.resolve();
    });
    chatSocketManager.setReconcileHandler(reconcile);
    const release = chatSocketManager.acquire("user-b");
    await vi.runAllTicks();
    await Promise.resolve();

    (lastClientConfig?.onConnect as () => void)();
    expect(subscribeSpy).toHaveBeenCalledWith("/user/queue/chat-events", expect.any(Function));
    expect(reconcile).toHaveBeenCalledTimes(1);

    const onMessage = subscribeSpy.mock.calls[0][1] as (frame: { body: string }) => void;
    onMessage({ body: '{"version":2,"type":"CHAT_CHANGED"}' });
    onMessage({ body: "malformed" });
    onMessage({ body: '{"version":1,"type":"CHAT_CHANGED"}' });
    onMessage({ body: '{"version":1,"type":"CHAT_CHANGED"}' });

    // Finish first pass: buffered hints coalesce into exactly one follow-up pass.
    resolveFirst!();
    await vi.runAllTicks();
    await Promise.resolve();
    await Promise.resolve();
    expect(reconcile).toHaveBeenCalledTimes(2);
    release();
  });

  it("transitions to rest-only after repeated STOMP rejections and pauses while offline", async () => {
    const statuses: string[] = [];
    const unsub = chatSocketManager.subscribeStatus((s) => statuses.push(s));
    const release = chatSocketManager.acquire("user-c");
    await vi.runAllTicks();
    await Promise.resolve();

    for (let i = 0; i < 3; i += 1) {
      (lastClientConfig?.onStompError as () => void)();
      await vi.runAllTicks();
      await Promise.resolve();
    }
    expect(statuses).toContain("rest-only");

    window.dispatchEvent(new Event("offline"));
    expect(chatSocketManager.getStatus()).toBe("offline");

    unsub();
    release();
  });
});
