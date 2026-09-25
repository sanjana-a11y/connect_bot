import { yuktiFetch } from "./aiProcmartClient.js";
import { attachProductImages } from "./productImages.js";
import type { POListItem } from "./poLookup.js";
import type { ActiveRoleContext } from "./userContext.js";
import {
  extractDispatchedQuantity,
  extractLineStatus,
  findLineItems,
  isRecord,
  pickNumber,
  toImageUrls,
} from "./fieldExtract.js";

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

interface PoItemInfo {
  productName: string;
  erpCode: string;
  image: string[];
}

async function fetchPoDocDetailsRows(
  buyerPOId: number,
  companyId: number,
  accessToken: string,
): Promise<{ rows: Record<string, unknown>[]; data: Record<string, unknown> } | null> {
  // `size` is required: without it this endpoint returns only the first couple
  // of lines, so a 5-line PO came back with 2. Paged large enough to hold any
  // realistic document in one call.
  const detailParams = new URLSearchParams({ company_id: String(companyId), page: "1", size: "500" });
  const detailResponse = await yuktiFetch(`/order-management/po-doc-details/${buyerPOId}?${detailParams}`, accessToken);
  if (!detailResponse.ok) return null;

  const detail = (await detailResponse.json()) as PODocDetailsResponse;
  const data = (detail.data ?? {}) as unknown as Record<string, unknown>;
  return { rows: findLineItems(data).rows, data };
}

/**
 * po-schedules (poTrack.ts) identifies lines only by `buyerPOItemId`, with no
 * product name or ERP code attached — this fills that gap by cross-referencing
 * po-doc-details, the same endpoint the clone flow already reads. If
 * `buyerPOItemId` isn't actually present on that payload (unconfirmed live),
 * this comes back empty and the track view falls back to an unnamed line
 * rather than guessing which product a schedule entry belongs to.
 */
export async function fetchPoItemLookup(
  buyerPOId: number,
  companyId: number,
  branchId: number,
  accessToken: string,
): Promise<Map<number, PoItemInfo>> {
  const result = await fetchPoDocDetailsRows(buyerPOId, companyId, accessToken);
  const lookup = new Map<number, PoItemInfo>();
  if (!result) return lookup;

  // Reuses the same image-resolution fallback the clone flow already relies
  // on: po-doc-details often doesn't carry an inline image, so this batches a
  // lookup by rate-contract id / ERP code for whatever came back empty rather
  // than duplicating that logic here.
  const entries: (PoItemInfo & { buyerPOItemId: number; buyerRateContractId: number })[] = [];
  for (const row of result.rows) {
    const buyerPOItemId = pickNumber(row, ["buyerPOItemId"]);
    if (buyerPOItemId === undefined) continue;
    const product = row as unknown as PODetailItem;
    entries.push({
      buyerPOItemId,
      productName: product.productName ?? "",
      erpCode: product.companyERPCode ?? "",
      buyerRateContractId: product.buyerRateContractId ?? 0,
      image: toImageUrls(product),
    });
  }

  await attachProductImages(entries, companyId, branchId, accessToken);
  for (const entry of entries) {
    lookup.set(entry.buyerPOItemId, { productName: entry.productName, erpCode: entry.erpCode, image: entry.image });
  }

  if (result.rows.length > 0 && lookup.size === 0) {
    console.warn("[poDocDetails] po-doc-details rows have no buyerPOItemId — track view can't name items for this PO");
  }

  return lookup;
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

/**
 * Full line items + per-line fulfilment state for one PO, used by the clone
 * (Feature B) flow. `items` stays exactly the cart schema — fulfilment fields
 * live only in the parallel `lines` array and must never be written into
 * procmart-cart.
 */
export async function fetchPoDocDetails(hit: POListItem, context: ActiveRoleContext, accessToken: string) {
  const result = await fetchPoDocDetailsRows(hit.buyerPOId, context.companyId, accessToken);
  if (!result) return null;

  const { rows, data } = result;
  const products = rows as unknown as PODetailItem[];
  const poHeader = isRecord(data.po) ? data.po : {};

  const items = products.map((product) => {
    const fields = extractPOItemFields(product);
    if (fields.price === 0) {
      console.error(`[poDocDetails] item has no resolvable price, raw product:`, JSON.stringify(product));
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

  const reqId =
    pickNumber(poHeader, ["reqId", "buyerReqId", "requirementId", "buyerRequirementId"]) ??
    pickNumber(data, ["reqId", "buyerReqId", "requirementId", "buyerRequirementId"]) ??
    null;

  return { items, lines, reqId };
}
