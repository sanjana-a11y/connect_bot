import type { Transaction, TransactionDetail } from "../lib/api";
import { statusColor } from "../lib/statusTone";
import { TransactionRow } from "./TransactionRow";

interface TransactionListProps {
  transactions: Transaction[];
  animateFrom: number;
  hasMore: boolean;
  loadingMore: boolean;
  onShowMore: () => void;
  onLoadDetail: (docNumber: string) => Promise<TransactionDetail>;
}

export function TransactionList({
  transactions,
  animateFrom,
  hasMore,
  loadingMore,
  onShowMore,
  onLoadDetail,
}: TransactionListProps) {
  if (transactions.length === 0) {
    return <div class="pm-empty">No active transactions found.</div>;
  }

  return (
    <div class="pm-card">
      <div class="pm-card-head">
        <span class="pm-card-title pm-card-title--small">Open transactions</span>
        <span class="pm-card-subtitle">{transactions.length} open</span>
      </div>

      <div class="pm-scroll pm-card-scroll">
        {transactions.map((tx, i) => (
          <TransactionRow
            key={`${tx.docNumber}-${i}`}
            transaction={tx}
            statusColor={statusColor(tx.status)}
            animationDelay={`${i >= animateFrom ? (i - animateFrom) * 70 : 0}ms`}
            onLoadDetail={onLoadDetail}
          />
        ))}
      </div>

      {hasMore && (
        <button type="button" class="pm-show-more" disabled={loadingMore} onClick={onShowMore}>
          {loadingMore ? "Loading…" : "Show 5 more"}
        </button>
      )}
    </div>
  );
}
