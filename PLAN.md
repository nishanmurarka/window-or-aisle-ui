# WindowOrAisle — Frontend itinerary verification and gated traveller discovery

## 1. Objective

Extend the existing React/TypeScript frontend so users can search for fellow travellers as they do today, but can only unlock the permitted expanded-profile view and request a connection after successfully matching a ticket barcode to their selected flight. A successful match also saves the itinerary and makes it available in My Trips. A failed document match saves an UNVERIFIED itinerary and provides a retry path.

Verification is specific to an itinerary (not a global account badge). The current backend matches flight identity only, not passenger name or booking ownership. Use clear wording such as "Ticket matched" rather than claiming airline-confirmed identity. A matched ticket alone does not prove the account holder is a passenger.

## 2. Before implementing

- Read AGENTS.md, inspect the existing React components, routes, existing traveller search / profile cards, My Trips page, authentication, API client, TanStack Query setup, UI system, styles and tests.
- Keep the current flight selection and search flow; reuse existing components instead of redesigning the application.
- Review the backend Swagger/current API contracts; the backend verification plan specifies POST /api/v1/itineraries/verify. Do not assume other endpoints or response properties are implemented.
- Frontend repository only. If backend permissions, trip lists, profile detail, connections or chat APIs are missing, document the exact contract/blocker; do not fake success or implement unsupported frontend-only authorization.
- Do not introduce another state-management library or unnecessary dependencies.

## 3. Core user journey

1. User selects origin, destination, departure date and flight using the current flight search.
2. User searches for fellow travellers. Preserve the existing result layout, but render only server-authorized preview information for the selected flight.
3. Show a contextual banner above the results: "Travelling on this flight? Match your ticket to unlock profiles and connections."
4. Clicking "Verify my trip", a locked "View profile", or a locked "Connect" opens the same ticket upload dialog. No need to navigate away or select the flight again.
5. User uploads PDF, JPG or PNG and submits. The frontend sends selected flight identity and original file to the existing verification endpoint.
6. If DOCUMENT_MATCHED is persisted, refresh My Trips and the selected flight's access/discovery data. Keep the user on their search results; allow expanded profiles and connection requests only when the backend explicitly authorizes those actions. Show a small success message and a link to My Trips.
7. If UNVERIFIED is persisted, keep profiles and interactions locked; show a meaningful retry message and add the saved trip under a clearly labelled "Needs verification" section of My Trips.
8. User can opt in to appear to fellow travellers. Matching a ticket does not automatically publish the user's own profile.
9. An eligible user can request a connection with another eligible traveller on this flight. Chat opens only after mutual consent and backend authorization. If connection/chat APIs are not implemented yet, do not present working-looking buttons; show an honest unavailable state or leave them out pending implementation.

## 4. Traveller search results UI

### Before matching the ticket

- Selected flight summary remains visible: airline/flight number, source, destination and local departure date.
- Render traveller count and safe, server-authorized anonymous/limited previews (e.g. aggregate professions/interests where appropriate). Do not expose identifiable names, photos, full bios, direct contacts or stable profile identifiers to users without access. If no safe preview data is available, use count only rather than inventing individual cards.
- Existing basic results can remain only if the backend explicitly permits that data for unverified viewers. CSS blur/hidden DOM is not privacy protection.
- Keep the verification CTA visible even when no travellers are registered; users should still be able to save a trip and discover others later.
- Clicking a locked action opens the verification dialog rather than requesting expanded data or starting a connection.

Example layout (adapt to existing style; sample content only):

```text
BLR → CCU • 6E 3451 • 25 Dec
----------------------------------------------------
8 travellers on this flight

  Match your ticket to unlock profiles and connections
  [Verify my trip]
----------------------------------------------------
  Anonymous preview               [Locked profile]
  Anonymous preview               [Locked profile]
```

### After matching and server granting access

- Replace the verification CTA with a "Ticket matched" status and "View in My Trips".
- Refresh authorised traveller results; no full page reload.
- Render permitted profile details and connection states. Show profile photo/display name only where permitted by backend policy and the other person's visibility consent.
- Clearly separate ticket-matched status from proof of identity.
- Provide per-profile View profile and Connect actions. When chat is available, show Message only for accepted connections and currently authorized users.
- Continue to apply block/report, visibility, itinerary-status and expiry rules as returned by backend. Do not allow one flight's matching status to unlock another flight.
- If the backend permits only limited data after document matching, honour that restriction; do not portray a stronger verification level or bypass it.

## 5. Ticket verification dialog

Use existing modal/dialog primitives; implement responsive, keyboard-accessible interactions with focus management and screen-reader status announcements.

