import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { resolveActiveRoleContext } from "../lib/userContext.js";

export const profileRoute = new Hono<{ Variables: AuthVariables }>();

profileRoute.use("*", requireAuth);

// Identity shown in the widget itself: the buyer's name in the greeting and
// their company in the header. Resolved from the same /auth/user-details call
// that already backs every other route's company context.
profileRoute.get("/", async (c) => {
  const context = await resolveActiveRoleContext(c.get("accessToken"));
  if (!context) {
    return c.json({ error: "could_not_resolve_company_context" }, 502);
  }

  // The ids scope the widget's locally stored chat history to one user + role.
  return c.json({
    name: context.userName,
    companyName: context.companyName,
    userId: context.userId,
    companyId: context.companyId,
    branchId: context.branchId,
  });
});
