import { useState } from "preact/hooks";
import type { Transaction, TransactionDetail } from "../lib/api";
import { orderFlowUrl } from "../lib/siteLinks";
import { TransactionLines } from "./TransactionLines";

type DetailState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; detail: TransactionDetail };

interface TransactionRowProps {
  transaction: Transaction;
  statusColor: string;
  animationDelay: string;
  onLoadDetail: (docNumber: string) => Promise<TransactionDetail>;
}

export function TransactionRow({ transaction, statusColor, animationDelay, onLoadDetail }: TransactionRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState<DetailState>({ status: "idle" });

  async function toggle() {
    if (expanded) return setExpanded(false);
    setExpanded(true);
    // Detail is fetched once and kept, so re-opening a row is instant.
    if (detail.status === "ready" || detail.status === "loading") return;

    setDetail({ status: "loading" });
    try {
      setDetail({ status: "ready", detail: await onLoadDetail(transaction.docNumber) });
    } catch {
      setDetail({ status: "error" });
    }
  }

  return (
    <div class="pm-txn-row" style={{ animationDelay }}>
      <button type="button" class="pm-txn-trigger" aria-expanded={expanded} onClick={toggle}>
        <span class="pm-txn-line">
          <span class="pm-txn-doc">
            <span class={`pm-txn-caret${expanded ? " pm-txn-caret--open" : ""}`} aria-hidden="true">
              ›
            </span>
            {transaction.docNumber}
          </span>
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
      </button>

      {expanded && (
        <div class="pm-txn-detail">
          {detail.status === "loading" && (
            <div class="pm-thinking">
              <span class="pm-thinking-ring" />
              <span class="pm-thinking-label">Loading lines…</span>
            </div>
          )}

          {detail.status === "error" && <div class="pm-empty">Couldn't load this document's lines.</div>}

          {detail.status === "ready" && (
            <>
              <TransactionLines items={detail.detail.items} lines={detail.detail.lines} />
              <a
                class="pm-txn-detail-link"
                href={orderFlowUrl(detail.detail.buyerPOId, detail.detail.reqId)}
                target="_blank"
                rel="noopener noreferrer"
              >
                View full details ↗
              </a>
            </>
          )}
        </div>
      )}
    </div>
  );
}