Content:
- Title: "Verify your trip"
- Selected flight summary (read-only) so the user can confirm the exact flight.
- Instruction: "Upload your flight ticket or boarding pass with a readable barcode."
- Dropzone / choose file control with PDF, JPEG, PNG accepted; default limit 5 MB, align with backend configuration.
- Show selected filename, size, remove/replace action and one submit button.
- Explain document processing briefly; do not promise identity verification or file deletion beyond actual backend behavior.

States:
- Idle: no file selected; disable submit.
- Ready: valid file selected.
- Uploading/scanning: show indeterminate progress or actual upload progress when provided; disable duplicate submission; prevent stale updates if dialog closes or flight changes.
- Matched: show "Ticket matched. Trip saved." Refresh My Trips/access, unlock only server-authorized actions; allow returning to the same flight and optionally revisit the intended profile action.
- Unverified: show "Trip saved. We couldn't match your ticket. Upload a clearer or correct ticket to unlock profiles." Display useful mismatch reason if returned, without personal/PNR data; allow retry now or later.
- Invalid file/request: display actionable validation message; no claim that a trip was saved.
- Network/server failure: display a retry message; reconcile trip list after ambiguous timeout in case persistence succeeded.

Do not retain uploaded files or raw barcode values in localStorage, sessionStorage, analytics, logs, persistent Query caches or URLs. Release object URLs and file references when no longer needed. Never send ticket contents to third-party scanners.

## 6. Frontend verification API integration

Use the existing authenticated API client and TanStack Query mutation. Paths below must be checked against actual Swagger.

```http
POST /api/v1/itineraries/verify
Content-Type: multipart/form-data
```

```typescript
interface FlightIdentity {
  flightNumber: string;
  originAirport: string;
  destinationAirport: string;
  departureDate: string; // YYYY-MM-DD, local date at origin
}

async function verifyItinerary(flight: FlightIdentity, file: File) {
  const form = new FormData();
  form.append("file", file);
  form.append("flightNumber", flight.flightNumber);
  form.append("originAirport", flight.originAirport);
  form.append("destinationAirport", flight.destinationAirport);
  form.append("departureDate", flight.departureDate);
  return api.post("/api/v1/itineraries/verify", form);
}
```

Let the browser/API client set the multipart boundary; do not send JSON, user ID, PNR, passenger name, or a client-generated verification status. Adapt response unwrapping to the existing client.

Illustrative persisted response:

```json
{
  "itineraryId": 501,
  "flightId": 101,
  "verificationStatus": "DOCUMENT_MATCHED",
  "verificationMethod": "BARCODE"
}
```

A failed match can still return HTTP 200/201:

```json
{
  "itineraryId": 501,
  "flightId": 101,
  "verificationStatus": "UNVERIFIED",
  "verificationOutcome": "REJECTED",
  "mismatchedFields": ["flightNumber"]
}
```

- Distinguish persisted verificationStatus from the outcome of the latest attempt. An already matched trip may retain its status after a failed re-verification; do not downgrade it locally.
- Treat HTTP success as successful persistence, not automatically a successful match. Use the actual DTO.
- Handle 400, 401, 403, 413, 415, transient provider failures, unknown statuses and network errors. Unknown states are locked by default.
- The verification endpoint already registers the itinerary for both document match and normal mismatch/inconclusive outcomes. Do not call POST /api/v1/itineraries again after verification.

## 7. My Trips UI

Use existing list endpoint and My Trips page/navigation. If not yet available, document the required authenticated list contract and do not present local client state as persisted data.

Recommended sections:
- Upcoming trips: matched itinerary with flight details, "Ticket matched" label, View travellers action and visibility control if supported.
- Needs verification: privately saved UNVERIFIED trip with "Verify ticket" action. Do not show this trip to others. This is intentional because failed matching already persists the record in the backend.
- Past/cancelled trips: follow existing lifecycle UI; no new flight networking access merely because a previous match exists.

Trip cards should include flight number, route, local departure date, itinerary status and verification status. Use the existing internal IDs returned by the backend. Selecting "View travellers" navigates to the existing search/results route pre-populated with the trip's canonical identity. Selecting "Verify ticket" opens the same verification dialog using that trip's identity. Re-verification updates the same card rather than adding a new one.

Do not save search-only flights in My Trips. Show persisted records only. If successful registration is confirmed but fetching the list fails, show the saved status and a reload action; do not infer missing trips or register again.

## 8. Connection and chat UI

Assumed UX: request/accept before chat (consent-based); do not implement a new chat transport in this task.

