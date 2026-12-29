import type { CsrfTokenResponse, RefreshTokenResponse } from "@/types/auth";
import { ApiError, isUnauthorized } from "@/lib/api-error";
import { apiBaseUrl } from "@/lib/env";

export const SESSION_EXPIRED_EVENT = "session-expired";

let accessToken: string | undefined;
let refreshInFlight: Promise<string> | undefined;

export function clearAccessToken(): void {
  accessToken = undefined;
}

/**
 * In-memory access token accessor for native WebSocket STOMP CONNECT.
 * Never persisted to localStorage/sessionStorage.
 */
export function getAccessToken(): string | undefined {
  return accessToken;
}

export function parseJwtExpiryMs(token: string | undefined): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const padded = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" && Number.isFinite(payload.exp)
      ? payload.exp * 1000
      : null;
  } catch {
    return null;
  }
}

export function parseRetryAfterSeconds(header: string | null): number | undefined {
  if (!header) return undefined;
  const trimmed = header.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
  }
  const timestamp = Date.parse(trimmed);
  if (Number.isFinite(timestamp)) {
    return Math.max(0, Math.ceil((timestamp - Date.now()) / 1000));
  }
  return undefined;
}

export async function ensureAccessToken(): Promise<string> {
  return accessToken ?? (await refreshAccessToken());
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
      conversationId?: unknown;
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
    const conversationId =
      typeof body?.conversationId === "string" && body.conversationId.trim()
        ? body.conversationId.trim()
        : undefined;
    const retryAfterSeconds = parseRetryAfterSeconds(
      response.headers?.get("Retry-After") ?? null,
    );
    throw new ApiError(response.status, message, code, {
      retryAfterSeconds,
      conversationId,
    });
  }

  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }

  // Safely support empty 201 responses (e.g. POST /conversations/{id}/reports).
  const text = await response.text();
  if (!text.trim()) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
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
  const tokenUsed = await ensureAccessToken();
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
      const nextToken = await ensureAccessToken();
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
