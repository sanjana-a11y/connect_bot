import { describe, expect, it } from "vitest";
import { classifyProducts } from "./erpResolve.js";

function product(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    buyerRateContractId: 100,
    productName: "Safety Gloves",
    companyERPCode: "ERP-1001",
    UOM: "PCS",
    companyERPUOM: "PCS",
    brandName: "Acme",
    categoryName: "PPE",
    leadTime: 3,
    price: "50",
    unitPrice: "50",
    image: [],
    materialImage: [],
    contractType: "rate_contract",
    ...overrides,
  };
}

describe("classifyProducts", () => {
  it("reports unmatched when no product has the exact ERP code", () => {
    const result = classifyProducts([product({ companyERPCode: "ERP-9999" })], "ERP-1001", 5);
    expect(result).toEqual({ kind: "unmatched", reason: "no_active_rate_contract" });
  });

  it("ignores a fuzzy full-text hit that isn't an exact code match", () => {
    // "query" search can return partial matches — a product whose code merely
    // contains the searched string must not be treated as a match.
    const result = classifyProducts([product({ companyERPCode: "ERP-10010" })], "ERP-1001", 5);
    expect(result.kind).toBe("unmatched");
  });

  it("matches a single exact-code product", () => {
    const result = classifyProducts([product()], "ERP-1001", 5);
    expect(result.kind).toBe("matched");
    if (result.kind !== "matched") return;
    expect(result.item).toMatchObject({ materialId: 1, erpCode: "ERP-1001", price: 50, quantity: 5 });
  });

  it("reports unmatched when the one exact match has no usable price", () => {
    const result = classifyProducts([product({ price: null, unitPrice: null })], "ERP-1001", 5);
    expect(result).toEqual({ kind: "unmatched", reason: "missing_rate_contract_data" });
  });

  it("returns a choice when the same code matches more than one product", () => {
    const result = classifyProducts(
      [product({ id: 1, buyerRateContractId: 100 }), product({ id: 2, buyerRateContractId: 200, productName: "Safety Gloves, nitrile" })],
      "ERP-1001",
      5,
    );
    expect(result.kind).toBe("choice");
    if (result.kind !== "choice") return;
    expect(result.options).toHaveLength(2);
    expect(result.options.map((o) => o.materialId)).toEqual([1, 2]);
  });

  it("drops priceless candidates before deciding matched vs. choice", () => {
    const result = classifyProducts(
      [product({ id: 1, price: null, unitPrice: null }), product({ id: 2, buyerRateContractId: 200 })],
      "ERP-1001",
      5,
    );
    expect(result.kind).toBe("matched");
    if (result.kind !== "matched") return;
    expect(result.item.materialId).toBe(2);
  });
});
