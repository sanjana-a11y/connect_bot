import { newMessageId, textMessage, type ChatMessage, type MenuOption, type ActionOption } from "./messages";
import { firstNameOf } from "./name";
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
    streamBotText("What's the PO number? I'll pull it up so you can reorder it.");
  }

  function startBulk(): void {
    setMode("bulk-input");
    streamBotText("Paste ERP codes and quantities, one pair per line, or attach a file.");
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
      chip("Track POs", startTransactions),
      chip("Reorder a PO", startClone),
      chip("Add by ERP code", startBulk),
    ];
  }

  /** Same three actions as `menuOptions`, but described — for the opening menu only, before the user has learned what each one does. */
  function actionOptions(): ActionOption[] {
    return [
      { icon: "list", label: "Track POs", description: "Check delivery status of your purchase orders", onClick: menuOptions()[0].onClick },
      { icon: "repeat", label: "Reorder a PO", description: "Add items from a past PO to your cart", onClick: menuOptions()[1].onClick },
      { icon: "code", label: "Add by ERP code", description: "Paste or upload item codes with quantities", onClick: menuOptions()[2].onClick },
    ];
  }

  /**
   * Streams the greeting, then follows it with a short "pick one" prompt and
   * finally the action cards — three separate beats rather than one wall of
   * text and a menu, so it reads like a conversation opening rather than a
   * form. The cards carry their own descriptions, so the greeting itself
   * stays short instead of repeating what each one does.
   */
  function greet(fullName: string): void {
    const firstName = firstNameOf(fullName);
    const menuId = newMessageId();

    streamBotText(`👋 ${firstName ? `Hi ${firstName}.` : "Hi."} I'm ConneX, your ordering assistant.`, () => {
      trackTimer(
        window.setTimeout(() => {
          pushMessage(textMessage("bot", "What would you like to do? Everything lands in your cart — checkout stays on the site."));
          trackTimer(
            window.setTimeout(() => {
              pushMessage({
                id: menuId,
                from: "bot",
                kind: "actions",
                used: false,
                options: actionOptions().map((opt) => ({
                  ...opt,
                  onClick: () => {
                    updateMessage(menuId, (m) => (m.kind === "actions" ? { ...m, used: true } : m));
                    setMenuUsed(true);
                    opt.onClick();
                  },
                })),
              });
            }, MENU_REVEAL_MS),
          );
        }, PROMPT_REVEAL_MS),
      );
    });
  }

  function routeFreeText(text: string): void {
    const t = text.toLowerCase();
    if (/\bpo\b|transact|status|open order|pending/.test(t)) return startTransactions();
    if (/clone|reorder|repeat|again|past/.test(t)) return startClone();
    if (/bulk|erp|csv|list/.test(t)) return startBulk();
    streamBotText("I can show your POs, reorder a past one, or add items by ERP code.");
  }

  function cancelFlow(): void {
    setMode("menu");
    streamBotText("Stopped. Nothing was added.");
  }

  return { greet, menuOptions, routeFreeText, cancelFlow };
}
