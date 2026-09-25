import { describe, expect, it } from "vitest";
import { derivePoStage, isDraftPo, type POListItem } from "./poLookup.js";

function po(overrides: Partial<POListItem> = {}): POListItem {
  return {
    buyerPOId: 1,
    clientPONum: null,
    docNo: 100,
    statusId: 3,
    status_log: "confirmed PO",
    poDocDate: "2026-01-01",
    total_po_items: 1,
    totalPOAmount: 100,
    ...overrides,
  };
}

describe("derivePoStage", () => {
  it("falls back to status_log when nothing has shipped yet", () => {
    expect(derivePoStage(po({ status_log: "draft PO", total_po_qty: 4, dispatched_qty: 0, delivered_qty: 0 }))).toBe(
      "draft PO",
    );
  });

  it("reports partially dispatched when some but not all quantity has gone out", () => {
    expect(derivePoStage(po({ total_po_qty: 100, dispatched_qty: 30, delivered_qty: 0 }))).toBe(
      "Partially dispatched",
    );
  });

  it("reports fully dispatched when all quantity is out but none delivered", () => {
    expect(derivePoStage(po({ total_po_qty: 100, dispatched_qty: 100, delivered_qty: 0 }))).toBe("Dispatched");
  });

  it("reports partially delivered over the stale confirmed status — the reported bug", () => {
    // This is the exact shape from a live capture: status_log stuck at
    // "confirmed PO" while the quantities show real delivery progress.
    expect(derivePoStage(po({ status_log: "confirmed PO", total_po_qty: 160, dispatched_qty: 20, delivered_qty: 20 }))).toBe(
      "Partially delivered",
    );
  });

  it("reports delivered once the full quantity has arrived", () => {
    expect(derivePoStage(po({ total_po_qty: 50, dispatched_qty: 50, delivered_qty: 50 }))).toBe("Delivered");
  });

  it("treats missing counters as zero rather than throwing", () => {
    expect(derivePoStage(po({ status_log: "draft PO" }))).toBe("draft PO");
  });
});

describe("isDraftPo", () => {
  it("flags a draft PO regardless of casing", () => {
    expect(isDraftPo(po({ status_log: "Draft PO" }))).toBe(true);
    expect(isDraftPo(po({ status_log: "draft po" }))).toBe(true);
  });

  it("does not flag a confirmed or dispatched PO", () => {
    expect(isDraftPo(po({ status_log: "confirmed PO" }))).toBe(false);
  });

  it("reads the raw status_log, not the derived stage — a draft stays a draft even with stray dispatch counters", () => {
    expect(isDraftPo(po({ status_log: "draft PO", dispatched_qty: 5, total_po_qty: 10 }))).toBe(true);
  });
});
