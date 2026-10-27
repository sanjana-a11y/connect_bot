// PRD §6.3 (bulk input format: paste vs. file upload, and which file format)
// is still open — this implements paste-only for now, one "ERPCODE,QTY" pair
// per line, since that's the one format PRD's flow works under either way.
// Revisit if product confirms file upload should reuse the existing RC
// bulk-order-via-Excel format.
export function parseBulkInput(raw: string): { erpCode: string; quantity: number }[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const [erpCode, quantityRaw] = line.split(",").map((part) => part.trim());
      return { erpCode, quantity: Number(quantityRaw) };
    })
    .filter((item) => item.erpCode && Number.isFinite(item.quantity) && item.quantity > 0);
}

/** Counts ERP-code-shaped tokens in free text, used to surface the paste-detection hint. */
export function countErpCodes(text: string): number {
  const matches = text.match(/[A-Za-z]{2,}-?\d{3,}/g);
  return matches ? matches.length : 0;
}

export const SUPPORTED_BULK_FILE_EXTENSIONS = [".csv", ".xlsx"];

export function isSupportedBulkFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return SUPPORTED_BULK_FILE_EXTENSIONS.some((ext) => name.endsWith(ext));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Friendly copy for a reason code from either the paste-resolve or file-upload path. */
const REASON_LABELS: Record<string, string> = {
  search_failed: "lookup failed",
  no_active_rate_contract: "no active rate contract",
  missing_rate_contract_data: "missing price data",
  rate_contract_inactive: "rate contract no longer active",
  rate_contract_changed: "rate contract was replaced — add by ERP code",
  missing_erp_code: "missing ERP code",
  invalid_quantity: "invalid quantity",
};

export function unmatchedReasonLabel(reason: string): string {
  return REASON_LABELS[reason] ?? reason.replace(/_/g, " ");
}

const FORMAT_ERROR_MESSAGES: Record<string, string> = {
  unsupported_file_type: "That file type isn't supported — upload a .csv or .xlsx file.",
  empty_file: "That file looks empty — nothing to read.",
  too_many_rows: "That file has too many rows — split it into smaller batches (max 500 lines).",
};

/** Message for a 422 format error from /resolve/bulk-file, including the unrecognized-headers case. */
export function bulkFileFormatErrorMessage(reason: string, detectedHeaders?: string[]): string {
  if (reason === "unrecognized_headers") {
    const found = detectedHeaders?.length ? ` Found: ${detectedHeaders.join(", ")}.` : "";
    return `Couldn't find ERP code / quantity columns.${found} Expected headers like "ERP Code" and "Quantity".`;
  }
  return FORMAT_ERROR_MESSAGES[reason] ?? "Couldn't read that file — check its format and try again.";
}
