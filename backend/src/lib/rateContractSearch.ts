import { yuktiFetch } from "./aiProcmartClient.js";
import type { ActiveRoleContext } from "./userContext.js";

// Confirmed live via the site's own search bar network call: GET /search
// (NOT /api/search/perm-materials, which is a different, uncontracted catalog
// index with no pricing/rate-contract data). Note the camelCase param
// convention here (companyId/branchIds) — different from the snake_case
// (company_id/branch_id) used by /order-management endpoints.
export interface SearchProduct {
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

/**
 * Every currently active rate-contract product the search index returns for
 * `erpCode`, or null if the lookup itself failed. "query" is full-text, so
 * callers must still confirm an exact `companyERPCode` match.
 */
export async function searchRateContractsByErpCode(
  erpCode: string,
  context: ActiveRoleContext,
  accessToken: string,
): Promise<SearchProduct[] | null> {
  const params = new URLSearchParams();
  params.set("query", erpCode);
  params.set("page", "1");
  params.set("size", "10");
  params.set("companyId", String(context.companyId));
  params.append("branchIds", String(context.branchId));
  params.append("branchIds", "0");

  const response = await yuktiFetch(`/search?${params}`, accessToken);
  if (!response.ok) return null;
  return ((await response.json()) as SearchResponse).products;
}
