// Server-to-server client for the existing procmart backend ("Yukti" in the
// app's own source). Confirmed live via Network tab: base is
// https://ai.procmart.com/api/v1 (PRD §2.2 only names the bare host, missing
// the /api/v1 prefix every endpoint in the API reference actually needs).
// Every call forwards the same bearer token the widget sent us — no token
// exchange, per PRD §2.1.
const YUKTI_BASE_URL = process.env.YUKTI_BASE_URL ?? "https://ai.procmart.com/api/v1";

export async function yuktiFetch(path: string, accessToken: string, init: RequestInit = {}) {
  return fetch(`${YUKTI_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...init.headers,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  });
}
