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
