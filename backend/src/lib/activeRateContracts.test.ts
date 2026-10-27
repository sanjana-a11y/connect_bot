import { describe, expect, it } from "vitest";
import { partitionByActiveContract } from "./activeRateContracts.js";
import type { SearchProduct } from "./rateContractSearch.js";

const line = (erpCode: string, buyerRateContractId: number) => ({ erpCode, buyerRateContractId });
const found = (companyERPCode: string, buyerRateContractId: number) =>
  ({ companyERPCode, buyerRateContractId }) as SearchProduct;

describe("partitionByActiveContract", () => {
  it("keeps a line whose exact rate contract is still returned by search", () => {
    const results = new Map([["ERP-1", [found("ERP-1", 100)]]]);
    const { active, unavailable } = partitionByActiveContract([line("ERP-1", 100)], results);
    expect(active).toHaveLength(1);
    expect(unavailable).toEqual([]);
  });

  it("drops a line whose contract is gone entirely", () => {
    const results = new Map([["ERP-1", []]]);
    const { active, unavailable } = partitionByActiveContract([line("ERP-1", 100)], results);
    expect(active).toEqual([]);
    expect(unavailable).toEqual([{ erpCode: "ERP-1", reason: "rate_contract_inactive" }]);
  });

  it("flags a replaced contract instead of swapping in the new one", () => {
    const results = new Map([["ERP-1", [found("ERP-1", 200)]]]);
    const { active, unavailable } = partitionByActiveContract([line("ERP-1", 100)], results);
    expect(active).toEqual([]);
    expect(unavailable).toEqual([{ erpCode: "ERP-1", reason: "rate_contract_changed" }]);
  });

  it("ignores fuzzy search hits for a different ERP code", () => {
    const results = new Map([["ERP-1", [found("ERP-10", 100)]]]);
    const { active } = partitionByActiveContract([line("ERP-1", 100)], results);
    expect(active).toEqual([]);
  });

  it("fails closed when the lookup itself failed", () => {
    const results = new Map([["ERP-1", null]]);
    const { active, unavailable } = partitionByActiveContract([line("ERP-1", 100)], results);
    expect(active).toEqual([]);
    expect(unavailable).toEqual([{ erpCode: "ERP-1", reason: "search_failed" }]);
  });
});
