import { describe, expect, it } from "vitest";
import { combineDuplicates } from "./duplicateMerge.js";

describe("combineDuplicates", () => {
  it("leaves a list with no repeats untouched", () => {
    const { items, duplicates } = combineDuplicates([
      { erpCode: "ERP-1001", quantity: 2 },
      { erpCode: "ERP-1002", quantity: 3 },
    ]);
    expect(items).toEqual([
      { erpCode: "ERP-1001", quantity: 2 },
      { erpCode: "ERP-1002", quantity: 3 },
    ]);
    expect(duplicates).toEqual([]);
  });

  it("sums quantities for a repeated code and reports the merge", () => {
    const { items, duplicates } = combineDuplicates([
      { erpCode: "ERP-1001", quantity: 2 },
      { erpCode: "ERP-1002", quantity: 3 },
      { erpCode: "ERP-1001", quantity: 5 },
      { erpCode: "ERP-1001", quantity: 1 },
    ]);
    expect(items).toEqual([
      { erpCode: "ERP-1001", quantity: 8 },
      { erpCode: "ERP-1002", quantity: 3 },
    ]);
    expect(duplicates).toEqual([{ erpCode: "ERP-1001", occurrences: 3, quantity: 8 }]);
  });

  it("preserves first-seen order of the combined lines", () => {
    const { items } = combineDuplicates([
      { erpCode: "B", quantity: 1 },
      { erpCode: "A", quantity: 1 },
      { erpCode: "B", quantity: 1 },
    ]);
    expect(items.map((i) => i.erpCode)).toEqual(["B", "A"]);
  });

  it("treats differently-cased codes as distinct, matching the exact-match lookup", () => {
    const { items, duplicates } = combineDuplicates([
      { erpCode: "erp-1001", quantity: 1 },
      { erpCode: "ERP-1001", quantity: 1 },
    ]);
    expect(items).toHaveLength(2);
    expect(duplicates).toEqual([]);
  });

  it("handles an empty list", () => {
    expect(combineDuplicates([])).toEqual({ items: [], duplicates: [] });
  });
});
