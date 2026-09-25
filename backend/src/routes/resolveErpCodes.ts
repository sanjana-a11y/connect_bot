import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { resolveActiveRoleContext } from "../lib/userContext.js";
import { resolveErpCodeItems, type ResolveInputItem } from "../lib/erpResolve.js";

export const resolveErpCodesRoute = new Hono<{ Variables: AuthVariables }>();

resolveErpCodesRoute.use("*", requireAuth);

resolveErpCodesRoute.post("/", async (c) => {
  const accessToken = c.get("accessToken");
  const body = await c.req.json<{ items: ResolveInputItem[] }>();

  const context = await resolveActiveRoleContext(accessToken);
  if (!context) {
    return c.json({ error: "could_not_resolve_company_context" }, 502);
  }

  const { matched, unmatched, choices, duplicates } = await resolveErpCodeItems(body.items, context, accessToken);

  return c.json({
    matched,
    unmatched,
    choices,
    duplicates,
    role: { companyId: context.companyId, branchId: context.branchId },
  });
});
