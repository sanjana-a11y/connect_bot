import { newMessageId, textMessage, type ChatMessage, type MenuOption } from "./messages";
import type { Mode } from "./useChat";

/** Beat between the greeting finishing and the "select an option" prompt. */
const PROMPT_REVEAL_MS = 350;
/** Beat between that prompt and the chips appearing. */
const MENU_REVEAL_MS = 400;

interface MenuContext {
  pushMessage: (message: ChatMessage) => string;
  updateMessage: <M extends ChatMessage>(id: string, updater: (m: M) => M) => void;
  streamBotText: (text: string, onDone?: () => void) => string;
  trackTimer: (timer: number) => number;
  setMode: (mode: Mode) => void;
  setMenuUsed: (used: boolean) => void;
  startTransactions: () => void;
}

/** Greeting/menu, mode-only flow starters, and free-text keyword routing (no network calls). */
export function createChatMenu(ctx: MenuContext) {
  const { pushMessage, updateMessage, streamBotText, trackTimer, setMode, setMenuUsed, startTransactions } = ctx;

  // Mode-only starters. Used when the user typed their intent, so their own
  // words are already in the transcript and nothing extra should be added.
  function startClone(): void {
    setMode("awaiting-doc-number");
    streamBotText("Send the document number and I will pull its lines.");
  }

  function startBulk(): void {
    setMode("bulk-input");
    streamBotText("Paste codes and quantities, one pair per line.");
  }

  // Chip taps read as the user saying it: the label enters the transcript as
  // their message first, then the flow runs — same as if they had typed it.
  function chip(label: string, start: () => void): MenuOption {
    return {
      label,
      onClick: () => {
        pushMessage(textMessage("user", label));
        start();
      },
    };
  }

  function menuOptions(): MenuOption[] {
    return [
      chip("Open transactions", startTransactions),
      chip("Clone a doc", startClone),
      chip("Bulk add", startBulk),
    ];
  }

  /**
   * Streams the greeting, then follows it with a short "pick one" prompt and
   * finally the chips — three separate beats rather than one wall of text and
   * a menu, so it reads like a conversation opening rather than a form.
   */
  function greet(fullName: string): void {
    const firstName = fullName.trim().split(/\s+/)[0] ?? "";
    const menuId = newMessageId();

    streamBotText(
      `👋 ${firstName ? `Hi ${firstName}.` : "Hi."} I'm ConneX. I can list open transactions, clone a past document, or bulk-add ERP codes. Items land in your cart — checkout stays on the site.`,
      () => {
        trackTimer(
          window.setTimeout(() => {
            pushMessage(textMessage("bot", "Ask me or select an option below."));
            trackTimer(
              window.setTimeout(() => {
                pushMessage({
                  id: menuId,
                  from: "bot",
                  kind: "menu",
                  used: false,
                  options: menuOptions().map((opt) => ({
                    label: opt.label,
                    onClick: () => {
                      updateMessage(menuId, (m) => (m.kind === "menu" ? { ...m, used: true } : m));
                      setMenuUsed(true);
                      opt.onClick();
                    },
                  })),
                });
              }, MENU_REVEAL_MS),
            );
          }, PROMPT_REVEAL_MS),
        );
      },
    );
  }

  function routeFreeText(text: string): void {
    const t = text.toLowerCase();
    if (/transact|status|open order|pending/.test(t)) return startTransactions();
    if (/clone|reorder|repeat|again|past/.test(t)) return startClone();
    if (/bulk|erp|csv|list/.test(t)) return startBulk();
    streamBotText("I can list transactions, clone a document, or bulk-add ERP codes.");
  }

  function cancelFlow(): void {
    setMode("menu");
    streamBotText("Stopped. Nothing was added.");
  }

  return { greet, menuOptions, routeFreeText, cancelFlow };
}
