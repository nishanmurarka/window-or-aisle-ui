// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-client";
import { ProfilePage } from "./ProfilePage";

vi.mock("./api", () => ({
  saveUserProfile: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/auth/api", () => ({
  fetchCurrentUser: vi.fn().mockResolvedValue({
    id: "u1",
    name: "Alex Updated",
    profileCompleted: true,
    missingFields: [],
  }),
}));

afterEach(cleanup);

describe("ProfilePage edit mode", () => {
  it("prefills cached profile details and saves updates in place", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    client.setQueryData(queryKeys.profileSnapshot("u1"), {
      name: "Alex",
      age: 28,
      gender: "Male",
      profession: "Engineer",
      interests: ["Coffee", "Travel"],
    });

    render(
      <QueryClientProvider client={client}>
        <ProfilePage
          user={{
            id: "u1",
            name: "Alex",
            profileCompleted: true,
            missingFields: [],
          }}
          mode="edit"
        />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("heading", { name: "Your profile" })).toBeTruthy();
    expect((screen.getByLabelText("Age") as HTMLInputElement).value).toBe("28");
    expect((screen.getByLabelText("Occupation") as HTMLInputElement).value).toBe(
      "Engineer",
    );

    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Alex Updated" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(screen.getByText("Profile updated.")).toBeTruthy();
    });
  });

  it("shows an honest notice when only name is returned on reload", () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <ProfilePage
          user={{
            id: "u2",
            name: "Meera",
            profileCompleted: true,
            missingFields: [],
          }}
          mode="edit"
        />
      </QueryClientProvider>,
    );

    expect(
      screen.getByText(/returns only your name on refresh/i),
    ).toBeTruthy();
  });
});
