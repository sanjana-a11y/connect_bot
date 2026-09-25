import { yuktiFetch } from "./aiProcmartClient.js";
import { toImageUrls } from "./fieldExtract.js";
import { attachProductImages } from "./productImages.js";
import { combineDuplicates, type DuplicateMerge } from "./duplicateMerge.js";
import type { ActiveRoleContext } from "./userContext.js";

export interface ResolveInputItem {
  erpCode: string;
  quantity: number;
}

export interface UnmatchedItem {
  erpCode: string;
  reason: string;
}

export type { DuplicateMerge };

export interface MatchedItem {
  buyerRateContractId: number;
  image: string[];
  [key: string]: unknown;
}

/** One ERP code that matched more than one active product — the user must pick which one. */
export interface ChoiceGroup {
  erpCode: string;
  quantity: number;
  options: MatchedItem[];
}

// Confirmed live via the site's own search bar network call: GET /search
// (NOT /api/search/perm-materials, which is a different, uncontracted catalog
// index with no pricing/rate-contract data). Note the camelCase param
// convention here (companyId/branchIds) — different from the snake_case
// (company_id/branch_id) used by /order-management endpoints.
interface SearchProduct {
  id: number;
  buyerRateContractId: number;
  productName: string;
  companyERPCode: string;
  UOM: string;
  companyERPUOM: string;
  brandName: string;
  categoryName: string;
  leadTime: number;
  price: string | null;
  unitPrice: string | null;
  image: string[];
  materialImage: string[];
  contractType: string;
}

interface SearchResponse {
  products: SearchProduct[];
}

function buildMatchedItem(product: SearchProduct, erpCode: string, quantity: number): MatchedItem | null {
  // `Number(null)` is 0, which passes `isFinite` — checked separately so a
  // null/undefined price is never mistaken for a valid, zero-value one.
  const rawPrice = product.price ?? product.unitPrice;
  if (rawPrice === null || rawPrice === undefined) return null;
  const price = Number(rawPrice);
  if (!Number.isFinite(price)) return null;

  return {
    materialId: product.id,
    buyerRateContractId: product.buyerRateContractId,
    productName: product.productName,
    erpCode,
    companyERPCode: product.companyERPCode,
    price,
    quantity,
    UOM: product.UOM,
    companyERPUOM: product.companyERPUOM,
    brandName: product.brandName,
    categoryName: product.categoryName,
    // KNOWN GAP: the real response has no gstRate/HSNCode/company overrides
    // at all — confirmed from a live capture, not a guess. Defaulted to 0;
    // GST/HSN will need a different source once one is found, since getting
    // tax wrong is worse than showing it as missing.
    gstRate: 0,
    HSNCode: 0,
    companyHSNOverride: 0,
    companyGSTOverride: 0,
    leadTime: product.leadTime,
    image: toImageUrls(product as unknown as Record<string, unknown>),
    productLabel: product.contractType || "rate_contract",
  };
}

/**
 * Classifies one ERP code's search results without touching the network, so
 * it's unit-testable on a canned product list. "query" is full-text search,
 * not an exact filter — confirm the exact ERP code match rather than trusting
 * result order (a fuzzy match on the wrong code was the earlier bug on the
 * other search endpoint). More than one exact match (e.g. the same code
 * shared across variants) can't be auto-picked without risking the wrong
 * product landing in the cart, so it comes back as a choice for the user to
 * resolve themselves instead.
 */
export function classifyProducts(
  products: SearchProduct[],
  erpCode: string,
  quantity: number,
): { kind: "unmatched"; reason: string } | { kind: "matched"; item: MatchedItem } | { kind: "choice"; options: MatchedItem[] } {
  const candidates = products.filter((p) => p.companyERPCode === erpCode);
  if (candidates.length === 0) {
    return { kind: "unmatched", reason: "no_active_rate_contract" };
  }

  const built = candidates
    .map((p) => buildMatchedItem(p, erpCode, quantity))
    .filter((item): item is MatchedItem => item !== null);

  if (built.length === 0) {
    return { kind: "unmatched", reason: "missing_rate_contract_data" };
  }
  if (built.length === 1) {
    return { kind: "matched", item: built[0] };
  }
  return { kind: "choice", options: built };
}

/**
 * Shared by the paste and file-upload bulk-add flows. Resolves each
 * (erpCode, quantity) pair against the live rate-contract search endpoint —
 * this is the "existing ERP-code resolution logic" CLAUDE.md calls out as
 * already built; do not duplicate it into a second implementation.
 */
export async function resolveErpCodeItems(
  items: ResolveInputItem[],
  context: ActiveRoleContext,
  accessToken: string,
): Promise<{ matched: MatchedItem[]; unmatched: UnmatchedItem[]; choices: ChoiceGroup[]; duplicates: DuplicateMerge[] }> {
  const unmatched: UnmatchedItem[] = [];
  const matched: MatchedItem[] = [];
  const choices: ChoiceGroup[] = [];
  // Collapse repeats before hitting the network — one lookup per code.
  const { items: deduped, duplicates } = combineDuplicates(items);

  for (const item of deduped) {
    const params = new URLSearchParams();
    params.set("query", item.erpCode);
    params.set("page", "1");
    params.set("size", "10");
    params.set("companyId", String(context.companyId));
    params.append("branchIds", String(context.branchId));
    params.append("branchIds", "0");

    const response = await yuktiFetch(`/search?${params}`, accessToken);
    if (!response.ok) {
      unmatched.push({ erpCode: item.erpCode, reason: "search_failed" });
      continue;
    }

    const body = (await response.json()) as SearchResponse;
    const result = classifyProducts(body.products, item.erpCode, item.quantity);

    if (result.kind === "unmatched") unmatched.push({ erpCode: item.erpCode, reason: result.reason });
    else if (result.kind === "matched") matched.push(result.item);
    else choices.push({ erpCode: item.erpCode, quantity: item.quantity, options: result.options });
  }

  // One call covers both: attachProductImages mutates each item's `image` by
  // reference, so choice options (nested inside `choices`) get filled in too.
  await attachProductImages([...matched, ...choices.flatMap((c) => c.options)], context.companyId, context.branchId, accessToken);

  return { matched, unmatched, choices, duplicates };
}
