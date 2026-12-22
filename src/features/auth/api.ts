import type { CurrentUser } from "@/types/auth";
import { isUnauthorized } from "@/lib/api-error";
import {
  authenticatedRequest,
  clearAccessToken,
  csrfCookiePost,
  waitForPendingRefresh,
} from "@/lib/http";

export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  try {
    const user = await authenticatedRequest<CurrentUser>("/users/me");
    if (
      typeof user.profileCompleted !== "boolean" ||
      !Array.isArray(user.missingFields)
    ) {
      throw new Error("Invalid profile response.");
    }
    return user;
  } catch (error) {
    if (isUnauthorized(error)) {
      return null;
    }
    throw error;
  }
}

export async function logoutSession(): Promise<void> {
  await waitForPendingRefresh();
  try {
    await csrfCookiePost<void>("logout");
  } catch (error) {
    if (!isUnauthorized(error)) {
      throw error;
    }
  }
  clearAccessToken();
}
