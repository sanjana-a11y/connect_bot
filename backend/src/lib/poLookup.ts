import { yuktiFetch } from "./aiProcmartClient.js";
import type { ActiveRoleContext } from "./userContext.js";

export interface POListItem {
  buyerPOId: number;
  clientPONum: string | null;
  docNo: number;
  statusId: number;
  status_log: string;
  poDocDate: string;
  total_po_items: number;
  totalPOAmount: number;
  // Fulfilment counters — present on the live payload but absent from PRD's
  // documented fields. Needed because `status_log` only tracks the approval
  // workflow (draft → confirmed) and does not move once dispatch begins: a PO
  // with `status_log: "confirmed PO"` can already be fully delivered.
  total_po_qty?: number;
  dispatched_qty?: number;
  delivered_qty?: number;
}

/**
 * `status_log` alone is confirmed live to lag behind reality once dispatch
 * starts — a PO can sit at "confirmed PO" forever while its quantities show
 * it's actually been partially or fully delivered. Fulfilment is derived from
 * the quantity counters instead, falling back to `status_log` only for the
 * pre-dispatch stages (draft/confirmed) that those counters can't describe.
 * Ordered most-progressed to least so a PO that's both dispatched and
 * partially delivered reports the more advanced state.
 */
export function derivePoStage(item: POListItem): string {
  const total = item.total_po_qty ?? 0;
  const dispatched = item.dispatched_qty ?? 0;
  const delivered = item.delivered_qty ?? 0;

  if (total > 0 && delivered >= total) return "Delivered";
  if (delivered > 0) return "Partially delivered";
  if (total > 0 && dispatched >= total) return "Dispatched";
  if (dispatched > 0) return "Partially dispatched";
  return item.status_log;
}

/**
 * Checked against `status_log` directly rather than `derivePoStage` — a draft
 * is a real approval-workflow fact, and reading it off the raw field keeps
 * this correct even in the edge case of a PO carrying dispatch/delivery
 * counters while still unapproved, which `derivePoStage` would otherwise mask
 * by reporting a fulfilment stage instead of "draft".
 */
export function isDraftPo(item: POListItem): boolean {
  return /draft/i.test(item.status_log);
}

interface POsWithStatusResponse {
  data: { items: POListItem[] };
}

/**
 * Shared by the doc-detail (clone) and track routes. `search` on
 * pos-with-status is a partial/full-text match, not an exact filter — several
 * documents can come back for one query ("1103910043" also matches
 * "1103910043A") — so a page of candidates is fetched and the exact PO number
 * picked out here, rather than trusting the first hit.
 */
export async function findPoByDocNumber(
  docNumber: string,
  context: ActiveRoleContext,
  accessToken: string,
): Promise<POListItem | null> {
  const searchParams = new URLSearchParams({
    company_id: String(context.companyId),
    search: docNumber,
    page: "1",
    size: "25",
  });

  const searchResponse = await yuktiFetch(`/order-management/pos-with-status?${searchParams}`, accessToken);
  const candidates = searchResponse.ok ? ((await searchResponse.json()) as POsWithStatusResponse).data.items : [];

  const wanted = docNumber.trim().toUpperCase();
  const hit = candidates.find(
    (item) => (item.clientPONum ?? "").trim().toUpperCase() === wanted || String(item.docNo) === wanted,
  );

  if (!hit && candidates.length > 0) {
    console.warn(
      `[poLookup] no exact match for "${docNumber}" among:`,
      candidates.map((item) => item.clientPONum ?? String(item.docNo)),
    );
  }

  return hit ?? null;
}
