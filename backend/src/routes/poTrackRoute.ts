import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { resolveActiveRoleContext } from "../lib/userContext.js";
import { yuktiFetch } from "../lib/aiProcmartClient.js";
import { findPoByDocNumber, derivePoStage } from "../lib/poLookup.js";
import { buildTimeline, type ScheduleEntry } from "../lib/poTrack.js";
import { fetchPoItemLookup } from "../lib/poDocDetails.js";

export const poTrackRoute = new Hono<{ Variables: AuthVariables }>();

poTrackRoute.use("*", requireAuth);

interface PoSchedulesResponse {
  data: { schedules: ScheduleEntry[] };
}

// The dispatch/delivery timeline for one PO — a distinct call from the
// doc-detail/clone route (po-doc-details): po-schedules is keyed by
// buyerPOId and returns per-line schedule items with a ready-made `status`
// string (e.g. "Dispatched"), which is exactly what a track view needs and
// po-doc-details does not carry.
poTrackRoute.get("/:docNumber", async (c) => {
  const accessToken = c.get("accessToken");
  const docNumber = c.req.param("docNumber");

  const context = await resolveActiveRoleContext(accessToken);
  if (!context) {
    return c.json({ error: "could_not_resolve_company_context" }, 502);
  }

  const hit = await findPoByDocNumber(docNumber, context, accessToken);
  if (!hit) {
    return c.json({ error: "not_found" }, 404);
  }

  // Fetched in parallel: schedules carry the dispatch status per line but no
  // product identity, po-doc-details carries product identity but no
  // fulfilment status — the timeline needs both.
  const [response, itemLookup] = await Promise.all([
    yuktiFetch(`/order-management/po-schedules/${hit.buyerPOId}`, accessToken),
    fetchPoItemLookup(hit.buyerPOId, context.companyId, context.branchId, accessToken),
  ]);
  if (!response.ok) {
    return c.json({ error: "not_found" }, 404);
  }

  const body = (await response.json()) as PoSchedulesResponse;
  const timeline = buildTimeline(body.data.schedules ?? [], itemLookup);

  return c.json({
    docNumber: hit.clientPONum ?? String(hit.docNo),
    overallStatus: derivePoStage(hit),
    // The live site's own tracking page is keyed by `docNo`, not buyerPOId —
    // confirmed against https://connect.procmart.com/order-management/po-tracking?poId=<docNo>.
    docNo: hit.docNo,
    timeline,
  });
});
