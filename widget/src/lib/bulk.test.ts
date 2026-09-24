import { describe, expect, it } from "vitest";
import {
  bulkFileFormatErrorMessage,
  countErpCodes,
  isSupportedBulkFile,
  parseBulkInput,
  unmatchedReasonLabel,
} from "./bulk";

function makeFile(name: string): File {
  return new File(["irrelevant"], name);
}

describe("parseBulkInput", () => {
  it("parses ERPCODE,QTY pairs, skipping blank/invalid lines", () => {
    expect(parseBulkInput("ERP-1001, 5\n\nERP-1002,bad\nERP-1003,3")).toEqual([
      { erpCode: "ERP-1001", quantity: 5 },
      { erpCode: "ERP-1003", quantity: 3 },
    ]);
  });
});

describe("countErpCodes", () => {
  it("counts ERP-code-shaped tokens", () => {
    expect(countErpCodes("ERP-1001 and AB1234")).toBe(2);
  });
});

describe("isSupportedBulkFile", () => {
  it("accepts .csv and .xlsx, case-insensitively", () => {
    expect(isSupportedBulkFile(makeFile("codes.csv"))).toBe(true);
    expect(isSupportedBulkFile(makeFile("Codes.XLSX"))).toBe(true);
  });

  it("rejects other extensions", () => {
    expect(isSupportedBulkFile(makeFile("codes.txt"))).toBe(false);
    expect(isSupportedBulkFile(makeFile("codes.xls"))).toBe(false);
  });
});

describe("unmatchedReasonLabel", () => {
  it("maps known reason codes to friendly text", () => {
    expect(unmatchedReasonLabel("no_active_rate_contract")).toBe("no active rate contract");
  });

  it("falls back to a de-slugged version of unknown reasons", () => {
    expect(unmatchedReasonLabel("some_new_reason")).toBe("some new reason");
  });
});

describe("bulkFileFormatErrorMessage", () => {
  it("lists detected headers when they aren't recognized", () => {
    const message = bulkFileFormatErrorMessage("unrecognized_headers", ["Foo", "Bar"]);
    expect(message).toContain("Foo, Bar");
  });

  it("has a specific message for known structural errors", () => {
    expect(bulkFileFormatErrorMessage("empty_file")).toMatch(/empty/i);
  });
});
