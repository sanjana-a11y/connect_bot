import type { Transaction } from "../lib/api";
import { statusColor } from "../lib/statusTone";
import { TransactionRow } from "./TransactionRow";

interface TransactionListProps {
  transactions: Transaction[];
  animateFrom: number;
  hasMore: boolean;
  loadingMore: boolean;
  onShowMore: () => void;
  onTrack: (docNumber: string) => void;
  onReorder: (docNumber: string) => void;
}

export function TransactionList({
  transactions,
  animateFrom,
  hasMore,
  loadingMore,
  onShowMore,
  onTrack,
  onReorder,
}: TransactionListProps) {
  // Draft POs are filtered out server-side, so a fetched page can legitimately
  // come back empty while more pages remain (e.g. a page of all drafts) — the
  // empty state must not swallow the "show more" button in that case.
  if (transactions.length === 0 && !hasMore) {
    return <div class="pm-empty">No open POs right now.</div>;
  }

  return (
    <div class="pm-card">
      <div class="pm-card-head">
        <span class="pm-card-title pm-card-title--small">Track POs</span>
        <span class="pm-card-subtitle">{transactions.length} open</span>
      </div>

      {transactions.length > 0 && (
        <div class="pm-scroll pm-card-scroll">
          {transactions.map((tx, i) => (
            <TransactionRow
              key={`${tx.docNumber}-${i}`}
              transaction={tx}
              statusColor={statusColor(tx.status)}
              animationDelay={`${i >= animateFrom ? (i - animateFrom) * 70 : 0}ms`}
              onTrack={onTrack}
              onReorder={onReorder}
            />
          ))}
        </div>
      )}

      {hasMore && (
        <button type="button" class="pm-show-more" disabled={loadingMore} onClick={onShowMore}>
          {loadingMore ? "Loading…" : "Show 5 more"}
        </button>
      )}
    </div>
  );
}