| Server-confirmed state | UI action |
|---|---|
| No document match/access | Verify trip (locked) |
| Eligible, no request | Connect |
| Outgoing request pending | Requested (disable duplicate action) |
| Incoming request | Accept / decline if supported |
| Accepted + chat permitted | Message / Open chat |
| Declined, blocked, expired, cancelled or unavailable | No unauthorized connection/message action |

Scope connection requests to the selected flight and intended traveller; use actual API response state. Do not use arbitrary user IDs from preview cards to fetch profiles. Show pending/error states, prevent duplicate requests, and do not claim request delivery until confirmed. Do not automatically send a request after ticket verification; return the user to the intended action and let them confirm. Existing accepted chat may have retention rules independent of the trip; follow backend-defined permissions rather than guessing.

If these features are future work, integrate only the verified-state gating and navigation to existing supported connection/chat functionality. Document missing API requirements:
- authenticated current user's trip/access status for the selected flight
- safe preview vs authorized expanded profiles endpoint or response modes
- listing user's saved trips and ticket retry state
- opt-in itinerary visibility update
- connection creation, acceptance/decline, connection state, and authorized chat access

Exact route names, resource identifiers and DTOs must come from existing backend implementation. Do not invent endpoints or silently mock production requests.

## 9. Cache, state and access control

- Keep selected flight identity in existing route/search state; use all four canonical fields in query keys until a persisted internal flightId is available.
- Query keys must distinguish authenticated account, flight identity and access scope (preview vs expanded). Reset relevant state on selection changes; switching flights must not reuse previous access permissions.
- On successful verification mutation (including UNVERIFIED persistence), invalidate/refetch My Trips and selected-flight access/traveller queries. Only enable expanded-query requests once authorized status is known from backend. Keep old limited results visible while refreshing where safe.
- Persisted server state is the source of truth, not a React boolean. Restore access on refresh by fetching current trip status/permissions. Clear sensitive caches on logout/account switch, visibility/access revocation, itinerary cancellation or expiry.
- Treat 401/403 on profile/connection/chat endpoints as actual access loss; re-fetch access and render locked state. Never retry restricted endpoints indefinitely or use stale expanded data.
- Do not expose names/full profiles in initial JSON then merely hide them with CSS. Backend authorization must enforce ownership, active same-flight membership, document status, consent, blocking and connection state. A direct URL or modified frontend must not bypass these restrictions.
- Since name and year may not be independently proven by the barcode, ticket matching is limited evidence; avoid revealing private contact details or other sensitive itinerary information as a consequence of matching alone.

Suggested component boundaries (adapt to existing structure):
- TravellerResults / TravellerPreviewCard / TravellerProfileCard
- TripVerificationBanner / VerifyTripDialog
- useVerifyItinerary mutation / useTripAccess query
- MyTrips / TripCard / VerificationStatusBadge
- ConnectionAction (only supported backend capabilities)

## 10. Implementation order and tests

1. Inspect current routes, contracts and reusable UI; identify gaps in backend support.
2. Implement safe preview and reusable verification dialog, file validation and mutation.
3. Integrate itinerary-specific status, cache invalidation and My Trips sections.
4. Integrate authorized profile expansion and supported connection/chat actions; enforce state restrictions.
5. Validate mobile/desktop layout, keyboard interaction, loading/error/empty states, and run tests/typecheck/build.

Tests:
- Search-only flight never registers a trip.
- Unregistered/unverified users see only allowed previews, not expanded details or message/connection controls.
- Verify CTA works with or without existing travellers; exact selected identity and file are sent.
- Matched response refreshes trip list and permits expanded access only when server authorizes it; a 200 UNVERIFIED response saves a private locked trip.
- Failed/unreadable barcode can be retried from results or My Trips; no duplicate POST to ordinary registration.
- Invalid/oversized file, mismatch, authentication, server failure, slow request, and ambiguous timeout.
- Switching flights, refreshing or signing out does not leak or reuse another account/flight's access.
- Concurrent/stale response cannot unlock wrong flight. Existing matched status survives a failed retry if backend preserves it.
- Visibility opt-in independent of document matching; profiles respect consent.
- Pending/accepted/declined/blocked/expired connection states; chat only when actually authorized.
- No sensitive data in browser storage, logs, telemetry or hidden DOM. Deep-link access denied safely.
- TypeScript check, existing unit/integration tests and production build pass.

## 11. Completion criteria

Users can discover safe previews, match a ticket within the same search context, see the persisted trip in My Trips, and unlock only server-permitted profile/connection/chat actions for that itinerary. Failed matches retain a private UNVERIFIED trip with a clear retry route. Existing search and authentication still work. No backend authorization bypass, false identity-verification claims or fake functionality.

Do not modify the backend or commit/push automatically. Summarize changes, actual endpoints used, backend gaps, tests, UI states and any deviations from this plan.
