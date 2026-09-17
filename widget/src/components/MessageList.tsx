import type { ChatMessage } from "../lib/messages";
import { TransactionList } from "./TransactionList";
import { ItemPreview } from "./ItemPreview";

export function MessageList({ messages }: { messages: ChatMessage[] }) {
  return (
    <div class="connect-chatbot-message-list">
      {messages.map((message) => (
        <div key={message.id} class={`connect-chatbot-message connect-chatbot-message--${message.from}`}>
          {message.kind === "text" && <span>{message.text}</span>}
          {message.kind === "transactions" && <TransactionList transactions={message.transactions} />}
          {message.kind === "items" && (
            <ItemPreview
              items={message.items}
              unmatched={message.unmatched}
              onConfirm={message.onConfirm}
              confirmed={message.confirmed}
            />
          )}
          {message.kind === "view-cart" && (
            <button type="button" class="connect-chatbot-confirm-button" onClick={message.onViewCart}>
              View cart
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
