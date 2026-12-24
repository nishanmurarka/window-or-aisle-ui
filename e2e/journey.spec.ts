import { test, expect } from "@playwright/test";

test("mobile onboarding, failed save, airport autocomplete, gated verification, My Trips retry, session loss and logout", async ({
  page,
}) => {
  let signedIn = true,
    complete = false,
    failSave = true,
    expired = false,
    failRefresh = false,
    airportsFetchCount = 0,
    verifyAttempt = 0,
    returnTravellers = true,
    itinerariesFetchCount = 0;
  let savedItineraries: Array<Record<string, unknown>> = [];

  await page.route("**/api/v1/**", async (route) => {
    const parsedUrl = new URL(route.request().url());
    const path = parsedUrl.pathname;
    const reply = (status: number, json: unknown) =>
      route.fulfill({ status, json });

    switch (path) {
      case "/api/v1/airports":
        airportsFetchCount += 1;
        expect(route.request().headers().authorization).toBeUndefined();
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
      case "/api/v1/auth/csrf":
        return reply(200, { headerName: "X-XSRF-TOKEN", token: "test-csrf" });
      case "/api/v1/auth/refresh":
        expect(route.request().headers()["x-xsrf-token"]).toBe("test-csrf");
        return signedIn && !failRefresh
          ? reply(200, { accessToken: "test-token" })
          : reply(401, {});
      case "/api/v1/users/me":
        expect(route.request().headers().authorization).toBe(
          "Bearer test-token",
        );
        return reply(200, {
          id: "test",
          name: "Alex",
          profileCompleted: complete,
          missingFields: complete ? [] : ["age"],
        });
      case "/api/v1/users/me/profile":
        if (failSave) {
          failSave = false;
          return reply(503, { message: "Please retry" });
        }
        expect(route.request().postDataJSON()).toEqual({
          name: "Alex",
          age: 25,
          gender: "Male",
          profession: "Engineer",
          interests: ["Travel", "Music"],
        });
        complete = true;
        return reply(200, {});
      case "/api/v1/flights/search": {
        expect(route.request().headers().authorization).toBe(
          "Bearer test-token",
        );
        const params = parsedUrl.searchParams;
        const header = {
          date: "25-Dec-2099",
          departureAirport: {
            fs: "DEL",
            iata: "DEL",
            city: "Delhi",
            name: "Delhi Indira Gandhi International Airport",
          },
          arrivalAirport: {
            fs: "CCU",
            iata: "CCU",
            city: "Kolkata",
            name: "Kolkata Netaji Subhas Chandra Bose Intl Airport",
          },
        };

        if (params.has("originAirport")) {
          return reply(200, {
            source: "FLIGHT_ROUTE_OPTIONS",
            data: {
              data: {
                header,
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

        return reply(200, {
          source: "FLIGHT_DETAILS",
          data: {
            data: {
              flightId: 1426851177,
              sortTime: "2099-12-24T21:30:00.000Z",
              status: { status: "Scheduled", statusDescription: "On time" },
              resultHeader: {
                statusDescription: "On time",
                carrier: { fs: "6E", name: "IndiGo" },
                flightNumber: "930",
                departureAirportFS: "DEL",
                arrivalAirportFS: "CCU",
              },
              departureAirport: {
                iata: "DEL",
                city: "Delhi",
                times: { scheduled: { time: "3:00", ampm: "AM", time24: "03:00" } },
              },
              arrivalAirport: {
                iata: "CCU",
                city: "Kolkata",
                times: { scheduled: { time: "5:10", ampm: "AM", time24: "05:10" } },
              },
              additionalFlightInfo: { flightDuration: "2h 10m" },
            },
          },
        });
      }
      case "/api/v1/travellers": {
        expect(route.request().method()).toBe("GET");
        expect(route.request().headers().authorization).toBe(
          "Bearer test-token",
        );
        if (expired) return reply(401, {});
        const query = parsedUrl.searchParams;
        expect(query.get("flightNumber")).toBe("6E930");
        expect(query.get("departureDate")).toBe("2099-12-25");
        expect(query.get("originAirport")).toBe("DEL");
        expect(query.get("destinationAirport")).toBe("CCU");
        const isTripMatched = savedItineraries.some(
          (item) =>
            item.itineraryStatus === "ACTIVE" &&
            (item.verificationStatus === "DOCUMENT_MATCHED" ||
              item.verificationStatus === "VERIFIED"),
        );
        return reply(200, {
          travellers: returnTravellers
            ? [
                isTripMatched
                  ? {
                      userId: "u-neha",
                      name: "Neha Sharma",
                      age: 24,
                      gender: "Female",
                      profession: "Engineer",
                      verificationStatus: "DOCUMENT_MATCHED",
                      interests: ["Coffee", "Music"],
                    }
                  : {
                      name: "Neha Sharma",
                      age: 24,
                      profession: "Engineer",
                    },
              ]
            : [],
          limit: 50,
          hasNext: isTripMatched,
          nextCursor: null,
        });
      }
      case "/api/v1/itineraries/verify": {
        expect(route.request().method()).toBe("POST");
        expect(route.request().headers().authorization).toBe(
          "Bearer test-token",
        );
        expect(route.request().headers()["content-type"]).toMatch(
          /^multipart\/form-data/,
        );
        const query = parsedUrl.searchParams;
        expect(query.get("flightNumber")).toBe("6E930");
        expect(query.get("originAirport")).toBe("DEL");
        expect(query.get("destinationAirport")).toBe("CCU");
        expect(query.get("departureDate")).toBe("2099-12-25");
        verifyAttempt += 1;
        if (verifyAttempt === 1) {
          savedItineraries = [
            {
              id: 501,
              flightId: 101,
              flightNumber: "6E930",
              originAirport: "DEL",
              destinationAirport: "CCU",
              departureDate: "2099-12-25",
              verificationStatus: "UNVERIFIED",
              itineraryStatus: "ACTIVE",
              isVisible: false,
            },
          ];
          return reply(201, {
            itineraryId: 501,
            flightId: 101,
            flightNumber: "6E930",
            originAirport: "DEL",
            destinationAirport: "CCU",
            departureDate: "2099-12-25",
            verificationStatus: "UNVERIFIED",
            itineraryStatus: "ACTIVE",
            isVisible: false,
            alreadyRegistered: false,
            verificationOutcome: "REJECTED",
            mismatchedFields: ["flightNumber"],
          });
        }
        savedItineraries = [
          {
            id: 501,
            flightId: 101,
            flightNumber: "6E930",
            originAirport: "DEL",
            destinationAirport: "CCU",
            departureDate: "2099-12-25",
            verificationStatus: "DOCUMENT_MATCHED",
            verificationMethod: "BARCODE",
            itineraryStatus: "ACTIVE",
            isVisible: true,
          },
        ];
        return reply(200, {
          itineraryId: 501,
          flightId: 101,
          flightNumber: "6E930",
          originAirport: "DEL",
          destinationAirport: "CCU",
          departureDate: "2099-12-25",
          verificationStatus: "DOCUMENT_MATCHED",
          verificationMethod: "BARCODE",
          itineraryStatus: "ACTIVE",
          isVisible: true,
          alreadyRegistered: true,
          verificationOutcome: "DOCUMENT_MATCHED",
        });
      }
      case "/api/v1/itineraries":
        if (route.request().method() === "GET") {
          itinerariesFetchCount += 1;
          expect(route.request().headers().authorization).toBe(
            "Bearer test-token",
          );
          return reply(200, savedItineraries);
        }
        throw new Error("Should not call POST /api/v1/itineraries after verify");
      case "/api/v1/auth/logout":
        signedIn = false;
        return route.fulfill({ status: 204 });
      default:
        throw new Error(path);
    }
  });

  await page.goto("/travel");
  await expect(page).toHaveURL(/complete-profile$/);
  await page.getByLabel("Age", { exact: true }).fill("25");
  await page.getByLabel("Gender").selectOption("Male");
  await page.getByLabel("Occupation").fill("Engineer");
  await page.getByLabel("Interests").fill("Travel, Music");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("alert")).toHaveText("Please retry");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome aboard, Alex" }),
  ).toBeVisible();

  // Search-only flight shows anonymous locked preview (no name/age/gender leaked in DOM)
  await page.getByRole("combobox", { name: "Origin airport" }).fill("de");
  await page.getByRole("option", { name: /DEL/ }).click();
  await page.getByRole("combobox", { name: "Destination airport" }).fill("calcutta");
  await page.getByRole("option", { name: /CCU/ }).click();
  expect(airportsFetchCount).toBe(1);
  await page.getByLabel("Departure date").fill("2099-12-25");
  await page.getByRole("button", { name: "Search flights" }).click();
  await page.getByRole("button", { name: "Find Fellow Travelers" }).click();

  await expect(page.getByText("Anonymous traveller")).toBeVisible();
  await expect(page.getByText("N,24")).toHaveCount(0);
  await expect(page.getByText("Female · Engineer")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );

  // Open verification dialog -> failed match persists UNVERIFIED
  await page.getByRole("button", { name: "Verify my trip" }).click();
  await expect(
    page.getByRole("dialog", { name: "Verify your trip" }),
  ).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "ticket.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Verify ticket" })
    .click();
  await expect(
    page.getByText("Trip saved. We couldn't match your ticket."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Later in My Trips" }).click();

  // My Trips shows UNVERIFIED trip from GET /api/v1/itineraries
  await expect(
    page.getByRole("heading", { name: "Needs verification" }),
  ).toBeVisible();
  // Clicking "View travellers" on an unverified trip calls GET /api/v1/travellers and stays locked
  await page.getByRole("link", { name: "View travellers" }).click();
  await expect(page.getByText("Anonymous traveller")).toBeVisible();
  await expect(page.getByText("N,24")).toHaveCount(0);
  await expect(page.getByText("Female · Engineer")).toHaveCount(0);

  // Simulate background verification without manually refreshing My Trips cache:
  // re-checking travellers unlocks immediately and triggers a GET /api/v1/itineraries refresh
  const fetchesBeforeBgVerify = itinerariesFetchCount;
  savedItineraries = [
    {
      id: 501,
      flightId: 101,
      flightNumber: "6E930",
      originAirport: "DEL",
      destinationAirport: "CCU",
      departureDate: "2099-12-25",
      verificationStatus: "DOCUMENT_MATCHED",
      verificationMethod: "BARCODE",
      itineraryStatus: "ACTIVE",
      isVisible: true,
    },
  ];
  await page.getByRole("button", { name: "Search flights" }).click();
  await page.getByRole("button", { name: "Find Fellow Travelers" }).click();
  await expect(page.getByRole("heading", { name: "N,24" })).toBeVisible();
  await expect.poll(() => itinerariesFetchCount).toBeGreaterThan(fetchesBeforeBgVerify);

  // Restore UNVERIFIED state for the in-app retry verification assertions below
  savedItineraries = [
    {
      id: 501,
      flightId: 101,
      flightNumber: "6E930",
      originAirport: "DEL",
      destinationAirport: "CCU",
      departureDate: "2099-12-25",
      verificationStatus: "UNVERIFIED",
      itineraryStatus: "ACTIVE",
      isVisible: false,
    },
  ];
  await page.goto("/trips");

  await expect(
    page.getByRole("heading", { name: "Needs verification" }),
  ).toBeVisible();
  await page
    .getByRole("article")
    .getByRole("button", { name: "Verify ticket" })
    .click();
  await page.getByRole("checkbox").check();
  await page.locator('input[type="file"]').setInputFiles({
    name: "clear-ticket.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Verify ticket" })
    .click();
  await expect(page.getByText("Ticket matched. Trip saved.")).toBeVisible();
  await page.getByRole("button", { name: "Back to travellers" }).click();

  // Promoted card moves into "Upcoming trips"
  await expect(
    page.getByRole("heading", { name: "Upcoming trips" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Needs verification" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "View travellers" }).click();

  // Explore unlocks matched traveller card (initial,age + gender + interests + Ticket matched)
  await expect(page.getByRole("heading", { name: "N,24" })).toBeVisible();
  await expect(page.getByText("Female · Engineer")).toBeVisible();
  await expect(page.getByText("Coffee")).toBeVisible();
  await expect(page.getByText("Ticket matched").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );

  // Verify session expiry on subsequent traveller lookup + logout
  returnTravellers = false;
  expired = true;
  failRefresh = true;
  await page.getByRole("button", { name: "Search flights" }).click();
  await page.getByRole("button", { name: "Find Fellow Travelers" }).click();
  await expect(
    page.getByRole("link", { name: "Sign in with Google" }),
  ).toBeVisible();

  expired = false;
  failRefresh = false;
  await page.goto("/login/complete");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("link", { name: "Sign in with Google" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
