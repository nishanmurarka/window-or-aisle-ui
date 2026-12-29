# WindowOrAisle — Phase 2B Frontend Integration Progress (Final)

- **Updated:** 2026-12-30 (IST)
- **UI repository:** `d:\window-or-aisle\window-or-aisle-ui` (base `cb34e12`)
- **Backend repository (verified read-only, zero changes made in 2B):** `d:\window-or-aisle\window-or-aisle-api` (`f-api-2a`, base `2c3dcf0`, verified Java 21 / PG17 Phase 2A build)
- **New dependency:** `@stomp/stompjs` (only added dependency; React 19, TypeScript, React Router 7, TanStack Query 5, and existing CSS design tokens reused)
- **Commits/pushes/merges/deploys:** None performed

---

## 1. Milestones Completed (M1–M7)

| Milestone | Status | Summary |
|---|---|---|
| M1 — Audit & contracts | **Completed** | Verified UI & backend DTOs/controllers/WS config; baseline 57/57 passing; documented contract findings below |
| M2 — Product UI | **Completed** | Added `Chats` tab (desktop header + 5-column mobile bottom nav) with server-authoritative unread badge; responsive split inbox/thread layout; 2 inbox tabs (`Active` = all open threads, `Hidden` = `HISTORY`); `relationshipStatus` CTAs on eligible `FULL` discovery cards; `IntroDialog` |
| M3 — Messaging & cache | **Completed** | Stable `crypto.randomUUID()` per logical send (reused on retry, rotated on edit), optimistic pending/retryable/failed bubbles, `BigInt` decimal-string sequence comparisons & badge summation, contiguous sequence & gap tracking, scroll-anchor preservation on `Load older`, smart auto-scroll + `New messages` pill, debounced monotonic `PATCH /read`, user-scoped non-persistent TanStack Query keys |
| M4 — Realtime STOMP | **Completed** | Single app-level `ChatSocketManager` per tab using native WebSocket + STOMP 1.2 (`ws(s)://<apiOrigin>/api/v1/ws`), case-sensitive `Authorization: Bearer <jwt>`, exact `/user/queue/chat-events` subscription only, strict `{"version":1,"type":"CHAT_CHANGED"}` validation, coalesced dirty-buffered reconciliation, 30–60s jittered foreground poll |
| M5 — Reliability & auth | **Completed** | Strict Mode deferred release, exponential backoff + jitter (1s–30s cap, zero parallel timers), offline/online/focus/visibility handling, proactive token-expiry reconnect via coordinated `refreshAccessToken()`, tab-cap/repeated-reject `rest-only` fallback, `BroadcastChannel("window-or-aisle-chat")` lightweight cross-tab sync, logout/session-expiry/account-switch teardown & cache purge, **verified against real Spring Boot process kill & restart** |
| M6 — Safety & privacy | **Completed** | Ignore & Block confirmation dialogs, private Report dialog (selected peer message only, empty `201`), Blocked passengers management dialog with Unblock, plain-text rendering only (zero `dangerouslySetInnerHTML`, XSS-tested), `404` purged-conversation eviction & redirect, disabled `503` isolation, zero tokens/messages in `localStorage` |
| M7 — Verification | **Completed (local)** | `typecheck`, `lint`, Vitest (`18` files / `70` tests), `vite build`, Playwright E2E (`2` specs, 320px/360px/1280px), and live Spring Boot + PG17 + real restart recovery test all passed |

---

## 2. Contract Verification Decisions & Integration Notes

1. **Empty `201` on `POST /conversations/{id}/reports`:** Updated `rawRequest()` in `src/lib/http.ts` to read response text and return `undefined` when empty (previously only `204` skipped `response.json()`, which would throw `SyntaxError`).
2. **`Retry-After` & `conversationId` extraction:** Extended `ApiError` optionally with `retryAfterSeconds` (delta seconds or HTTP-date) and `conversationId` (from `409 CONVERSATION_EXISTS`).
3. **Shared `503 CHAT_UNAVAILABLE` code (backend contract note, unchanged):** Backend returns `CHAT_UNAVAILABLE` for both disabled chat (`"Chat is unavailable."`) and transient DB outage (`"Chat temporarily unavailable."`), plus `PROCESSING_UNAVAILABLE` for busy admission. UI matches exact disabled message to pause WS reconnects calmly while preserving Phase 1 flows and cached history on transient outages.
4. **Resolving discovery conversation IDs without inventing endpoints:** `TravellerDiscoveryResponse` omits `flightId` and `conversationId`. UI reads `flightId` from the caller's matched `SavedTripRecord` (`GET /api/v1/itineraries`) and resolves existing conversations via bounded `GET /api/v1/conversations?filter=...&limit=100` scans (up to 5 pages), never sending duplicate `POST` requests.
5. **No `initiatorId` on `Conversation` DTO:** Derived solely from server capabilities (`ACTIVE && canSend` = active; `PENDING && canReply` = incoming; `PENDING && !canReply` = outgoing; `UNAVAILABLE` = read-only history).
6. **Zero persistent credentials or private cache:** `accessToken` remains strictly in memory (`getAccessToken()` / `ensureAccessToken()`), TanStack Query has no persistence plugin, and `BroadcastChannel` sends only `{ type: "PING" }`.

---

## 3. Defects Found & Fixed During Phase 2B Testing

