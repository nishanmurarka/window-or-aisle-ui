export const apiOrigin = new URL(
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080",
).origin;

export const apiBaseUrl = `${apiOrigin}/api/v1`;
export const wsChatUrl = `${apiOrigin.replace(/^http/i, "ws")}/api/v1/ws`;
export const googleLoginUrl = `${apiOrigin}/oauth2/authorization/google`;
