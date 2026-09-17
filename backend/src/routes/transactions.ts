import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { resolveActiveRoleContext } from "../lib/userContext.js";
import { yuktiFetch } from "../lib/aiProcmartClient.js";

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

// Feature A — capped to the 3 most recent active transactions (product decision).
// Built on GET /order-management/pos-with-status — confirmed live that this is
// where real order activity actually shows up. The order flow is two-stage
// (Requirement/Quotation → Purchase Order); requirements-with-status was tried
// first but came back empty against a real account since activity had already
// progressed past that pre-quote stage, while this endpoint (already proven
// working for Feature B's doc-number lookup) has real data.
// TODO: the exact "active" statusId/status_filter set is still open (PRD §6.2)
// — this currently fetches the most recent POs unfiltered by status.
transactionsRoute.get("/active", async (c) => {
  const accessToken = c.get("accessToken");

  const context = await resolveActiveRoleContext(accessToken);
  if (!context) {
    return c.json({ error: "could_not_resolve_company_context" }, 502);
  }

  const params = new URLSearchParams({
    company_id: String(context.companyId),
    branch_id: String(context.branchId),
    page: "1",
    size: "3",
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

  return c.json({ transactions });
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
  const hsnCode = product.HSNCode ?? product.hsnCode;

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

  const searchParams = new URLSearchParams({
    company_id: String(context.companyId),
    search: docNumber,
    page: "1",
    size: "1",
  });

  const searchResponse = await yuktiFetch(`/order-management/pos-with-status?${searchParams}`, accessToken);
  const hit = searchResponse.ok ? ((await searchResponse.json()) as POsWithStatusResponse).data.items[0] : undefined;

  if (!hit) {
    return c.json({ error: "not_found" }, 404);
  }

  const detailResponse = await yuktiFetch(
    `/order-management/po-doc-details/${hit.buyerPOId}?company_id=${context.companyId}`,
    accessToken,
  );
  if (!detailResponse.ok) {
    return c.json({ error: "not_found" }, 404);
  }

  const detail = (await detailResponse.json()) as PODocDetailsResponse;

  const items = detail.data.products.map((product) => {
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
      image: product.image ?? [],
      productLabel: "rate_contract",
    };
  });

  return c.json({
    docNumber: hit.clientPONum ?? String(hit.docNo),
    items,
    role: { companyId: context.companyId, branchId: context.branchId },
  });
});
