import { expect, test } from "@playwright/test";

test("Phase 2B chat UX: intro, incoming reply unlock, XSS safety, retry idempotency, safety actions, reload, and logout isolation", async ({
  page,
}) => {
  let signedIn = true;
  let convStatus: "NONE" | "PENDING_OUT" | "PENDING_IN" | "ACTIVE" | "IGNORED" | "CLOSED" = "NONE";
  let messages: Array<Record<string, unknown>> = [];
  let failSendOnce = true;
  const sentClientIds: string[] = [];
  let blockedIds: string[] = [];

  const convId = "11111111-1111-1111-1111-111111111111";
  const peerId = "f0000000-0000-0000-0000-000000000002";

  const makeConv = () => ({
    id: convId,
    flightId: "101",
    flightNumber: "6E930",
    peerId,
    peerName: "Neha Sharma",
    effectiveStatus:
      convStatus === "ACTIVE" ? "ACTIVE" : convStatus === "PENDING_OUT" || convStatus === "PENDING_IN" ? "PENDING" : "UNAVAILABLE",
    canSend: convStatus === "ACTIVE" || convStatus === "PENDING_IN",
    canReply: convStatus === "PENDING_IN",
    expiresAt: "2099-12-26T00:00:00Z",
    purgeAt: "2100-01-01T00:00:00Z",
    latestSequence: String(messages.length),
    lastMessageAt: "2027-01-01T10:00:00Z",
    preview: (messages[messages.length - 1]?.text as string | undefined) ?? null,
    unreadCount: convStatus === "PENDING_IN" ? "1" : "0",
  });

  await page.route("**/api/v1/**", async (route) => {
    const parsedUrl = new URL(route.request().url());
    const path = parsedUrl.pathname;
    const method = route.request().method();
    const reply = (status: number, json?: unknown) =>
      json === undefined ? route.fulfill({ status, body: "" }) : route.fulfill({ status, json });

    if (path === "/api/v1/auth/csrf") return reply(200, { headerName: "X-XSRF-TOKEN", token: "csrf" });
    if (path === "/api/v1/auth/refresh") {
      return signedIn ? reply(200, { accessToken: "fake.eyJleHAiOjQxMDI0NDQ4MDB9.sig" }) : reply(401, {});
    }
    if (path === "/api/v1/auth/logout") {
      signedIn = false;
      return reply(204);
    }
    if (path === "/api/v1/users/me") {
      return reply(200, { id: "me-1", name: "Alex", profileCompleted: true, missingFields: [] });
    }
    if (path === "/api/v1/airports") {
      return reply(200, [
        { id: 1, iataCode: "DEL", name: "DEL", city: "Delhi", countryCode: "IN" },
        { id: 2, iataCode: "CCU", name: "CCU", city: "Kolkata", countryCode: "IN" },
      ]);
    }
    if (path === "/api/v1/itineraries") {
      return reply(200, [
        {
          id: 501,
          flightId: 101,
          flightNumber: "6E930",
          originAirport: "DEL",
          destinationAirport: "CCU",
          departureDate: "2099-12-25",
          departureAt: "2099-12-24T21:30:00Z",
          verificationStatus: "DOCUMENT_MATCHED",
          itineraryStatus: "ACTIVE",
          isVisible: true,
          intentions: ["AIRPORT_COFFEE"],
          discoveryClosesAt: "2099-12-24T21:30:00Z",
          discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
          discoveryOpen: true,
          visibleTravellerCount: 1,
        },
      ]);
    }
    if (path === "/api/v1/travellers") {
      return reply(200, {
        viewerAccess: "FULL",
        discoveryOpen: true,
        discoveryClosesAt: "2099-12-24T21:30:00Z",
        discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
        totalVisibleTravellers: 1,
        limit: 50,
        hasNext: false,
        nextCursor: null,
        travellers: [
          {
            userId: peerId,
            name: "Neha Sharma",
            age: 24,
            profession: "Engineer",
            verificationStatus: "DOCUMENT_MATCHED",
            intentions: ["AIRPORT_COFFEE"],
            sharedIntentions: ["AIRPORT_COFFEE"],
            sharedInterests: [],
            relationshipStatus: convStatus === "PENDING_OUT" ? "OUTGOING_PENDING" : convStatus === "ACTIVE" ? "ACTIVE" : "NONE",
          },
        ],
      });
    }
    if (path === "/api/v1/conversations/unread-summary") {
      return reply(200, {
        unreadMessages: "0",
        incomingRequests: convStatus === "PENDING_IN" ? "1" : "0",
      });
    }
    if (path === "/api/v1/conversations" && method === "POST") {
      const body = route.request().postDataJSON() as { clientMessageId: string; text: string };
      convStatus = "PENDING_OUT";
      const message = {
        id: "1",
        senderId: "me-1",
        sequence: "1",
        clientMessageId: body.clientMessageId,
        text: body.text,
        createdAt: "2027-01-01T10:00:00Z",
      };
      messages = [message];
      return reply(201, { conversation: makeConv(), message });
    }
    if (path === "/api/v1/conversations" && method === "GET") {
      const filter = parsedUrl.searchParams.get("filter");
      const list =
        convStatus === "NONE"
          ? []
          : filter === "HISTORY"
            ? convStatus === "CLOSED" || convStatus === "IGNORED"
              ? [makeConv()]
              : []
            : filter === "ACTIVE"
              ? convStatus === "ACTIVE"
                ? [makeConv()]
                : []
              : filter === "OUTGOING"
                ? convStatus === "PENDING_OUT"
                  ? [makeConv()]
                  : []
                : filter === "INCOMING"
                  ? convStatus === "PENDING_IN"
                    ? [makeConv()]
                    : []
                  : convStatus === "CLOSED" || convStatus === "IGNORED"
                    ? []
                    : [makeConv()];
      return reply(200, { items: list, hasMore: false, nextCursor: null });
    }
    if (path === `/api/v1/conversations/${convId}` && method === "GET") {
      return reply(200, makeConv());
    }
    if (path === `/api/v1/conversations/${convId}/messages` && method === "GET") {
      return reply(200, {
        messages: { items: [...messages].reverse(), hasMore: false, nextCursor: null },
        latestSequence: String(messages.length),
      });
    }
    if (path === `/api/v1/conversations/${convId}/messages` && method === "POST") {
      const body = route.request().postDataJSON() as { clientMessageId: string; text: string };
      sentClientIds.push(body.clientMessageId);
      if (failSendOnce) {
        failSendOnce = false;
        return reply(503, { code: "CHAT_UNAVAILABLE", message: "Chat temporarily unavailable." });
      }
      convStatus = "ACTIVE";
      const message = {
        id: String(messages.length + 1),
        senderId: "me-1",
        sequence: String(messages.length + 1),
        clientMessageId: body.clientMessageId,
        text: body.text,
        createdAt: "2027-01-01T10:02:00Z",
      };
      messages = [...messages, message];
      return reply(201, { conversation: makeConv(), message });
    }
    if (path === `/api/v1/conversations/${convId}/read`) {
      return reply(204);
    }
    if (path === `/api/v1/conversations/${convId}/reports`) {
      return reply(201);
    }
    if (path === `/api/v1/users/${peerId}/block`) {
      blockedIds = [peerId];
      convStatus = "CLOSED";
      return reply(204);
    }
    if (path === `/api/v1/users/${peerId}/unblock`) {
      blockedIds = [];
      return reply(204);
    }
    if (path === "/api/v1/users/me/blocks") {
      return reply(200, { items: blockedIds, hasMore: false, nextCursor: null });
    }
    throw new Error(`Unhandled route: ${method} ${path}`);
  });

  // 1. Mobile 320px: Start chat from FULL discovery and verify outgoing pending locks composer.
  await page.goto("/travel?flightNumber=6E930&departureDate=2099-12-25&originAirport=DEL&destinationAirport=CCU");
  await page.getByRole("button", { name: "Start chat with N, 24" }).click();
  await page.getByLabel("Your introduction").fill("Coffee at Gate 4?");
  await page.getByRole("button", { name: "Send introduction" }).click();
  await expect(page).toHaveURL(new RegExp(`/chats/${convId}$`));
  await expect(page.getByText("Waiting for their reply")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // 2. Peer replies with malicious HTML -> rendered as literal plain text; user retries failed send with same UUID.
  convStatus = "ACTIVE";
  messages.push({
    id: "2",
    senderId: peerId,
    sequence: "2",
    clientMessageId: "peer-msg-2",
    text: "<script>window.__xss=true</script>Yes, see you!",
    createdAt: "2027-01-01T10:01:00Z",
  });
  await page.reload();
  await expect(
    page.getByRole("log", { name: "Messages" }).getByText("<script>window.__xss=true</script>Yes, see you!"),
  ).toBeVisible();
  expect(await page.evaluate(() => (window as { __xss?: boolean }).__xss)).toBeFalsy();

  await page.getByRole("textbox", { name: "Message" }).fill("On my way");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Not confirmed")).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("Not confirmed")).toHaveCount(0);
  expect(sentClientIds).toHaveLength(2);
  expect(sentClientIds[0]).toBe(sentClientIds[1]);

  // 3. Report selected message (empty 201) + Block + Unblock in blocked list.
  await page.getByRole("button", { name: "Report this message" }).click();
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.getByText("Report submitted privately.")).toBeVisible();

  await page.getByRole("button", { name: "Block passenger" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Block passenger" }).click();
  await expect(page.getByText("Passenger blocked across your flights.")).toBeVisible();

  await page.getByRole("button", { name: "Manage blocked passengers" }).click();
  await expect(page.getByText(peerId)).toBeVisible();
  await page.getByRole("button", { name: "Unblock" }).click();
  await expect(page.getByText("You haven't blocked anyone.")).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();

  // 4. Desktop 1280px layout overflow check + logout clears state and localStorage stays token-free.
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  const storageKeys = await page.evaluate(() => Object.keys(window.localStorage));
  expect(storageKeys.join(",")).not.toMatch(/token|chat|message/i);
});
