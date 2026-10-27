import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { resolveActiveRoleContext } from "../lib/userContext.js";
import { yuktiFetch } from "../lib/aiProcmartClient.js";
import { findPoByDocNumber, derivePoStage, isDraftPo, type POListItem } from "../lib/poLookup.js";
import { fetchPoDocDetails } from "../lib/poDocDetails.js";
import { filterActiveRateContracts } from "../lib/activeRateContracts.js";

export const transactionsRoute = new Hono<{ Variables: AuthVariables }>();

transactionsRoute.use("*", requireAuth);

interface POsWithStatusResponse {
  data: { items: POListItem[] };
}

// Feature A — paginated over the widget's own "show more" UI (5 per page).
// Built on GET /order-management/pos-with-status — confirmed live that this is
// where real order activity actually shows up. The order flow is two-stage
// (Requirement/Quotation → Purchase Order); requirements-with-status was tried
// first but came back empty against a real account since activity had already
// progressed past that pre-quote stage, while this endpoint (already proven
// working for Feature B's doc-number lookup) has real data.
// TODO: the exact "active" statusId/status_filter set is still open (PRD §6.2)
// beyond the one confirmed exclusion (drafts, by explicit product decision).
const TRANSACTIONS_PAGE_SIZE = 5;

transactionsRoute.get("/active", async (c) => {
  const accessToken = c.get("accessToken");
  const page = Math.max(1, Number(c.req.query("page") ?? "1") || 1);

  const context = await resolveActiveRoleContext(accessToken);
  if (!context) {
    return c.json({ error: "could_not_resolve_company_context" }, 502);
  }

  const params = new URLSearchParams({
    company_id: String(context.companyId),
    branch_id: String(context.branchId),
    page: String(page),
    size: String(TRANSACTIONS_PAGE_SIZE),
  });

  const response = await yuktiFetch(`/order-management/pos-with-status?${params}`, accessToken);
  if (!response.ok) {
    return c.json({ error: "upstream_error" }, 502);
  }

  const body = (await response.json()) as POsWithStatusResponse;
  const items = body.data.items;

  // Draft POs are dropped entirely, by explicit product decision — not just
  // deprioritized. Computed from the raw (pre-filter) page: a full page of 5
  // that happens to be all drafts would otherwise wrongly report hasMore as
  // false once they're filtered out below.
  const hasMore = items.length === TRANSACTIONS_PAGE_SIZE;

  const transactions = items
    .filter((item) => !isDraftPo(item))
    .map((item) => ({
      docNumber: item.clientPONum ?? String(item.docNo),
      status: derivePoStage(item),
      date: item.poDocDate,
      itemCount: item.total_po_items,
      totalValue: item.totalPOAmount,
    }));

  return c.json({ transactions, hasMore });
});

// Feature B — must validate the PO belongs to the requesting user/company and
// return the same 404 for "not found" and "not owned" (PRD §5.2), to avoid
// leaking existence of other companies' POs. Scoping the search to
// context.companyId is what enforces that — a PO number that exists but
// belongs to another company simply won't show up in these results.
transactionsRoute.get("/:docNumber", async (c) => {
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

  const detail = await fetchPoDocDetails(hit, context, accessToken);
  if (!detail) {
    return c.json({ error: "not_found" }, 404);
  }

  // A past PO can reference rate contracts that were since deleted or
  // replaced; only lines whose contract is still active may be re-added.
  const { active, unavailable } = await filterActiveRateContracts(detail.items, context, accessToken);

  return c.json({
    docNumber: hit.clientPONum ?? String(hit.docNo),
    // Parallel to the PO's original lines, not to the filtered `items`.
    lines: detail.lines,
    // Both ids are returned so the widget can deep-link to the site's own
    // order-flow page, which is keyed by requirement id + PO id rather than
    // by the printed doc number.
    buyerPOId: hit.buyerPOId,
    reqId: detail.reqId,
    items: active,
    unavailable,
    role: { companyId: context.companyId, branchId: context.branchId },
  });
});
