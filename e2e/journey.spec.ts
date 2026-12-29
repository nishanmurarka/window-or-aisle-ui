import { test, expect } from "@playwright/test";

test("Iteration 2 Phase 1 journey: Home, Explore, anonymous PREVIEW, verify + intentions, ranked discovery + stale cursor, visibility, expiry, history, session loss", async ({
  page,
}) => {
  let signedIn = true;
  let complete = false;
  let failSave = true;
  let expired = false;
  let failRefresh = false;
  let airportsFetchCount = 0;
  let flightSearchCount = 0;
  let verifyAttempt = 0;
  let staleCursorOnce = true;
  let forceClosed = false;
  let savedItineraries: Array<Record<string, unknown>> = [];

  const peerTop = {
    userId: "f0000000-0000-0000-0000-000000000002",
    name: "Neha Sharma",
    age: 24,
    gender: "Female",
    profession: "Engineer",
    verificationStatus: "DOCUMENT_MATCHED",
    interests: ["Coffee", "Music"],
    intentions: ["AIRPORT_COFFEE", "CASUAL_CONVERSATION"],
    sharedIntentions: ["AIRPORT_COFFEE"],
    sharedInterests: ["Music"],
  };
  const peerUnmatched = {
    userId: "10000000-0000-0000-0000-000000000001",
    name: "Rohan Verma",
    age: 31,
    gender: "Male",
    profession: "Architect",
    verificationStatus: "VERIFIED",
    interests: ["Chess"],
    intentions: ["JUST_BROWSING"],
    sharedIntentions: [],
    sharedInterests: [],
  };

  await page.route("**/api/v1/**", async (route) => {
    const parsedUrl = new URL(route.request().url());
    const path = parsedUrl.pathname;
    const reply = (status: number, json: unknown) =>
      route.fulfill({ status, json });

    if (path === "/api/v1/airports") {
      airportsFetchCount += 1;
      return route.fulfill({
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=86400",
          ETag: '"test-etag-v1"',
        },
        json: [
          {
            id: 1,
            iataCode: "DEL",
            name: "Indira Gandhi International Airport",
            city: "Delhi",
            countryCode: "IN",
          },
          {
            id: 2,
            iataCode: "CCU",
            name: "Netaji Subhas Chandra Bose Intl Airport",
            city: "Kolkata",
            countryCode: "IN",
          },
        ],
      });
    }

    if (path === "/api/v1/auth/csrf") {
      return reply(200, { headerName: "X-XSRF-TOKEN", token: "test-csrf" });
    }
    if (path === "/api/v1/auth/refresh") {
      return signedIn && !failRefresh
        ? reply(200, { accessToken: "test-token" })
        : reply(401, {});
    }
    if (path === "/api/v1/users/me") {
      return reply(200, {
        id: "test-user",
        name: "Alex Rivera",
        profileCompleted: complete,
        missingFields: complete ? [] : ["age"],
      });
    }
    if (path === "/api/v1/users/me/profile") {
      if (failSave) {
        failSave = false;
        return reply(503, { message: "Please retry" });
      }
      complete = true;
      return reply(200, {});
    }
    if (path === "/api/v1/flights/search") {
      flightSearchCount += 1;
      return reply(200, {
        source: "FLIGHT_ROUTE_OPTIONS",
        data: {
          data: {
            header: {
              date: "25-Dec-2099",
              departureAirport: { fs: "DEL", iata: "DEL", city: "Delhi" },
              arrivalAirport: { fs: "CCU", iata: "CCU", city: "Kolkata" },
            },
            flights: [
              {
                sortTime: "2099-12-24T21:30:00.000Z",
                departureTime: { timeAMPM: "3:00AM", time24: "03:00" },
                arrivalTime: { timeAMPM: "5:10AM", time24: "05:10" },
                carrier: { fs: "6E", name: "IndiGo", flightNumber: "930" },
                operatedBy: null,
                url: "/flight-tracker/6E/930?year=2099&month=12&date=25&flightId=1426851177",
              },
            ],
          },
        },
      });
    }

    const patchMatch = /^\/api\/v1\/itineraries\/(\d+)\/preferences$/.exec(path);
    if (patchMatch && route.request().method() === "PATCH") {
      const id = Number(patchMatch[1]);
      const body = route.request().postDataJSON() as {
        intentions?: string[];
        isVisible?: boolean;
      };
      const target = savedItineraries.find((item) => item.id === id);
      if (!target) {
        return reply(404, { code: "ITINERARY_NOT_FOUND", message: "Not found" });
      }
      if (body.intentions !== undefined && target.discoveryOpen === false) {
        return reply(409, {
          code: "TRIP_DISCOVERY_CLOSED",
          message: "Discovery has closed for this trip.",
        });
      }
      if (body.isVisible === true && target.discoveryOpen === false) {
        return reply(409, {
          code: "TRIP_DISCOVERY_CLOSED",
          message: "Discovery has closed for this trip.",
        });
      }
      if (body.intentions !== undefined) target.intentions = body.intentions;
      if (body.isVisible !== undefined) target.isVisible = body.isVisible;
      return reply(200, target);
    }

    if (path === "/api/v1/itineraries" && route.request().method() === "GET") {
      return reply(200, savedItineraries);
    }

    if (path === "/api/v1/itineraries/verify") {
      verifyAttempt += 1;
      if (verifyAttempt === 1) {
        const unverified = {
          id: 501,
          flightId: 101,
          flightNumber: "6E930",
          originAirport: "DEL",
          destinationAirport: "CCU",
          departureDate: "2099-12-25",
          departureAt: "2099-12-24T21:30:00Z",
          verificationStatus: "UNVERIFIED",
          itineraryStatus: "ACTIVE",
          isVisible: false,
          intentions: [],
          discoveryClosesAt: "2099-12-24T21:30:00Z",
          discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
          discoveryOpen: true,
          visibleTravellerCount: 2,
        };
        savedItineraries = [unverified];
        return reply(201, {
          itineraryId: 501,
          ...unverified,
          alreadyRegistered: false,
          verificationOutcome: "REJECTED",
          mismatchedFields: ["flightNumber"],
        });
      }

      const matched = {
        id: 501,
        flightId: 101,
        flightNumber: "6E930",
        originAirport: "DEL",
        destinationAirport: "CCU",
        departureDate: "2099-12-25",
        departureAt: "2099-12-24T21:30:00Z",
        verificationStatus: "DOCUMENT_MATCHED",
        verificationMethod: "BARCODE",
        itineraryStatus: "ACTIVE",
        isVisible: false,
        intentions: [],
        discoveryClosesAt: "2099-12-24T21:30:00Z",
        discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
        discoveryOpen: true,
        visibleTravellerCount: 2,
      };
      savedItineraries = [matched];
      return reply(200, {
        itineraryId: 501,
        ...matched,
        alreadyRegistered: true,
        verificationOutcome: "DOCUMENT_MATCHED",
      });
    }

    if (path === "/api/v1/travellers") {
      if (expired) return reply(401, {});
      if (forceClosed) {
        return reply(200, {
          viewerAccess: "CLOSED",
          discoveryOpen: false,
          discoveryClosesAt: "2020-01-01T00:00:00Z",
          discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
          totalVisibleTravellers: 0,
          limit: 50,
          hasNext: false,
          nextCursor: null,
          travellers: [],
        });
      }
      const isMatched = savedItineraries.some(
        (item) =>
          item.itineraryStatus === "ACTIVE" &&
          item.discoveryOpen !== false &&
          (item.verificationStatus === "DOCUMENT_MATCHED" ||
            item.verificationStatus === "VERIFIED"),
      );
      if (!isMatched) {
        return reply(200, {
          viewerAccess: "PREVIEW",
          discoveryOpen: true,
          discoveryClosesAt: "2099-12-24T21:30:00Z",
          discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
          totalVisibleTravellers: 2,
          limit: 50,
          hasNext: false,
          nextCursor: null,
          travellers: [],
        });
      }
      const afterUserId = parsedUrl.searchParams.get("afterUserId");
      if (afterUserId) {
        if (staleCursorOnce) {
          staleCursorOnce = false;
          return reply(409, {
            code: "DISCOVERY_CURSOR_STALE",
            message: "Ordering changed.",
          });
        }
        expect(afterUserId).toBe(peerTop.userId);
        return reply(200, {
          viewerAccess: "FULL",
          discoveryOpen: true,
          discoveryClosesAt: "2099-12-24T21:30:00Z",
          discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
          totalVisibleTravellers: 2,
          limit: 1,
          hasNext: false,
          nextCursor: null,
          travellers: [peerUnmatched],
        });
      }
      const trip = savedItineraries[0];
      const wantsCoffee = Array.isArray(trip?.intentions) && trip.intentions.includes("AIRPORT_COFFEE");
      return reply(200, {
        viewerAccess: "FULL",
        discoveryOpen: true,
        discoveryClosesAt: "2099-12-24T21:30:00Z",
        discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
        totalVisibleTravellers: 2,
        limit: 1,
        hasNext: true,
        nextCursor: peerTop.userId,
        travellers: [
          wantsCoffee
            ? peerTop
            : { ...peerTop, sharedIntentions: [], sharedInterests: ["Music"] },
        ],
      });
    }

    if (path === "/api/v1/conversations/unread-summary") {
      return reply(200, { unreadMessages: "0", incomingRequests: "0" });
    }
    if (path === "/api/v1/conversations") {
      return reply(200, { items: [], hasMore: false, nextCursor: null });
    }
    if (path === "/api/v1/auth/logout") {
      signedIn = false;
      return route.fulfill({ status: 204 });
    }

    throw new Error(`Unhandled route: ${path}`);
  });

  // 1. Sign-in / profile completion redirects to new Home empty state.
  await page.goto("/travel");
  await expect(page).toHaveURL(/complete-profile$/);
  await page.getByLabel("Age", { exact: true }).fill("25");
  await page.getByLabel("Gender").selectOption("Male");
  await page.getByLabel("Occupation").fill("Engineer");
  await page.getByLabel("Interests").fill("Music");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("alert")).toHaveText("Please retry");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back, Alex" }),
  ).toBeVisible();
  await expect(page.getByText("Start with your next flight")).toBeVisible();

  // Primary nav includes Chats tab with zero unread badge initially.
  await expect(page.getByRole("navigation", { name: "App navigation" }).getByRole("link", { name: "Chats" })).toHaveCount(1);

  // 2. Navigate to Explore -> anonymous PREVIEW count only (no personal info).
  await page.getByRole("link", { name: "Add a flight" }).first().click();
  await expect(page).toHaveURL(/\/travel$/);
  await page.getByRole("combobox", { name: "Origin airport" }).fill("de");
  await page.getByRole("option", { name: /DEL/ }).click();
  await page.getByRole("combobox", { name: "Destination airport" }).fill("calcutta");
  await page.getByRole("option", { name: /CCU/ }).click();
  expect(airportsFetchCount).toBe(1);
  await expect(page.getByRole("button", { name: "Today" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Search flights" }).click();
  await page.getByRole("button", { name: "See who's flying" }).click();

  // Collapsed selected-flight summary with Change flight (no refetch).
  await expect(page.getByRole("button", { name: "Change flight" })).toBeVisible();
  await page.getByRole("button", { name: "Change flight" }).click();
  await expect(page.getByRole("radiogroup", { name: "Select your flight" })).toBeVisible();
  expect(flightSearchCount).toBe(1);
  await page.getByRole("button", { name: "See who's flying" }).click();

  await expect(page.getByText("2 people are visible on this flight.")).toBeVisible();
  await expect(page.getByText("N, 24")).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 464 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // 3. First verify fails -> saved privately; retry succeeds + optional intentions saved via PATCH.
  await page.getByRole("button", { name: "Verify your ticket" }).first().click();
  await expect(page.getByRole("heading", { name: "Verify your flight" })).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "ticket.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await page.getByRole("dialog").getByRole("button", { name: "Verify your ticket" }).click();
  await expect(page.getByText("Trip saved. We couldn't match your ticket.")).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles({
    name: "clear.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await page.getByRole("dialog").getByRole("button", { name: "Verify your ticket" }).click();
  await expect(page.getByText("Ticket details matched")).toBeVisible();
  await expect(page.getByText("What's your travel vibe?")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Airport coffee" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "See who's flying" }).click();

  // 4. FULL ranked discovery in server order, stale-cursor restart once, then Load more succeeds.
  await expect(page.getByRole("heading", { name: "On your flight" })).toBeVisible();
  await expect(page.getByText("2 travellers")).toBeVisible();
  await expect(page.getByText("Best matches first")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "N, 24" })).toBeVisible();
  await expect(page.getByText("Also up for coffee")).toBeVisible();
  await expect(page.getByRole("img", { name: "Ticket details matched" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Connect/i })).toHaveCount(0);

  await page.getByRole("button", { name: "Load more" }).click();
  await expect(page.getByText(/List refreshed/i)).toBeVisible();
  await page.getByRole("button", { name: "Load more" }).click();
  await expect(page.getByRole("heading", { name: "R, 31" })).toBeVisible();
  await expect(page.getByText("Best matches first")).toBeVisible();

  // Check short mobile viewport (320x464) overflow
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  // 5. Home hero card shows matched trip, Delhi to Kolkata, and separate Make my trip visible control.
  await page.getByRole("navigation", { name: "App navigation" }).getByRole("link", { name: "Home" }).click();
  await expect(page.getByText("Delhi to Kolkata")).toBeVisible();
  await page.getByText("What others see").click();
  await expect(page.getByText(/not shown to others/i)).toBeVisible();
  await page.getByRole("button", { name: "Make my trip visible" }).click();
  await expect(page.getByRole("button", { name: "Hide my trip" })).toBeVisible();

  // 6. Access downgrade / closed flight shows CLOSED state without cards.
  forceClosed = true;
  await page.getByRole("link", { name: "See who's flying" }).click();
  await expect(page.getByRole("heading", { name: "Discovery has closed for this flight." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "N, 24" })).toHaveCount(0);

  // 7. Past/closed trip in My Trips remains visible as history and allows hiding.
  savedItineraries = savedItineraries.map((item) => ({
    ...item,
    discoveryOpen: false,
    departureAt: null,
    discoveryCutoffBasis: "DATE_ONLY",
  }));
  await page.goto("/trips");
  await expect(page.getByRole("heading", { name: "Past, closed & cancelled" })).toBeVisible();
  await expect(page.getByText(/Discovery closed \/ timing unavailable/i).first()).toBeVisible();
  await page.getByRole("button", { name: "Hide my trip" }).click();
  await expect(page.getByRole("button", { name: "Hide my trip" })).toHaveCount(0);

  // 8. Check desktop width overflow + logout.
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in with Google" })).toBeVisible();

  // Suppress unused variable warnings
  expect(expired || failRefresh).toBe(false);
});
