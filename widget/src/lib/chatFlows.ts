import { getActiveTransactions, getTransactionByDocNumber, resolveErpCodes, isAuthError } from "./api";
import { newMessageId, textMessage, type ChatMessage } from "./messages";
import { createCartActions } from "./cartActions";
import { createThinking } from "./thinking";
import { parseBulkInput } from "./bulk";
import type { Mode } from "./useChat";

interface FlowContext {
  pushMessage: (message: ChatMessage) => string;
  updateMessage: <M extends ChatMessage>(id: string, updater: (m: M) => M) => void;
  removeMessage: (id: string) => void;
  streamBotText: (text: string, onDone?: () => void) => string;
  trackTimer: (timer: number) => number;
  setMode: (mode: Mode) => void;
  notifyCartAdded: () => void;
  getCompanyName: () => string;
  onAuthError: () => void;
}

/** Backend-hitting chat flows: active transactions, doc clone, and ERP bulk resolve. */
export function createChatFlows(ctx: FlowContext) {
  const { pushMessage, updateMessage, streamBotText, setMode, onAuthError } = ctx;
  const startThinking = createThinking(ctx);

  const { confirmAndAddToCart } = createCartActions(ctx);

  /** Line items for one doc, for the expandable rows in the transaction list. */
  async function loadTransactionDetail(docNumber: string) {
    try {
      return await getTransactionByDocNumber(docNumber);
    } catch (error) {
      if (isAuthError(error)) onAuthError();
      throw error;
    }
  }

  async function startTransactions(page = 1, appendToId?: string): Promise<void> {
    setMode("loading");
    const thinking = appendToId
      ? null
      : startThinking(["Signing in with your session…", "Reading open documents…", "Sorting newest first…"], 3);
    if (appendToId) updateMessage(appendToId, (m) => (m.kind === "transactions" ? { ...m, loadingMore: true } : m));

    try {
      const { transactions, hasMore } = await getActiveTransactions(page);
      thinking?.stop();

      if (appendToId) {
        updateMessage(appendToId, (m) =>
          m.kind === "transactions"
            ? {
                ...m,
                transactions: [...m.transactions, ...transactions],
                animateFrom: m.transactions.length,
                page,
                hasMore,
                loadingMore: false,
              }
            : m,
        );
      } else {
        const id = newMessageId();
        pushMessage({
          id,
          from: "bot",
          kind: "transactions",
          transactions,
          animateFrom: 0,
          page,
          hasMore,
          loadingMore: false,
          onShowMore: () => startTransactions(page + 1, id),
          onLoadDetail: loadTransactionDetail,
        });
      }
    } catch (error) {
      thinking?.stop();
      if (isAuthError(error)) return onAuthError();
      streamBotText("Couldn't load your active transactions right now.");
    } finally {
      setMode("menu");
    }
  }

  async function resolveDoc(raw: string): Promise<void> {
    const docNumber = raw.trim().toUpperCase();
    if (!docNumber) return;
    pushMessage(textMessage("user", docNumber));
    setMode("loading");
    const company = ctx.getCompanyName();
    const thinking = startThinking(
      [
        `Checking ${docNumber}…`,
        company ? `Verifying it belongs to ${company}…` : "Verifying it belongs to your company…",
        "Pulling line items…",
      ],
      2,
    );

    try {
      const detail = await getTransactionByDocNumber(docNumber);
      const { items, role } = detail;
      thinking.stop();
      const messageId = newMessageId();
      pushMessage({
        id: messageId,
        from: "bot",
        kind: "items",
        // The document the backend actually resolved, not what was typed —
        // showing the typed value would hide a mismatched lookup.
        title: detail.docNumber || docNumber,
        subtitle: `${items.length} line${items.length === 1 ? "" : "s"}`,
        items,
        unmatched: [],
        role,
        confirmLabel: "Add to cart",
        confirmed: false,
        onConfirm: (finalItems) => confirmAndAddToCart(finalItems, role, messageId),
      });
    } catch (error) {
      thinking.stop();
      if (isAuthError(error)) return onAuthError();
      streamBotText(`${docNumber} is not on your account. Check the number and send it again.`);
      setMode("awaiting-doc-number");
      return;
    }
    setMode("menu");
  }

  async function resolveBulk(raw: string): Promise<void> {
    const parsed = parseBulkInput(raw);
    if (parsed.length === 0) {
      streamBotText('I could not read any codes. Try "ERP-10234, 4".');
      return;
    }

    pushMessage(textMessage("user", parsed.length > 4 ? `${parsed.length} codes pasted` : raw));
    setMode("loading");
    const thinking = startThinking(
      [`Parsing ${parsed.length} lines…`, "Matching against your rate contract…", "Checking availability…"],
      2,
    );

    try {
      const { matched, unmatched, role } = await resolveErpCodes(parsed);
      thinking.stop();
      const messageId = newMessageId();
      pushMessage({
        id: messageId,
        from: "bot",
        kind: "items",
        title: "Resolved codes",
        subtitle: `${matched.length} of ${matched.length + unmatched.length} matched`,
        items: matched,
        unmatched,
        role,
        confirmLabel: "Add matched",
        confirmed: false,
        onConfirm: (finalItems) => confirmAndAddToCart(finalItems, role, messageId),
      });
    } catch (error) {
      thinking.stop();
      if (isAuthError(error)) return onAuthError();
      streamBotText("Couldn't resolve those ERP codes right now.");
    } finally {
      setMode("menu");
    }
  }

  return { startTransactions, resolveDoc, resolveBulk, confirmAndAddToCart, loadTransactionDetail };
}
