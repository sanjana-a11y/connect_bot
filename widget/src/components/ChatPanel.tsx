import { useState } from "preact/hooks";
import { readAccessToken } from "../lib/auth";
import { addItemsToCart, navigateToCart } from "../lib/cart";
import { getActiveTransactions, getTransactionByDocNumber, resolveErpCodes, isAuthError, type Role } from "../lib/api";
import type { CartLineItem } from "../lib/cart";
import { newMessageId, textMessage, type ChatMessage } from "../lib/messages";
import { MessageList } from "./MessageList";
import { BulkInputForm, parseBulkInput } from "./BulkInputForm";
import { LoginPrompt } from "./LoginPrompt";

type Mode = "menu" | "awaiting-doc-number" | "bulk-input" | "loading";

export function ChatPanel() {
  const [loggedIn, setLoggedIn] = useState(() => readAccessToken() !== null);
  const [mode, setMode] = useState<Mode>("menu");
  const [docNumberInput, setDocNumberInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    textMessage("bot", "Hi! I can check your active transactions, clone a past order, or bulk-add items by ERP code."),
  ]);

  function pushMessage(message: ChatMessage): void {
    setMessages((prev) => [...prev, message]);
  }

  function handleAuthError(): void {
    setLoggedIn(false);
  }

  async function handleShowActive() {
    setMode("loading");
    try {
      const transactions = await getActiveTransactions();
      pushMessage({ id: newMessageId(), from: "bot", kind: "transactions", transactions });
    } catch (error) {
      if (isAuthError(error)) return handleAuthError();
      pushMessage(textMessage("bot", "Couldn't load your active transactions right now."));
    } finally {
      setMode("menu");
    }
  }

  function confirmAndAddToCart(items: CartLineItem[], role: Role, messageId: string) {
    addItemsToCart(items, role);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId && m.kind === "items" ? { ...m, confirmed: true } : m)),
    );
    pushMessage({ id: newMessageId(), from: "bot", kind: "view-cart", onViewCart: navigateToCart });
  }

  async function handleDocNumberSubmit() {
    const docNumber = docNumberInput.trim();
    if (!docNumber) return;

    pushMessage(textMessage("user", docNumber));
    setDocNumberInput("");
    setMode("loading");

    try {
      const { items, role } = await getTransactionByDocNumber(docNumber);
      const messageId = newMessageId();
      pushMessage({
        id: messageId,
        from: "bot",
        kind: "items",
        items,
        unmatched: [],
        confirmed: false,
        onConfirm: () => confirmAndAddToCart(items, role, messageId),
      });
    } catch (error) {
      if (isAuthError(error)) return handleAuthError();
      pushMessage(textMessage("bot", `Couldn't find transaction "${docNumber}".`));
    } finally {
      setMode("menu");
    }
  }

  async function handleBulkSubmit(raw: string) {
    const parsed = parseBulkInput(raw);
    if (parsed.length === 0) {
      pushMessage(textMessage("bot", "Paste lines like: ERP-001, 5"));
      return;
    }

    setMode("loading");
    try {
      const { matched, unmatched, role } = await resolveErpCodes(parsed);
      const messageId = newMessageId();
      pushMessage({
        id: messageId,
        from: "bot",
        kind: "items",
        items: matched,
        unmatched,
        confirmed: false,
        onConfirm: () => confirmAndAddToCart(matched, role, messageId),
      });
    } catch (error) {
      if (isAuthError(error)) return handleAuthError();
      pushMessage(textMessage("bot", "Couldn't resolve those ERP codes right now."));
    } finally {
      setMode("menu");
    }
  }

  if (!loggedIn) {
    return (
      <div class="connect-chatbot-panel">
        <div class="connect-chatbot-header">Order Assistant</div>
        <LoginPrompt />
      </div>
    );
  }

  return (
    <div class="connect-chatbot-panel">
      <div class="connect-chatbot-header">Order Assistant</div>

      <div class="connect-chatbot-quick-actions">
        <button type="button" onClick={handleShowActive} disabled={mode === "loading"}>
          Active transactions
        </button>
        <button type="button" onClick={() => setMode("awaiting-doc-number")} disabled={mode === "loading"}>
          Clone an order
        </button>
        <button type="button" onClick={() => setMode("bulk-input")} disabled={mode === "loading"}>
          Bulk add by ERP code
        </button>
      </div>

      <MessageList messages={messages} />

      {mode === "awaiting-doc-number" && (
        <div class="connect-chatbot-input-row">
          <input
            type="text"
            placeholder="Enter doc number"
            value={docNumberInput}
            onInput={(e) => setDocNumberInput((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === "Enter" && handleDocNumberSubmit()}
          />
          <button type="button" onClick={handleDocNumberSubmit}>
            Go
          </button>
        </div>
      )}

      {mode === "bulk-input" && <BulkInputForm onSubmit={handleBulkSubmit} />}
    </div>
  );
}
