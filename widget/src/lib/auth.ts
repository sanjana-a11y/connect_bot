const ACCESS_TOKEN_KEY = "pm_access_token";

/**
 * Always re-reads localStorage — the app rotates this token silently via an
 * httpOnly refresh cookie the widget cannot observe, so it must never be cached.
 */
export function readAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}
