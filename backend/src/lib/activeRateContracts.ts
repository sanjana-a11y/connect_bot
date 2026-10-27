import { searchRateContractsByErpCode, type SearchProduct } from "./rateContractSearch.js";
import type { ActiveRoleContext } from "./userContext.js";

export type UnavailableReason = "rate_contract_inactive" | "rate_contract_changed" | "search_failed";

export interface UnavailableItem {
  erpCode: string;
  reason: UnavailableReason;
}

interface ClonedItem {
  erpCode: string;
  buyerRateContractId: number;
}

/**
 * A past PO line may point at a rate contract that has since been deleted or
 * replaced. Only lines whose exact `buyerRateContractId` is still returned by
 * the live search are active. If the same ERP code has other active contracts
 * but not this one, the contract was replaced ("changed") — the new one may
 * carry different pricing, so it is never swapped in silently; the user adds
 * it deliberately via "Add by ERP code". `null` results (a failed lookup)
 * fail closed: an unverifiable line is not added.
 */
export function partitionByActiveContract<T extends ClonedItem>(
  items: T[],
  searchResults: Map<string, SearchProduct[] | null>,
): { active: T[]; unavailable: UnavailableItem[] } {
  const active: T[] = [];
  const unavailable: UnavailableItem[] = [];

  for (const item of items) {
    const products = searchResults.get(item.erpCode);
    const sameCode = products?.filter((p) => p.companyERPCode === item.erpCode) ?? [];

    if (!products) {
      unavailable.push({ erpCode: item.erpCode, reason: "search_failed" });
    } else if (sameCode.some((p) => p.buyerRateContractId === item.buyerRateContractId)) {
      active.push(item);
    } else {
      unavailable.push({
        erpCode: item.erpCode,
        reason: sameCode.length > 0 ? "rate_contract_changed" : "rate_contract_inactive",
      });
    }
  }

  return { active, unavailable };
}

/** One search per distinct ERP code, run in parallel, then partitioned. */
export async function filterActiveRateContracts<T extends ClonedItem>(
  items: T[],
  context: ActiveRoleContext,
  accessToken: string,
): Promise<{ active: T[]; unavailable: UnavailableItem[] }> {
  const codes = [...new Set(items.map((item) => item.erpCode))];
  const results = await Promise.all(codes.map((code) => searchRateContractsByErpCode(code, context, accessToken)));
  return partitionByActiveContract(items, new Map(codes.map((code, i) => [code, results[i]])));
}
