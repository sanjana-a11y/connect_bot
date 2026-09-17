import type { CartLineItem } from "../lib/cart";

interface ItemPreviewProps {
  items: CartLineItem[];
  unmatched: { erpCode: string; reason: string }[];
  onConfirm: () => void;
  confirmed: boolean;
}

// Read-only confirmation view (no quantity editing) — product decision, see
// the plan notes: both clone (Feature B) and bulk-add (Feature C) use exactly
// the quantities already determined upstream (the original doc, or what the
// user pasted), not an editable table.
export function ItemPreview({ items, unmatched, onConfirm, confirmed }: ItemPreviewProps) {
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div class="connect-chatbot-item-preview">
      {items.length > 0 && (
        <ul class="connect-chatbot-item-list">
          {items.map((item) => (
            <li key={item.materialId} class="connect-chatbot-item-row">
              <span class="connect-chatbot-item-name">{item.productName || item.erpCode}</span>
              <span class="connect-chatbot-item-qty">×{item.quantity}</span>
              <span class="connect-chatbot-item-price">₹{(item.price * item.quantity).toFixed(2)}</span>
            </li>
          ))}
        </ul>
      )}

      {unmatched.length > 0 && (
        <ul class="connect-chatbot-unmatched-list">
          {unmatched.map((entry) => (
            <li key={entry.erpCode} class="connect-chatbot-unmatched-row">
              {entry.erpCode} — {entry.reason.replace(/_/g, " ")}
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <div class="connect-chatbot-item-total">Total: ₹{total.toFixed(2)}</div>
      )}

      {items.length > 0 && !confirmed && (
        <button type="button" class="connect-chatbot-confirm-button" onClick={onConfirm}>
          Add {items.length} item{items.length === 1 ? "" : "s"} to cart
        </button>
      )}
      {confirmed && <div class="connect-chatbot-confirmed">Added to cart.</div>}
    </div>
  );
}
