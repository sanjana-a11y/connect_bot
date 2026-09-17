import type { Context, Next } from "hono";

export interface AuthVariables {
  userId: string;
  accessToken: string;
}

interface AccessTokenPayload {
  sub: string;
  session_id: string;
  type: string;
  iat: number;
  exp: number;
}

// TODO: verify the JWT signature once we have the signing secret/JWKS for
// ai.procmart.com tokens. For now this only decodes the payload and checks
// expiry — do not treat this as trustworthy signature verification.
function decodeAccessToken(token: string): AccessTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return payload as AccessTokenPayload;
  } catch {
    return null;
  }
}

export async function requireAuth(c: Context<{ Variables: AuthVariables }>, next: Next) {
  const header = c.req.header("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;

  if (!token) {
    return c.json({ error: "missing_token" }, 401);
  }

  const payload = decodeAccessToken(token);
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (!payload || payload.exp < nowSeconds) {
    return c.json({ error: "invalid_or_expired_token" }, 401);
  }

  c.set("userId", payload.sub);
  c.set("accessToken", token);

  await next();
}
