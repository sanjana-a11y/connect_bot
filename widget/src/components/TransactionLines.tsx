import type { CartLineItem } from "../lib/cart";
import type { LineStatus } from "../lib/api";
import { statusColor } from "../lib/statusTone";
import { ItemThumb } from "./ItemThumb";

function lineTotal(item: CartLineItem, line: LineStatus | undefined): number {
  // Prefer the document's own tax-inclusive amount; fall back to computing it.
  if (line && typeof line.amountWithTax === "number") return line.amountWithTax;
  return item.price * item.quantity * (1 + (item.gstRate || 0) / 100);
}

/** Read-only detail view of a document's lines — what was ordered, not re-ordering. */
export function TransactionLines({ items, lines }: { items: CartLineItem[]; lines: LineStatus[] }) {
  if (items.length === 0) {
    return <div class="pm-empty">This document has no line items.</div>;
  }

  return (
    <div class="pm-lines">
      {items.map((item, i) => {
        const line = lines[i];
        const dispatched = line?.dispatchedQuantity;

        return (
          <div key={`${item.materialId}-${item.buyerRateContractId}-${i}`} class="pm-line-row">
            <ItemThumb image={item.image} erpCode={item.erpCode} />

            <div class="pm-item-info">
              <span class="pm-item-name">{item.productName || item.erpCode}</span>
              <span class="pm-item-meta">
                {item.erpCode} · {item.quantity} {item.UOM || "units"}
                {item.leadTime > 0 && ` · ${item.leadTime} days`}
              </span>
              <span class="pm-item-meta">
                ₹{item.price.toFixed(2)}/unit
                {item.gstRate > 0 && ` · GST ${item.gstRate}%`}
              </span>
            </div>

            <div class="pm-line-state">
              <span class="pm-item-line-total">₹{lineTotal(item, line).toFixed(2)}</span>
              {line?.status && (
                <span class="pm-line-status" style={{ color: statusColor(line.status) }}>
                  <span class="pm-status-dot" style={{ background: statusColor(line.status) }} />
                  {line.status}
                </span>
              )}
              {typeof dispatched === "number" && (
                <span class="pm-item-meta">
                  {dispatched} of {item.quantity} dispatched
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
