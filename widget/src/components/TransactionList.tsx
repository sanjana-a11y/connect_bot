import type { Transaction } from "../lib/api";

export function TransactionList({ transactions }: { transactions: Transaction[] }) {
  if (transactions.length === 0) {
    return <div class="connect-chatbot-empty">No active transactions found.</div>;
  }

  return (
    <ul class="connect-chatbot-transaction-list">
      {transactions.map((tx) => (
        <li key={tx.docNumber} class="connect-chatbot-transaction-row">
          <span class="connect-chatbot-transaction-doc">{tx.docNumber}</span>
          <span class="connect-chatbot-transaction-status">{tx.status}</span>
          <span class="connect-chatbot-transaction-meta">
            {tx.date} · {tx.itemCount} item{tx.itemCount === 1 ? "" : "s"} · ₹{tx.totalValue.toFixed(2)}
          </span>
        </li>
      ))}
    </ul>
  );
}
