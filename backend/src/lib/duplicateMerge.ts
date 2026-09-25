import type { ResolveInputItem } from "./erpResolve.js";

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
