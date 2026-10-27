// Confirmed live on connect.procmart.com (2026-09-28): the portal no longer
// writes an access token to localStorage. Auth now rides on an httpOnly
// `refresh_token` cookie scoped to .procmart.com — the portal's own frontend
// mints a fresh access token by calling this endpoint with credentials
// included, and ai.procmart.com's CORS response explicitly allows
// https://connect.procmart.com to do the same from the browser.
const USER_DETAILS_URL = "https://ai.procmart.com/api/v1/auth/user-details";

// Re-mint once the current token has under this much life left, so a token
// can't expire mid-request between the check and the API call landing.
const EXPIRY_SKEW_MS = 30_000;

interface UserDetailsPayload {
  accessToken?: string;
}

let cached: { accessToken: string; expiresAt: number } | null = null;

/**
 * JWTs are base64url, which atob() rejects as-is — it doesn't accept the "-"
 * and "_" that replace "+" and "/". Decoding without this translation throws
 * on roughly any token containing either character.
 */
function decodeJwtExpiry(jwt: string): number {
  const segment = jwt.split(".")[1];
  if (!segment) throw new Error("Access token is not a JWT");

  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");

  const { exp } = JSON.parse(atob(padded)) as { exp?: number };
  if (!exp) throw new Error("Access token has no exp claim");
  return exp * 1000;
}

async function fetchUserDetails(): Promise<UserDetailsPayload | null> {
  let response: Response;
  try {
    response = await fetch(USER_DETAILS_URL, { method: "GET", credentials: "include" });
  } catch (error) {
    console.error("[auth] user-details request failed:", error);
    return null;
  }

  if (response.status === 401 || response.status === 403) {
    console.error("[auth] portal session expired or missing — reload the page and sign in again");
    return null;
  }
  if (!response.ok) {
    console.error("[auth] user-details returned", response.status);
    return null;
  }

  return (await response.json()) as UserDetailsPayload;
}

/**
 * Mints or reuses an access token. Never cached beyond its own JWT expiry —
 * the portal rotates the underlying session independently of this widget, so
 * a stale in-memory token would start failing calls with no way to tell.
 */
export async function getAccessToken(): Promise<string | null> {
  if (cached && cached.expiresAt - Date.now() > EXPIRY_SKEW_MS) {
    return cached.accessToken;
  }

  const data = await fetchUserDetails();
  if (!data?.accessToken) {
    if (data) console.error("[auth] user-details succeeded but returned no accessToken");
    return null;
  }

  cached = { accessToken: data.accessToken, expiresAt: decodeJwtExpiry(data.accessToken) };
  return cached.accessToken;
}
