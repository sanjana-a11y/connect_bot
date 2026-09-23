import { yuktiFetch } from "./aiProcmartClient.js";
import { isRecord, toImageUrls } from "./fieldExtract.js";

/** Parallel product lookups in flight at once, to avoid hammering upstream. */
const CONCURRENCY = 6;

interface ImageTarget {
  buyerRateContractId: number;
  image: string[];
  companyERPCode?: string;
  erpCode?: string;
}

/**
 * Product images live on GET /comprehensive/product/{buyerRateContractId}
 * (`materialImage`), which the list/search payloads don't always carry. Images
 * are cosmetic, so every failure here resolves to "no image" rather than
 * failing the flow the items belong to.
 */
export async function fetchProductImages(
  buyerRateContractId: number,
  companyId: number,
  branchId: number,
  accessToken: string,
): Promise<string[]> {
  const params = new URLSearchParams({ company_id: String(companyId) });
  params.append("branch_ids", String(branchId));
  params.append("branch_ids", "0");

  try {
    const response = await yuktiFetch(`/comprehensive/product/${buyerRateContractId}?${params}`, accessToken);
    if (!response.ok) {
      console.warn(`[productImages] ${buyerRateContractId}: lookup returned ${response.status}`);
      return [];
    }

    const body = (await response.json()) as unknown;
    if (!isRecord(body)) return [];

    const product = isRecord(body.data) ? body.data : body;
    const urls = toImageUrls(product);
    if (urls.length === 0) {
      console.warn(`[productImages] ${buyerRateContractId}: 200 but no image found. keys:`, Object.keys(product));
    }
    return urls;
  } catch (error) {
    console.error(`[productImages] lookup failed for rate contract ${buyerRateContractId}:`, error);
    return [];
  }
}

/**
 * Fallback for items that arrive without a rate-contract id (PO line items
 * don't always carry one). The catalog search is keyed by ERP code and is the
 * same call the bulk-add flow already resolves prices through. Note the
 * camelCase params here — /search differs from /order-management's snake_case.
 */
async function findByErpCode(
  erpCode: string,
  companyId: number,
  branchId: number,
  accessToken: string,
): Promise<{ images: string[]; buyerRateContractId: number }> {
  const empty = { images: [], buyerRateContractId: 0 };
  const params = new URLSearchParams({ query: erpCode, page: "1", size: "10", companyId: String(companyId) });
  params.append("branchIds", String(branchId));
  params.append("branchIds", "0");

  try {
    const response = await yuktiFetch(`/search?${params}`, accessToken);
    if (!response.ok) return empty;

    const body = (await response.json()) as { products?: unknown };
    const products = Array.isArray(body.products) ? body.products : [];
    // "query" is full-text, not an exact filter — confirm the code matches.
    const product = products.filter(isRecord).find((p) => p.companyERPCode === erpCode);
    if (!product) return empty;

    return {
      images: toImageUrls(product),
      buyerRateContractId: Number(product.buyerRateContractId) || 0,
    };
  } catch (error) {
    console.error(`[productImages] search fallback failed for ${erpCode}:`, error);
    return empty;
  }
}

async function resolveImages(
  item: ImageTarget,
  companyId: number,
  branchId: number,
  accessToken: string,
): Promise<string[]> {
  if (item.buyerRateContractId > 0) {
    const direct = await fetchProductImages(item.buyerRateContractId, companyId, branchId, accessToken);
    if (direct.length > 0) return direct;
  }

  const code = item.companyERPCode || item.erpCode;
  if (!code) return [];

  const found = await findByErpCode(code, companyId, branchId, accessToken);
  if (found.images.length > 0) return found.images;
  if (found.buyerRateContractId > 0 && found.buyerRateContractId !== item.buyerRateContractId) {
    return fetchProductImages(found.buyerRateContractId, companyId, branchId, accessToken);
  }
  return [];
}

/**
 * Fills in `image` for any line item that arrived without one, in small
 * batches, by rate-contract id when there is one and by ERP code otherwise.
 */
export async function attachProductImages<T extends ImageTarget>(
  items: T[],
  companyId: number,
  branchId: number,
  accessToken: string,
): Promise<T[]> {
  const inline = items.filter((item) => item.image.length > 0).length;
  const pending = items.filter((item) => item.image.length === 0);

  for (let start = 0; start < pending.length; start += CONCURRENCY) {
    const batch = pending.slice(start, start + CONCURRENCY);
    await Promise.all(
      batch.map(async (item) => {
        item.image = await resolveImages(item, companyId, branchId, accessToken);
      }),
    );
  }

  // TEMP DIAGNOSTIC: one line per request showing where images came from, so a
  // "no images" report can be pinned to lookup vs. render. Remove once stable.
  console.log("[productImages] summary:", {
    items: items.length,
    inlineFromListPayload: inline,
    lookedUp: pending.length,
    resolvedByLookup: pending.filter((item) => item.image.length > 0).length,
    unresolved: pending
      .filter((item) => item.image.length === 0)
      .map((item) => ({
        erpCode: item.companyERPCode || item.erpCode,
        buyerRateContractId: item.buyerRateContractId,
      })),
    sampleUrl: items.find((item) => item.image.length > 0)?.image[0] ?? null,
  });

  return items;
}
