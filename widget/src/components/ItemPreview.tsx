import { useState } from "preact/hooks";
import type { CartLineItem } from "../lib/cart";
import type { DuplicateMerge, ChoiceGroup } from "../lib/api";
import { unmatchedReasonLabel } from "../lib/bulk";
import { ItemThumb } from "./ItemThumb";
import { ChoiceGroups } from "./ChoiceGroups";

interface ItemPreviewProps {
  title: string;
  subtitle: string;
  items: CartLineItem[];
  unmatched: { erpCode: string; reason: string }[];
  choices: ChoiceGroup[];
  duplicates: DuplicateMerge[];
  confirmLabel: string;
  confirmed: boolean;
  onConfirm: (finalItems: CartLineItem[]) => void;
}

// PRD §3.1: "editable table — one row per item, quantity field editable, all
// other fields read-only". Shared by clone (Feature B) and bulk-add confirm
// (Feature C). Quantity edits live here, local to this message, until confirm.
export function ItemPreview({
  title,
  subtitle,
  items,
  unmatched,
  choices,
  duplicates,
  confirmLabel,
  confirmed,
  onConfirm,
}: ItemPreviewProps) {
  const [rows, setRows] = useState(items);
  // Once a row has been touched the table stops re-running its entry stagger,
  // so editing a quantity doesn't replay the whole list animation.
  const [settled, setSettled] = useState(false);
  const [picks, setPicks] = useState<Record<string, number | null>>({});

  const pickedItems = choices
    .map((choice) => (picks[choice.erpCode] != null ? choice.options[picks[choice.erpCode] as number] : null))
    .filter((item): item is CartLineItem => item !== null);

  function setQty(index: number, qty: number) {
    if (confirmed) return;
    setSettled(true);
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, quantity: Math.max(1, qty) } : r)));
  }

  function removeRow(index: number) {
    if (confirmed) return;
    setSettled(true);
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  const allRows = [...rows, ...pickedItems];
  const total = allRows.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div class="pm-card">
      <div class="pm-card-head">
        <span class="pm-card-title">{title}</span>
        <span class="pm-card-subtitle">{subtitle}</span>
      </div>

      <div class="pm-scroll pm-card-scroll">
        {rows.map((item, i) => (
          <div
            // Composite key: the same material can legitimately appear on
            // several lines of one document, and a bare materialId would make
            // those duplicates collapse into a single rendered row.
            key={`${item.materialId}-${item.buyerRateContractId}-${i}`}
            class="pm-item-row"
            style={{ animationDelay: settled ? "0ms" : `${i * 70}ms` }}
          >
            <ItemThumb image={item.image} erpCode={item.erpCode} />
            <div class="pm-item-info">
              <span class="pm-item-name">{item.productName || item.erpCode}</span>
              <span class="pm-item-meta">
                {item.erpCode} · ₹{item.price.toFixed(2)}
              </span>
            </div>
            <div class="pm-item-controls">
              <span class="pm-item-line-row">
                <span class="pm-item-line-total">₹{(item.price * item.quantity).toFixed(2)}</span>
                {!confirmed && (
                  <button type="button" class="pm-icon-btn" aria-label="Remove" onClick={() => removeRow(i)}>
                    ✕
                  </button>
                )}
              </span>
              <span class="pm-qty-stepper">
                <button
                  type="button"
                  class="pm-qty-btn"
                  aria-label="Decrease"
                  disabled={confirmed}
                  onClick={() => setQty(i, item.quantity - 1)}
                >
                  –
                </button>
                <input
                  type="text"
                  class="pm-qty-input"
                  aria-label="Quantity"
                  value={item.quantity}
                  disabled={confirmed}
                  onInput={(e) => setQty(i, parseInt((e.target as HTMLInputElement).value.replace(/\D/g, ""), 10) || 1)}
                />
                <button
                  type="button"
                  class="pm-qty-btn"
                  aria-label="Increase"
                  disabled={confirmed}
                  onClick={() => setQty(i, item.quantity + 1)}
                >
                  +
                </button>
              </span>
            </div>
          </div>
        ))}
      </div>

      <ChoiceGroups
        choices={choices}
        picks={picks}
        onPick={(erpCode, optionIndex) => {
          if (confirmed) return;
          setPicks((prev) => ({ ...prev, [erpCode]: optionIndex }));
        }}
      />

      {duplicates.length > 0 && (
        <div class="pm-merged">
          <span class="pm-merged-label">
            Combined {duplicates.length} repeated {duplicates.length === 1 ? "code" : "codes"}:
          </span>
          {duplicates.map((entry) => (
            <span key={entry.erpCode} class="pm-merged-chip">
              {entry.erpCode} · {entry.occurrences}× → qty {entry.quantity}
            </span>
          ))}
          <span class="pm-merged-hint">Quantities are still editable above.</span>
        </div>
      )}

      {unmatched.length > 0 && (
        <div class="pm-unmatched">
          <span class="pm-unmatched-label">Not added:</span>
          {unmatched.map((entry, index) => (
            <span key={`${entry.erpCode}-${index}`} class="pm-unmatched-chip" title={unmatchedReasonLabel(entry.reason)}>
              {entry.erpCode} — {unmatchedReasonLabel(entry.reason)}
            </span>
          ))}
        </div>
      )}

      {allRows.length > 0 && (
        <div class="pm-card-footer">
          <div class="pm-card-footer-totals">
            <span class="pm-card-total">₹{total.toFixed(2)}</span>
            <span class="pm-card-total-label">{allRows.reduce((n, r) => n + r.quantity, 0)} units · editable</span>
          </div>
          <button
            type="button"
            class="pm-btn-solid"
            disabled={confirmed}
            onClick={() => onConfirm(allRows)}
          >
            {confirmed ? "Added" : confirmLabel}
          </button>
        </div>
      )}
    </div>
  );
}
