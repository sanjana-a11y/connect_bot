import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { resolveActiveRoleContext } from "../lib/userContext.js";
import { yuktiFetch } from "../lib/aiProcmartClient.js";
import {
  extractDispatchedQuantity,
  extractLineStatus,
  findLineItems,
  isRecord,
  pickNumber,
  toImageUrls,
} from "../lib/fieldExtract.js";
import { attachProductImages } from "../lib/productImages.js";

export const transactionsRoute = new Hono<{ Variables: AuthVariables }>();

transactionsRoute.use("*", requireAuth);

interface POListItem {
  buyerPOId: number;
  clientPONum: string | null;
  docNo: number;
  statusId: number;
  status_log: string;
  poDocDate: string;
  total_po_items: number;
  totalPOAmount: number;
}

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
// — this currently fetches the most recent POs unfiltered by status.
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

  const transactions = body.data.items.map((item) => ({
    docNumber: item.clientPONum ?? String(item.docNo),
    status: item.status_log,
    date: item.poDocDate,
    itemCount: item.total_po_items,
    totalValue: item.totalPOAmount,
  }));

  // Upstream doesn't return a total count, so "more available" is inferred
  // from a full page coming back — an approximation, not an exact count.
  const hasMore = transactions.length === TRANSACTIONS_PAGE_SIZE;

  return c.json({ transactions, hasMore });
});

// PO detail item fields are typed `any` in the reference beyond the PO-header
// fields it explicitly documents. TEMP DEBUG: the item-level price/qty/gst
// field names aren't confirmed live yet — the request-building example for
// POST /core/buyer-po/create used "bPOQty"/"bPOUnitPrice"/"bPOGSTRate" naming,
// so those are tried as fallbacks alongside the plain names, and the raw
// object is logged whenever price still can't be found.
interface PODetailItem {
  materialId: number;
  companyERPCode: string;
  productName?: string;
  brandName?: string;
  categoryName?: string;
  UOM?: string;
  companyERPUOM?: string;
  image?: string[];
  buyerRateContractId?: number;
  companyHSNOverride?: number;
  companyGSTOverride?: number;
  leadTime?: number;
  [key: string]: unknown;
}

interface PODocDetailsResponse {
  data: { products: PODetailItem[] };
}

function extractPOItemFields(product: PODetailItem) {
  const qty = product.qty ?? product.bPOQty;
  const price = product.unitPrice ?? product.bPOUnitPrice ?? product.price;
  const gstRate = product.gstRate ?? product.bPOGSTRate;
  const hsnCode = product.HSNCode ?? product.hsnCode ?? product.bPOHSNCode;

  return {
    qty: typeof qty === "number" ? qty : 0,
    price: typeof price === "number" ? price : 0,
    gstRate: typeof gstRate === "number" ? gstRate : 0,
    hsnCode: typeof hsnCode === "number" ? hsnCode : 0,
  };
}

