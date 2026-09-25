export interface ScheduleEntry {
  buyerPOItemId: number;
  scheduledDate: string | null;
  status: string;
  scheduledQty: number;
}

export interface PoItemInfo {
  productName: string;
  erpCode: string;
  image: string[];
}

export interface TimelineStep {
  date: string | null;
  status: string;
  quantity: number;
  /** null when po-doc-details couldn't be cross-referenced for this line — never guessed. */
  itemName: string | null;
  erpCode: string | null;
  image: string[];
}

/**
 * po-schedules already returns a human-readable `status` per schedule item
 * (e.g. "Dispatched") — no statusId→label guessing needed here, unlike the PO
 * list/detail endpoints. Grouped by (item, date, status) rather than just
 * (date, status): two different line items dispatching on the same day are
 * distinct events, not one merged quantity a user can't attribute to either
 * product. `itemLookup` (from poDocDetails.fetchPoItemLookup) supplies the
 * name; a schedule entry with no match in it still gets its own step, just
 * unnamed, rather than being dropped or merged into a same-day/status entry
 * for a different item.
 */
export function buildTimeline(schedules: ScheduleEntry[], itemLookup: Map<number, PoItemInfo>): TimelineStep[] {
  const byKey = new Map<string, TimelineStep>();

  for (const entry of schedules) {
    const date = entry.scheduledDate ?? null;
    const key = `${entry.buyerPOItemId}|${date}|${entry.status}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.quantity += entry.scheduledQty;
    } else {
      const item = itemLookup.get(entry.buyerPOItemId);
      byKey.set(key, {
        date,
        status: entry.status,
        quantity: entry.scheduledQty,
        itemName: item?.productName || null,
        erpCode: item?.erpCode || null,
        image: item?.image ?? [],
      });
    }
  }

  return [...byKey.values()].sort((a, b) => {
    if (a.date === b.date) return 0;
    if (a.date === null) return 1;
    if (b.date === null) return -1;
    return a.date.localeCompare(b.date);
  });
}
