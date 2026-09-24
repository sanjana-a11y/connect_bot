import { Hono } from "hono";
import ExcelJS from "exceljs";
import { BULK_TEMPLATE_HEADERS } from "../lib/bulkFileParse.js";

export const bulkTemplateRoute = new Hono();

// Deliberately unauthenticated: this is a fixed two-column spreadsheet with
// example rows and no company, pricing or user data in it. That lets the
// widget offer it as a plain <a> download, which cannot attach a bearer token.
bulkTemplateRoute.get("/", async (c) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Bulk order");

  sheet.columns = [
    { header: BULK_TEMPLATE_HEADERS.erpCode, key: "erpCode", width: 28 },
    { header: BULK_TEMPLATE_HEADERS.quantity, key: "quantity", width: 14 },
  ];

  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F1F1" } };

  sheet.addRow({ erpCode: "ERP-1001", quantity: 5 });
  sheet.addRow({ erpCode: "ERP-1002", quantity: 12 });

  const buffer = await workbook.xlsx.writeBuffer();

  // Forces a download rather than a navigation: the <a download> attribute is
  // ignored cross-origin, so the header has to do the work.
  c.header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  c.header("Content-Disposition", 'attachment; filename="procmart-bulk-order-template.xlsx"');
  return c.body(buffer as ArrayBuffer);
});
