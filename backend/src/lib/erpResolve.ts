import { yuktiFetch } from "./aiProcmartClient.js";
import { toImageUrls } from "./fieldExtract.js";
import { attachProductImages } from "./productImages.js";
import type { ActiveRoleContext } from "./userContext.js";

export interface ResolveInputItem {
  erpCode: string;
  quantity: number;
}

export interface UnmatchedItem {
  erpCode: string;
  reason: string;
}

export interface DuplicateMerge {
  erpCode: string;
  /** How many input rows carried this code. */
  occurrences: number;
  /** Summed quantity across those rows. */
  quantity: number;
}

/**
 * Collapses repeated ERP codes into one line, summing quantities.
 *
 * Without this, one code on three rows resolves to three identical preview
 * rows the user has to reconcile by hand — and since the cart merges by
 * materialId anyway (cart.ts), they would silently collapse on add, making
 * the preview disagree with what actually lands in the cart. Matching is an
 * exact string compare against companyERPCode, so codes are keyed exactly as
 * written rather than case-folded.
 */
export function combineDuplicates(items: ResolveInputItem[]): {
  items: ResolveInputItem[];
  duplicates: DuplicateMerge[];
} {
  const byCode = new Map<string, { quantity: number; occurrences: number }>();

  for (const item of items) {
    const existing = byCode.get(item.erpCode);
    if (existing) {
      existing.quantity += item.quantity;
      existing.occurrences += 1;
    } else {
      byCode.set(item.erpCode, { quantity: item.quantity, occurrences: 1 });
    }
  }

  const combined: ResolveInputItem[] = [];
  const duplicates: DuplicateMerge[] = [];
  for (const [erpCode, { quantity, occurrences }] of byCode) {
    combined.push({ erpCode, quantity });
    if (occurrences > 1) duplicates.push({ erpCode, occurrences, quantity });
  }

  return { items: combined, duplicates };
}

export interface MatchedItem {
  buyerRateContractId: number;
  image: string[];
  [key: string]: unknown;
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
  price: string;
  unitPrice: string;
  image: string[];
  materialImage: string[];
  contractType: string;
}

interface SearchResponse {
  products: SearchProduct[];
}

/**
 * Shared by the paste and file-upload bulk-add flows. Resolves each
 * (erpCode, quantity) pair against the live rate-contract search endpoint —
 * this is the "existing ERP-code resolution logic" CLAUDE.md calls out as
 * already built; do not duplicate it into a second implementation.
 *
 * KNOWN GAP: the real response has no gstRate/HSNCode/company overrides at
 * all — confirmed from a live capture, not a guess. Defaulted to 0 below;
 * GST/HSN will need a different source once one is found, since getting tax
 * wrong is worse than showing it as missing.
 */
export async function resolveErpCodeItems(
  items: ResolveInputItem[],
  context: ActiveRoleContext,
  accessToken: string,
): Promise<{ matched: MatchedItem[]; unmatched: UnmatchedItem[]; duplicates: DuplicateMerge[] }> {
  const unmatched: UnmatchedItem[] = [];
  const matched: MatchedItem[] = [];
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
    // "query" is full-text search, not an exact filter — confirm the exact
    // ERP code match rather than trusting result order (a fuzzy match on the
    // wrong code was the earlier bug on the other search endpoint).
    const product = body.products.find((p) => p.companyERPCode === item.erpCode);

    if (!product) {
      unmatched.push({ erpCode: item.erpCode, reason: "no_active_rate_contract" });
      continue;
    }

    const price = Number(product.price ?? product.unitPrice);
    if (!Number.isFinite(price)) {
      unmatched.push({ erpCode: item.erpCode, reason: "missing_rate_contract_data" });
      continue;
    }

    matched.push({
      materialId: product.id,
      buyerRateContractId: product.buyerRateContractId,
      productName: product.productName,
      erpCode: item.erpCode,
      companyERPCode: product.companyERPCode,
      price,
      quantity: item.quantity,
      UOM: product.UOM,
      companyERPUOM: product.companyERPUOM,
      brandName: product.brandName,
      categoryName: product.categoryName,
      gstRate: 0,
      HSNCode: 0,
      companyHSNOverride: 0,
      companyGSTOverride: 0,
      leadTime: product.leadTime,
      image: toImageUrls(product as unknown as Record<string, unknown>),
      productLabel: product.contractType || "rate_contract",
    });
  }

  await attachProductImages(matched, context.companyId, context.branchId, accessToken);

  return { matched, unmatched, duplicates };
}
