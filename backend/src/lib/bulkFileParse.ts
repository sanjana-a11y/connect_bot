import ExcelJS from "exceljs";
import type { ResolveInputItem } from "./erpResolve.js";

// Bulk-add file upload, PRD §3.3/§6.3: paste-as-text was already built
// (bulk.ts on the widget side); this adds CSV/XLSX so the open question
// there ("paste vs. file upload, and which file format") is resolved to
// "both, reusing the same ERP-code/quantity resolution path."
const MAX_DATA_ROWS = 500;

// Header aliases are matched after stripping spaces/underscores/punctuation
// and lowercasing, so "ERP Code", "erp_code" and "Erp-Code" all resolve to
// the same key — the real portal export has never been confirmed against
// this widget, so this list is deliberately generous rather than assumed exact.
const ERP_CODE_HEADER_ALIASES = new Set([
  "erpcode",
  "companyerpcode",
  "code",
  "itemcode",
  "materialcode",
  "productcode",
  "sku",
]);
const QUANTITY_HEADER_ALIASES = new Set(["qty", "quantity", "orderqty", "reqqty", "requiredqty", "requestedqty"]);

/**
 * The spelling used in the downloadable sample sheet. Sourced from here so the
 * template and the parser can never drift apart — a template the parser then
 * rejects would be worse than offering no template at all.
 */
export const BULK_TEMPLATE_HEADERS = { erpCode: "ERP Code", quantity: "Quantity" };

export interface RowError {
  row: number;
  erpCode: string;
  reason: string;
}

export type BulkFileParseResult =
  | { ok: true; items: ResolveInputItem[]; rowErrors: RowError[] }
  | { ok: false; reason: "unsupported_file_type" | "empty_file" | "unrecognized_headers" | "too_many_rows"; detectedHeaders?: string[] };

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_.-]+/g, "");
}

/** Minimal RFC 4180 CSV parser: handles quoted fields, escaped quotes, and commas/newlines inside quotes. */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

async function readXlsxRows(buffer: ArrayBuffer): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const rows: string[][] = [];
  sheet.eachRow((row) => {
    const cells: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell) => {
      cells.push(cell.text?.trim() ?? "");
    });
    if (cells.some((cell) => cell.length > 0)) rows.push(cells);
  });
  return rows;
}

export async function parseBulkFile(buffer: ArrayBuffer, filename: string): Promise<BulkFileParseResult> {
  const extension = filename.split(".").pop()?.toLowerCase();
  let rows: string[][];

  if (extension === "csv") {
    rows = parseCsvRows(Buffer.from(buffer).toString("utf-8"));
  } else if (extension === "xlsx") {
    rows = await readXlsxRows(buffer);
  } else {
    return { ok: false, reason: "unsupported_file_type" };
  }

  if (rows.length === 0) return { ok: false, reason: "empty_file" };

  const [headerRow, ...dataRows] = rows;
  const normalizedHeaders = headerRow.map(normalizeHeader);
  const erpCodeCol = normalizedHeaders.findIndex((h) => ERP_CODE_HEADER_ALIASES.has(h));
  const quantityCol = normalizedHeaders.findIndex((h) => QUANTITY_HEADER_ALIASES.has(h));

  if (erpCodeCol === -1 || quantityCol === -1) {
    return { ok: false, reason: "unrecognized_headers", detectedHeaders: headerRow };
  }

  if (dataRows.length > MAX_DATA_ROWS) {
    return { ok: false, reason: "too_many_rows" };
  }

  const items: ResolveInputItem[] = [];
  const rowErrors: RowError[] = [];

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-based, plus the header row
    const erpCode = (row[erpCodeCol] ?? "").trim();
    const quantity = Number(row[quantityCol]);

    if (!erpCode) {
      rowErrors.push({ row: rowNumber, erpCode: `Row ${rowNumber}`, reason: "missing_erp_code" });
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      rowErrors.push({ row: rowNumber, erpCode, reason: "invalid_quantity" });
      return;
    }
    items.push({ erpCode, quantity });
  });

  return { ok: true, items, rowErrors };
}
