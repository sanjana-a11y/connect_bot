import type { Transaction } from "../lib/api";

interface TransactionRowProps {
  transaction: Transaction;
  statusColor: string;
  animationDelay: string;
  onTrack: (docNumber: string) => void;
  onReorder: (docNumber: string) => void;
}

export function TransactionRow({ transaction, statusColor, animationDelay, onTrack, onReorder }: TransactionRowProps) {
  return (
    <div class="pm-txn-row" style={{ animationDelay }}>
      <div class="pm-txn-header">
        <span class="pm-txn-line">
          <span class="pm-txn-doc">{transaction.docNumber}</span>
          <span class="pm-txn-total">₹{transaction.totalValue.toFixed(2)}</span>
        </span>
        <span class="pm-txn-line">
          <span class="pm-txn-meta">
            {transaction.date} · {transaction.itemCount} item{transaction.itemCount === 1 ? "" : "s"}
          </span>
          <span class="pm-txn-status">
            <span class="pm-status-dot" style={{ background: statusColor }} />
            <span style={{ color: statusColor }}>{transaction.status}</span>
          </span>
        </span>
      </div>
      <div class="pm-txn-actions">
        <button type="button" class="pm-btn-ghost pm-btn-small" onClick={() => onTrack(transaction.docNumber)}>
          Track
        </button>
        <button type="button" class="pm-btn-ghost pm-btn-small" onClick={() => onReorder(transaction.docNumber)}>
          Reorder
        </button>
      </div>
    </div>
  );
}
