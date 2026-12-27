import type { CsrfTokenResponse, RefreshTokenResponse } from "@/types/auth";
import { ApiError, isUnauthorized } from "@/lib/api-error";
import { apiBaseUrl } from "@/lib/env";

export const SESSION_EXPIRED_EVENT = "session-expired";

let accessToken: string | undefined;
let refreshInFlight: Promise<string> | undefined;

export function clearAccessToken(): void {
  accessToken = undefined;
}

export async function rawRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    credentials: "omit",
    cache: "no-store",
    ...options,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: unknown;
      code?: unknown;
      error?: unknown;
    } | null;
    const message =
      typeof body?.message === "string"
        ? body.message
        : "Request failed. Please try again.";
    const code =
      typeof body?.code === "string"
        ? body.code
        : typeof body?.error === "string"
          ? body.error
          : undefined;
    throw new ApiError(response.status, message, code);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function csrfCookiePost<T>(authAction: string): Promise<T> {
  const csrf = await rawRequest<CsrfTokenResponse>("/auth/csrf", {
    credentials: "include",
  });

  if (csrf.headerName !== "X-XSRF-TOKEN" || !csrf.token) {
    throw new Error("Unable to verify this session.");
  }

  return rawRequest<T>(`/auth/${authAction}`, {
    method: "POST",
    credentials: "include",
    headers: { "X-XSRF-TOKEN": csrf.token },
  });
}

export function refreshAccessToken(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = csrfCookiePost<RefreshTokenResponse>("refresh")
      .then((body) => {
        if (!body.accessToken) {
          throw new Error("Missing session credential.");
        }
        accessToken = body.accessToken;
        return body.accessToken;
      })
      .finally(() => {
        refreshInFlight = undefined;
      });
  }
  return refreshInFlight;
}

export async function waitForPendingRefresh(): Promise<void> {
  await refreshInFlight?.catch(() => undefined);
}

export async function authenticatedRequest<T>(
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET",
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const tokenUsed = accessToken ?? (await refreshAccessToken());
  const isFormData = typeof FormData !== "undefined" && data instanceof FormData;

  const send = (jwt: string) =>
    rawRequest<T>(path, {
      method,
      signal,
      headers: {
        Authorization: `Bearer ${jwt}`,
        ...(data === undefined || isFormData
          ? {}
          : { "Content-Type": "application/json" }),
      },
      body:
        data === undefined
          ? undefined
          : isFormData
            ? data
            : JSON.stringify(data),
    });

  try {
    return await send(tokenUsed);
  } catch (error) {
    if (!isUnauthorized(error)) {
      throw error;
    }

    if (tokenUsed === accessToken) {
      accessToken = undefined;
    }

    try {
      const nextToken = accessToken ?? (await refreshAccessToken());
      return await send(nextToken);
    } catch (retryError) {
      if (isUnauthorized(retryError)) {
        accessToken = undefined;
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      }
      throw retryError;
    }
  }
}
