import { describe, expect, it } from "vitest";
import { buildTimeline, type PoItemInfo } from "./poTrack.js";

const NO_LOOKUP = new Map<number, PoItemInfo>();

function lookup(entries: Record<number, Omit<PoItemInfo, "image"> & { image?: string[] }>): Map<number, PoItemInfo> {
  return new Map(Object.entries(entries).map(([id, info]) => [Number(id), { image: [], ...info }]));
}

describe("buildTimeline", () => {
  it("returns one step per schedule entry when items, dates and statuses are unique", () => {
    const steps = buildTimeline(
      [
        { buyerPOItemId: 1, scheduledDate: "2026-09-10", status: "Scheduled", scheduledQty: 5 },
        { buyerPOItemId: 2, scheduledDate: "2026-09-12", status: "Dispatched", scheduledQty: 5 },
      ],
      NO_LOOKUP,
    );
    expect(steps).toEqual([
      { date: "2026-09-10", status: "Scheduled", quantity: 5, itemName: null, erpCode: null, image: [] },
      { date: "2026-09-12", status: "Dispatched", quantity: 5, itemName: null, erpCode: null, image: [] },
    ]);
  });

  it("attaches the product name, ERP code and image from the item lookup", () => {
    const steps = buildTimeline(
      [{ buyerPOItemId: 1, scheduledDate: "2026-09-07", status: "Dispatched", scheduledQty: 10 }],
      lookup({ 1: { productName: "Safety Gloves", erpCode: "ERP-1001", image: ["https://example.com/gloves.jpg"] } }),
    );
    expect(steps[0]).toMatchObject({
      itemName: "Safety Gloves",
      erpCode: "ERP-1001",
      image: ["https://example.com/gloves.jpg"],
    });
  });

  it("sums quantities for the same item sharing a date and status", () => {
    const steps = buildTimeline(
      [
        { buyerPOItemId: 1, scheduledDate: "2026-09-07", status: "Dispatched", scheduledQty: 10 },
        { buyerPOItemId: 1, scheduledDate: "2026-09-07", status: "Dispatched", scheduledQty: 10 },
      ],
      NO_LOOKUP,
    );
    expect(steps).toEqual([
      { date: "2026-09-07", status: "Dispatched", quantity: 20, itemName: null, erpCode: null, image: [] },
    ]);
  });

  it("keeps two different items dispatching on the same day as separate steps, not merged", () => {
    const steps = buildTimeline(
      [
        { buyerPOItemId: 1, scheduledDate: "2026-09-07", status: "Dispatched", scheduledQty: 10 },
        { buyerPOItemId: 2, scheduledDate: "2026-09-07", status: "Dispatched", scheduledQty: 5 },
      ],
      lookup({
        1: { productName: "Safety Gloves", erpCode: "ERP-1001" },
        2: { productName: "Safety Helmet", erpCode: "ERP-2002" },
      }),
    );
    expect(steps).toHaveLength(2);
    expect(steps.map((s) => s.itemName)).toEqual(["Safety Gloves", "Safety Helmet"]);
  });

  it("keeps partial dispatch on the same date as separate steps", () => {
    const steps = buildTimeline(
      [
        { buyerPOItemId: 1, scheduledDate: "2026-09-07", status: "Dispatched", scheduledQty: 10 },
        { buyerPOItemId: 1, scheduledDate: "2026-09-07", status: "Scheduled", scheduledQty: 5 },
      ],
      NO_LOOKUP,
    );
    expect(steps).toHaveLength(2);
  });

  it("sorts chronologically regardless of input order", () => {
    const steps = buildTimeline(
      [
        { buyerPOItemId: 1, scheduledDate: "2026-09-12", status: "Delivered", scheduledQty: 1 },
        { buyerPOItemId: 2, scheduledDate: "2026-09-07", status: "Dispatched", scheduledQty: 1 },
      ],
      NO_LOOKUP,
    );
    expect(steps.map((s) => s.date)).toEqual(["2026-09-07", "2026-09-12"]);
  });

  it("does not guess a name or image when the item isn't in the lookup", () => {
    const steps = buildTimeline(
      [{ buyerPOItemId: 999, scheduledDate: "2026-09-07", status: "Dispatched", scheduledQty: 1 }],
      lookup({ 1: { productName: "Safety Gloves", erpCode: "ERP-1001" } }),
    );
    expect(steps[0].itemName).toBeNull();
    expect(steps[0].image).toEqual([]);
  });

  it("returns an empty list when nothing has been scheduled yet", () => {
    expect(buildTimeline([], NO_LOOKUP)).toEqual([]);
  });
});
