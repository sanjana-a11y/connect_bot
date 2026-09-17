import { useState } from "preact/hooks";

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

export function BulkInputForm({ onSubmit }: { onSubmit: (raw: string) => void }) {
  const [value, setValue] = useState("");

  return (
    <div class="connect-chatbot-bulk-form">
      <textarea
        class="connect-chatbot-bulk-textarea"
        placeholder={"ERP-001, 5\nERP-002, 2"}
        value={value}
        onInput={(e) => setValue((e.target as HTMLTextAreaElement).value)}
      />
      <button
        type="button"
        class="connect-chatbot-confirm-button"
        disabled={value.trim().length === 0}
        onClick={() => onSubmit(value)}
      >
        Resolve items
      </button>
    </div>
  );
}
