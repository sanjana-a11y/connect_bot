import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { parseBulkFile, BULK_TEMPLATE_HEADERS } from "./bulkFileParse.js";

function toArrayBuffer(text: string): ArrayBuffer {
  const buffer = Buffer.from(text, "utf-8");
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

async function makeXlsx(rows: (string | number)[][]): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Sheet1");
  rows.forEach((row) => sheet.addRow(row));
  const buffer = await workbook.xlsx.writeBuffer();
  return buffer as unknown as ArrayBuffer;
}

describe("parseBulkFile", () => {
  it("parses a well-formed CSV with standard headers", async () => {
    const csv = "ERP Code,Quantity\nERP-1001,5\nERP-1002,3\n";
    const result = await parseBulkFile(toArrayBuffer(csv), "codes.csv");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.items).toEqual([
      { erpCode: "ERP-1001", quantity: 5 },
      { erpCode: "ERP-1002", quantity: 3 },
    ]);
    expect(result.rowErrors).toEqual([]);
  });

  it("normalizes header aliases regardless of casing/spacing", async () => {
    const csv = "item_code,Order Qty\nERP-1001,5\n";
    const result = await parseBulkFile(toArrayBuffer(csv), "codes.csv");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.items).toEqual([{ erpCode: "ERP-1001", quantity: 5 }]);
  });

  it("flags unrecognized headers instead of guessing column order", async () => {
    const csv = "Foo,Bar\nERP-1001,5\n";
    const result = await parseBulkFile(toArrayBuffer(csv), "codes.csv");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("unrecognized_headers");
    expect(result.detectedHeaders).toEqual(["Foo", "Bar"]);
  });

  it("tracks structural row errors without dropping the whole file", async () => {
    const csv = "ERP Code,Quantity\nERP-1001,5\n,4\nERP-1003,-2\nERP-1004,abc\n";
    const result = await parseBulkFile(toArrayBuffer(csv), "codes.csv");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.items).toEqual([{ erpCode: "ERP-1001", quantity: 5 }]);
    expect(result.rowErrors).toEqual([
      { row: 3, erpCode: "Row 3", reason: "missing_erp_code" },
      { row: 4, erpCode: "ERP-1003", reason: "invalid_quantity" },
      { row: 5, erpCode: "ERP-1004", reason: "invalid_quantity" },
    ]);
  });

  it("handles quoted CSV fields containing commas", async () => {
    const csv = 'ERP Code,Quantity\n"ERP,1001",5\n';
    const result = await parseBulkFile(toArrayBuffer(csv), "codes.csv");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.items).toEqual([{ erpCode: "ERP,1001", quantity: 5 }]);
  });

  it("rejects unsupported file extensions", async () => {
    const result = await parseBulkFile(toArrayBuffer("whatever"), "codes.txt");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("unsupported_file_type");
  });

  it("rejects an empty file", async () => {
    const result = await parseBulkFile(toArrayBuffer(""), "codes.csv");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("empty_file");
  });

  it("accepts its own sample-sheet headers", async () => {
    const buffer = await makeXlsx([
      [BULK_TEMPLATE_HEADERS.erpCode, BULK_TEMPLATE_HEADERS.quantity],
      ["ERP-1001", 5],
    ]);
    const result = await parseBulkFile(buffer, "template.xlsx");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.items).toEqual([{ erpCode: "ERP-1001", quantity: 5 }]);
  });

  it("parses a well-formed XLSX workbook", async () => {
    const buffer = await makeXlsx([
      ["ERP Code", "Quantity"],
      ["ERP-2001", 10],
      ["ERP-2002", 2],
    ]);
    const result = await parseBulkFile(buffer, "codes.xlsx");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.items).toEqual([
      { erpCode: "ERP-2001", quantity: 10 },
      { erpCode: "ERP-2002", quantity: 2 },
    ]);
  });
});