// Feature B — must validate the doc belongs to the requesting user/company and
// return the same 404 for "not found" and "not owned" (PRD §5.2), to avoid
// leaking existence of other companies' docs. Scoping the search to
// context.companyId is what enforces that — a doc number that exists but
// belongs to another company simply won't show up in these results.
// Two-step lookup, same shape as the resolver: search pos-with-status by doc
// number to find the buyerPOId, then po-doc-details for full line items.
transactionsRoute.get("/:docNumber", async (c) => {
  const accessToken = c.get("accessToken");
  const docNumber = c.req.param("docNumber");

  const context = await resolveActiveRoleContext(accessToken);
  if (!context) {
    return c.json({ error: "could_not_resolve_company_context" }, 502);
  }

  // `search` is a partial/full-text match, not an exact filter, so several
  // documents can come back — "1103910043" also matches "1103910043A". Taking
  // the first hit silently returned the wrong document (and therefore the
  // wrong line items), so a page of candidates is fetched and the exact doc
  // number is picked out below. Same trap as the ERP-code resolver.
  const searchParams = new URLSearchParams({
    company_id: String(context.companyId),
    search: docNumber,
    page: "1",
    size: "25",
  });

  const searchResponse = await yuktiFetch(`/order-management/pos-with-status?${searchParams}`, accessToken);
  const candidates = searchResponse.ok
    ? ((await searchResponse.json()) as POsWithStatusResponse).data.items
    : [];

  const wanted = docNumber.trim().toUpperCase();
  const hit = candidates.find(
    (item) => (item.clientPONum ?? "").trim().toUpperCase() === wanted || String(item.docNo) === wanted,
  );

  if (!hit && candidates.length > 0) {
    console.warn(
      `[transactions] no exact match for "${docNumber}" among:`,
      candidates.map((item) => item.clientPONum ?? String(item.docNo)),
    );
  }

  if (!hit) {
    return c.json({ error: "not_found" }, 404);
  }

  // `size` is required: without it this endpoint returns only the first couple
  // of lines, so a 5-line PO came back with 2. Paged large enough to hold any
  // realistic document in one call.
  const detailParams = new URLSearchParams({
    company_id: String(context.companyId),
    page: "1",
    size: "500",
  });

  const detailResponse = await yuktiFetch(
    `/order-management/po-doc-details/${hit.buyerPOId}?${detailParams}`,
    accessToken,
  );
  if (!detailResponse.ok) {
    return c.json({ error: "not_found" }, 404);
  }

  const detail = (await detailResponse.json()) as PODocDetailsResponse;

  const data = (detail.data ?? {}) as unknown as Record<string, unknown>;
  const { key: lineItemsKey, rows } = findLineItems(data);
  const products = rows as unknown as PODetailItem[];

  // TEMP DIAGNOSTIC: names which key the line items were read from and how
  // many came back, so a short list can be traced to the payload rather than
  // to the UI. Keys only, no values.
  const poHeader = isRecord(data.po) ? data.po : {};

  console.log("[transactions] po-doc-details:", {
    dataKeys: Object.keys(data),
    lineItemsKey,
    lineItemCount: products.length,
    headerItemCount: hit.total_po_items,
    firstProductKeys: rows[0] ? Object.keys(rows[0]) : [],
    poKeys: Object.keys(poHeader),
    // Numeric count/total/page fields only — these reveal whether the payload
    // is paginated. Deliberately excludes strings, which carry vendor/address
    // details that don't belong in a log.
    poCounts: Object.fromEntries(
      Object.entries(poHeader).filter(
        ([key, value]) => typeof value === "number" && /count|total|item|qty|page|size/i.test(key),
      ),
    ),
  });

  const items = products.map((product) => {
    const fields = extractPOItemFields(product);
    if (fields.price === 0) {
      console.error(`[transactions] po-doc-details item has no resolvable price, raw product:`, JSON.stringify(product));
    }

    return {
      materialId: product.materialId,
      buyerRateContractId: product.buyerRateContractId ?? 0,
      productName: product.productName ?? "",
      erpCode: product.companyERPCode,
      companyERPCode: product.companyERPCode,
      price: fields.price,
      quantity: fields.qty,
      UOM: product.UOM ?? "",
      companyERPUOM: product.companyERPUOM ?? product.UOM ?? "",
      brandName: product.brandName ?? "",
      categoryName: product.categoryName ?? "",
      gstRate: fields.gstRate,
      HSNCode: fields.hsnCode,
      companyHSNOverride: product.companyHSNOverride ?? fields.hsnCode,
      companyGSTOverride: product.companyGSTOverride ?? fields.gstRate,
      leadTime: product.leadTime ?? 0,
      image: toImageUrls(product),
      productLabel: "rate_contract",
    };
  });

  await attachProductImages(items, context.companyId, context.branchId, accessToken);

  // Fulfilment state per line, parallel to `items` by index. Kept separate so
  // `items` stays exactly the cart schema — these fields must never be written
  // into procmart-cart.
  const lines = rows.map((product) => {
    const statusId = pickNumber(product, ["statusId"]) ?? null;
    return {
      // PO lines carry a numeric statusId with no label. The list endpoint
      // returns both statusId and status_log for the document, so when a line
      // sits at the document's own status we can name it; otherwise the label
      // is left empty rather than invented.
      statusId,
      status: extractLineStatus(product) || (statusId === hit.statusId ? hit.status_log : ""),
      dispatchedQuantity: extractDispatchedQuantity(product) ?? null,
      amountWithTax: pickNumber(product, ["bPOItemAmountWithTax", "amountWithTax", "totalAmount"]) ?? null,
    };
  });

  // TEMP DIAGNOSTIC: the statusId → label mapping is not known yet, so the
  // distinct values are logged to be matched against what the site displays.
  console.log("[transactions] line statusIds:", [...new Set(lines.map((l) => l.statusId))]);

  return c.json({
    docNumber: hit.clientPONum ?? String(hit.docNo),
    lines,
    // Both ids are returned so the widget can deep-link to the site's own
    // order-flow page, which is keyed by requirement id + PO id rather than
    // by the printed doc number.
    buyerPOId: hit.buyerPOId,
    reqId:
      pickNumber(poHeader, ["reqId", "buyerReqId", "requirementId", "buyerRequirementId"]) ??
      pickNumber(data, ["reqId", "buyerReqId", "requirementId", "buyerRequirementId"]) ??
      null,
    items,
    role: { companyId: context.companyId, branchId: context.branchId },
  });
});
