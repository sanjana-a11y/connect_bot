import { beforeEach, describe, expect, it } from "vitest";
import {
  addItemsToCart,
  getCartSummary,
  mergeItems,
  readCart,
  writeCart,
  type CartLineItem,
  type CartState,
} from "./cart";

function makeItem(overrides: Partial<CartLineItem> = {}): CartLineItem {
  return {
    buyerRateContractId: 1,
    productName: "Test Product",
    price: 100,
    image: [],
    quantity: 1,
    erpCode: "ERP-1",
    UOM: "PCS",
    companyERPUOM: "PCS",
    brandName: "Acme",
    categoryName: "Test",
    gstRate: 18,
    companyERPCode: "ERP-1",
    HSNCode: 1234,
    companyHSNOverride: 1234,
    companyGSTOverride: 18,
    leadTime: 5,
    materialId: 1,
    productLabel: "rate_contract",
    ...overrides,
  };
}

function makeCart(items: CartLineItem[] = [], role = { companyId: 1, branchId: 1 }): CartState {
  return { version: 0, state: { items, totalAmount: 0, role } };
}

const fallbackRole = { companyId: 99, branchId: 99 };

describe("mergeItems", () => {
  it("appends a new item and recalculates totalAmount", () => {
    const existing = makeCart([]);
    const result = mergeItems(existing, [makeItem({ quantity: 2, price: 50 })], fallbackRole);

    expect(result.state.items).toHaveLength(1);
    expect(result.state.totalAmount).toBe(100);
  });

  it("sums quantity when materialId and buyerRateContractId both already exist in the cart", () => {
    const existing = makeCart([makeItem({ materialId: 5, buyerRateContractId: 900, quantity: 3, price: 10 })]);
    const result = mergeItems(
      existing,
      [makeItem({ materialId: 5, buyerRateContractId: 900, quantity: 2, price: 10 })],
      fallbackRole,
    );

    expect(result.state.items).toHaveLength(1);
    expect(result.state.items[0].quantity).toBe(5);
    expect(result.state.totalAmount).toBe(50);
  });

  it("keeps the same materialId under a different buyerRateContractId as a separate line", () => {
    const existing = makeCart([makeItem({ materialId: 5, buyerRateContractId: 900, quantity: 3, price: 10 })]);
    const result = mergeItems(
      existing,
      [makeItem({ materialId: 5, buyerRateContractId: 901, quantity: 2, price: 12 })],
      fallbackRole,
    );

    expect(result.state.items).toHaveLength(2);
    expect(result.state.totalAmount).toBe(3 * 10 + 2 * 12);
  });

  it("preserves role from the existing cart rather than the fallback", () => {
    const existing = makeCart([], { companyId: 42, branchId: 7 });
    const result = mergeItems(existing, [makeItem()], fallbackRole);

    expect(result.state.role).toEqual({ companyId: 42, branchId: 7 });
  });

  it("uses the fallback role when the existing cart's role is null", () => {
    const existing = { version: 0, state: { items: [], totalAmount: 0, role: null as never } };
    const result = mergeItems(existing, [makeItem()], fallbackRole);

    expect(result.state.role).toEqual(fallbackRole);
  });
});

describe("addItemsToCart", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("creates a fresh cart using the fallback role when nothing exists yet", () => {
    const result = addItemsToCart([makeItem({ price: 10, quantity: 1 })], { companyId: 9, branchId: 3 });

    expect(result).toEqual({ ok: true });
    expect(readCart()?.state.role).toEqual({ companyId: 9, branchId: 3 });
  });

  it("merges into and writes back the existing cart, ignoring the fallback role", () => {
    writeCart(makeCart([], { companyId: 1, branchId: 1 }));
    const result = addItemsToCart([makeItem({ quantity: 4, price: 25 })], { companyId: 9, branchId: 3 });

    expect(result).toEqual({ ok: true });
    expect(readCart()?.state.totalAmount).toBe(100);
    expect(readCart()?.state.role).toEqual({ companyId: 1, branchId: 1 });
  });
});

describe("getCartSummary", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns zero for an empty/missing cart", () => {
    expect(getCartSummary()).toEqual({ itemCount: 0, value: 0 });
  });

  it("counts distinct lines, not summed quantities", () => {
    writeCart(makeCart([makeItem({ quantity: 2, price: 50 }), makeItem({ materialId: 2, quantity: 1, price: 30 })]));
    expect(getCartSummary()).toEqual({ itemCount: 2, value: 130 });
  });
});
