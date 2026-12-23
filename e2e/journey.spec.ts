import { test, expect } from "@playwright/test";

test("mobile onboarding, failed save, airport autocomplete, flight lookup, selection, search, session loss and logout", async ({
  page,
}) => {
  let signedIn = true,
    complete = false,
    failSave = true,
    expired = false,
    failRefresh = false,
    airportsFetchCount = 0;

  await page.route("**/api/v1/**", async (route) => {
    const parsedUrl = new URL(route.request().url());
    const path = parsedUrl.pathname;
    const reply = (status: number, json: unknown) =>
      route.fulfill({ status, json });

    switch (path) {
      case "/api/v1/airports":
        airportsFetchCount += 1;
        // Public endpoint: must not leak bearer authorization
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
            {
              id: 3,
              iataCode: "BLR",
              name: "Kempegowda International Airport",
              city: "Bengaluru",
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
          expect(params.get("originAirport")).toBe("DEL");
          expect(params.get("destinationAirport")).toBe("CCU");
          expect(params.get("departureDate")).toBe("2099-12-25");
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
                  {
                    sortTime: "2099-12-24T21:30:00.000Z",
                    departureTime: { timeAMPM: "3:00AM", time24: "03:00" },
                    arrivalTime: { timeAMPM: "5:10AM", time24: "05:10" },
                    carrier: {
                      fs: "AA",
                      name: "American Airlines",
                      flightNumber: "9177",
                    },
                    operatedBy: "Operated by IndiGo 930",
                    url: "/flight-tracker/AA/9177?year=2099&month=12&date=25&flightId=1426851177",
                    isCodeshare: true,
                  },
                  {
                    sortTime: "2099-12-25T01:25:00.000Z",
                    departureTime: { timeAMPM: "6:55AM", time24: "06:55" },
                    arrivalTime: { timeAMPM: "9:05AM", time24: "09:05" },
                    carrier: { fs: "AI", name: "Air India", flightNumber: "2705" },
                    operatedBy: null,
                    url: "/flight-tracker/AI/2705?year=2099&month=12&date=25&flightId=1426861846",
                  },
                ],
              },
            },
          });
        }

        expect(params.get("airlineCode")).toBe("AA");
        expect(params.get("flightNumber")).toBe("9177");
        expect(params.get("departureDate")).toBe("2099-12-25");
        return reply(200, {
          source: "FLIGHT_DETAILS",
          data: {
            data: {
              flightId: 1426851177,
              sortTime: "2099-12-24T21:30:00.000Z",
              status: { status: "Scheduled", statusDescription: "On time" },
              resultHeader: {
                statusDescription: "On time",
                carrier: { fs: "AA", name: "American Airlines" },
                flightNumber: "9177",
                departureAirportFS: "DEL",
                arrivalAirportFS: "CCU",
              },
              operatedBy: "Operated by IndiGo 930",
              departureAirport: {
                iata: "DEL",
                city: "Delhi",
                terminal: "3",
                times: { scheduled: { time: "3:00", ampm: "AM", time24: "03:00" } },
              },
              arrivalAirport: {
                iata: "CCU",
                city: "Kolkata",
                terminal: null,
                times: { scheduled: { time: "5:10", ampm: "AM", time24: "05:10" } },
              },
              additionalFlightInfo: {
                flightDuration: "2h 10m",
                equipment: { name: "Airbus A320neo" },
              },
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
        return reply(200, {
          travellers: [],
          limit: 50,
          hasNext: false,
          nextCursor: null,
        });
      }
      case "/api/v1/auth/logout":
        signedIn = false;
        return route.fulfill({ status: 204 });
      default:
        throw new Error(path);
    }
  });

  await page.goto("/travel");
  await expect(page).toHaveURL(/complete-profile$/);
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Alex");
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

  // Route search using client-side autocomplete (zero extra API calls when typing)
  await expect(
    page.getByRole("button", { name: "Search flights" }),
  ).toBeDisabled();
  await page.getByRole("combobox", { name: "Origin airport" }).fill("de");
  await page.getByRole("option", { name: /DEL/ }).click();
  await page.getByRole("combobox", { name: "Destination airport" }).fill("calcutta");
  await page.getByRole("option", { name: /CCU/ }).click();
  expect(airportsFetchCount).toBe(1);

  await page.getByLabel("Departure date").fill("2099-12-25");
  await page.getByRole("button", { name: "Search flights" }).click();

  await expect(page.getByText("Delhi (DEL) → Kolkata (CCU)")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Operating (2)" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "All incl. codeshares (3)" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Find Fellow Travelers" }),
  ).toBeDisabled();
  await page.getByRole("radio", { name: /6E 930/ }).click();
  await page.getByRole("button", { name: "Find Fellow Travelers" }).click();
  await expect(page.getByText("No matching travellers yet.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );

  // Switching tabs retains the previous search results
  await page.getByRole("tab", { name: "By flight number" }).click();
  await expect(page.getByText("Delhi (DEL) → Kolkata (CCU)")).toBeVisible();
  await expect(page.getByText("No matching travellers yet.")).toBeVisible();
  await page.getByLabel("Airline code").fill("aa");
  await page.getByLabel("Flight number").fill("9177");
  await page.getByRole("button", { name: "Search flights" }).click();
  await expect(page.getByText("Operated by IndiGo 930")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Find Fellow Travelers" }),
  ).toBeEnabled();

  // Session expiry on search
  expired = true;
  failRefresh = true;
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
  await expect(page.locator(".splash")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
