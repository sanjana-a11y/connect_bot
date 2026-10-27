import { getActiveTransactions, getTransactionByDocNumber, getPoTrack, isAuthError } from "./api";
import { newMessageId, textMessage, type ChatMessage } from "./messages";
import { createCartActions } from "./cartActions";
import { createThinking } from "./thinking";
import { createBulkFlows } from "./bulkFlows";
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
  const { resolveBulk, resolveBulkFromFile } = createBulkFlows({ ...ctx, confirmAndAddToCart });

  /** Pushed as its own message so a PO's status doesn't get buried inside the list — mirrors how "Reorder" opens its own editable table. */
  async function trackDoc(docNumber: string): Promise<void> {
    pushMessage(textMessage("user", `Track PO ${docNumber}`));
    setMode("loading");
    const thinking = startThinking([`Checking PO ${docNumber}…`, "Reading the dispatch schedule…"], 2);

    try {
      const track = await getPoTrack(docNumber);
      thinking.stop();
      pushMessage({
        id: newMessageId(),
        from: "bot",
        kind: "track",
        docNumber: track.docNumber,
        overallStatus: track.overallStatus,
        timeline: track.timeline,
        docNo: track.docNo,
      });
    } catch (error) {
      thinking.stop();
      if (isAuthError(error)) return onAuthError();
      streamBotText(`Couldn't find tracking for PO ${docNumber} right now.`);
    } finally {
      setMode("menu");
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
          onTrack: trackDoc,
          onReorder: (docNumber) => void resolveDoc(docNumber),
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
      const { items, unavailable, role } = detail;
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
        unmatched: unavailable,
        choices: [],
        duplicates: [],
        role,
        confirmLabel: "Add to cart",
        confirmed: false,
        onConfirm: (finalItems) => confirmAndAddToCart(finalItems, role, messageId),
      });
    } catch (error) {
      thinking.stop();
      if (isAuthError(error)) return onAuthError();
      streamBotText(`PO ${docNumber} isn't on your account. Check the number and try again.`);
      setMode("awaiting-doc-number");
      return;
    }
    setMode("menu");
  }

  return {
    startTransactions,
    resolveDoc,
    trackDoc,
    resolveBulk,
    resolveBulkFromFile,
    confirmAndAddToCart,
  };
}