1. **`ChatsPage.tsx` debounced read marker cancellation:** `useEffect` depending on the full `chat` context object tore down and cancelled `readTimerRef` whenever unrelated context fields updated. Fixed by destructuring stable `useCallback` functions (`setActiveConversationId`, `setActiveInboxFilter`, etc.).
2. **Mobile 320px hidden report/status notice:** `notice` was rendered only inside `.chat-sidebar`, which is hidden when `.chat-shell--thread-open` is active below 820px (caught by Playwright at 320px). Fixed by displaying `notice` inside `.chat-thread` when a thread is open and inside `.chat-sidebar` on the inbox view.
3. **Contiguous sequence seeding on latest page:** When a conversation had >30 messages, `computeContiguousSequence("0", [31..60])` stayed at `"0"` because seq `1` wasn't in the tail slice. Added `seedFromFirst` used strictly when seeding the initial/latest page (never during `afterSequence` catch-up).
4. **ESLint `@typescript-eslint/consistent-type-imports`:** Replaced inline `import("@/lib/http")` type annotation in `chatSocketManager.test.ts` with top-level `import type`.

---

## 4. Changed & Added Files (`window-or-aisle-ui`)

### Modified (21)
- `package.json`, `package-lock.json` (added `@stomp/stompjs`)
- `src/lib/env.ts`, `src/lib/api-error.ts`, `src/lib/http.ts`, `src/lib/query-client.ts`
- `src/types/travel.ts`, `src/components/Icon.tsx`
- `src/app/App.tsx`, `src/app/RouteGuards.tsx`, `src/features/auth/useAuth.ts`
- `src/layouts/AppShell.tsx`, `src/layouts/Header.tsx`, `src/layouts/MobileBottomNav.tsx`
- `src/features/chat/ChatsPage.tsx`
- `src/features/travel/TravellerCard.tsx`, `src/features/travel/TravellerResults.tsx`, `src/features/travel/TravelPage.discovery.test.tsx`
- `src/styles/layout.css`, `src/styles/features.css`
- `e2e/journey.spec.ts`

### Added (10)
- `src/features/chat/types.ts`, `src/features/chat/api.ts`, `src/features/chat/chatSocketManager.ts`, `src/features/chat/ChatProvider.tsx`, `src/features/chat/ChatDialogs.tsx`
- `src/features/chat/chatTypes.test.ts`, `src/features/chat/chatSocketManager.test.ts`, `src/features/chat/ChatsPage.test.tsx`
- `e2e/chat.spec.ts`
- `phase-2b-progress.md`

---

## 5. Executed Test Evidence

| Command / Verification | Result |
|---|---|
| `npm run typecheck` | PASS (`tsc --noEmit`, 0 errors) |
| `npm run lint` | PASS (`eslint src`, 0 errors, 0 warnings) |
| `npm test` (Vitest) | PASS (**18 test files, 70 tests passed**) — includes `chatTypes.test.ts` (7), `chatSocketManager.test.ts` (3), `ChatsPage.test.tsx` (3), plus all Phase 1 tests |
| `npm run build` | PASS (`vite build` in 2.26s) |
| `$env:PLAYWRIGHT_CHANNEL="chrome"; npm run e2e` | PASS (**2/2 specs passed in 16.6s**) — `e2e/chat.spec.ts` and `e2e/journey.spec.ts` (320px/360px mobile & 1280px desktop, XSS escaping, UUID retry idempotency, empty `201` report + visible mobile notice, block/unblock, zero token/message `localStorage`) |
| Live backend + PG17 + real process restart (`scratch/verify-live-restart.mjs`) | PASS (7/7 steps) — real Spring Boot JAR (`CHAT_ENABLED=true`, port 18080) + PG17.12 (`5433`) + Vite UI (`5174`), User A intro, User C `404`, User B reply unlocking A live via STOMP, **real backend process kill**, disconnect state preserving history, **fresh backend restart**, seq 3 auto-recovered with **zero manual reload** and zero duplicates, reload durability verified, synthetic rows cleaned up |

Note: Default `npm run e2e` without `PLAYWRIGHT_CHANNEL=chrome` failed because Playwright's bundled headless shell binary is not installed on this host; running with system Chrome (`PLAYWRIGHT_CHANNEL=chrome`) executed both specs cleanly.

---

## 6. Operator Notes & Remaining Phase 2D External Gates (NOT Passed Locally)

- **Feature flag:** Keep `CHAT_ENABLED=false` in production until all Phase 2D gates pass.
- **Unverified / external items (NOT completed locally):**
  - Caddy `wss://` `101 Switching Protocols` upgrade, TLS, `/api/v1/ws` SPA-fallback exclusion, and `CHAT_TRUSTED_PROXIES` matched to live Caddy CIDR.
  - Staging container-replacement smoke test.
  - 25 / 100 / 250 / 500 concurrent socket ramp, mixed discovery/auth/OCR/chat load, reconnect bursts, 30–60 minute soak, and latency/heap baselines.
  - Moderation ownership, restricted staff reviewer DB roles/audit logging, report retention approval, account-deletion policy, and retention scheduler activation (Phase 2D).
  - Real Google OAuth cookie rotation test across 2 live browsers on the deployed origin (local restart test mocked only `/auth/csrf` and `/auth/refresh` using ephemeral RS256 JWTs signed for synthetic users).
  - Same-flight traveller notifications and persistent outbox remain Phase 2C.
- **Draft durability note:** Confirmed messages persist in PostgreSQL; unconfirmed pending sends and unsent drafts live strictly in memory and are cleared on hard reload.
- **Backend contract defect worth considering later (optional, not changed):** Splitting `503 CHAT_DISABLED` from transient `503 CHAT_UNAVAILABLE` (currently distinguished by message string) would make feature-flag detection more resilient.
