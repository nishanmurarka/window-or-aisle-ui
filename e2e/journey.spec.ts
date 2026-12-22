import { test, expect } from "@playwright/test";
test("mobile onboarding, failed save, search, session loss and logout", async ({
  page,
}) => {
  let signedIn = true,
    complete = false,
    failSave = true,
    expired = false,
    failRefresh = false;
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const reply = (status: number, json: unknown) =>
      route.fulfill({ status, json });
    switch (path) {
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
      case "/api/v1/travellers/search":
        if (expired) return reply(401, {});
        return reply(200, { page: 0, travellers: [], hasNext: false });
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
  await expect(
    page.getByRole("button", { name: "Find Fellow Travelers" }),
  ).toBeDisabled();
  await page.getByLabel("Origin airport").fill("blr");
  await page.getByLabel("Destination airport").fill("del");
  await page.getByLabel("Airline code").fill("6e");
  await page.getByLabel("Departure").fill("2099-05-13T11:00");
  await page.getByRole("button", { name: "Find Fellow Travelers" }).click();
  await expect(page.getByText("No matching travellers yet.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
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
