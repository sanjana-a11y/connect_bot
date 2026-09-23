import { addItemsToCart, type CartLineItem } from "./cart";
import type { ChatMessage } from "./messages";
import type { Role } from "./api";

interface CartActionContext {
  updateMessage: <M extends ChatMessage>(id: string, updater: (m: M) => M) => void;
  notifyCartAdded: () => void;
}

/**
 * Everything that writes the resolved items into the cart. The floating cart
 * pill (see CartPill/useCartPill) is the confirmation — no separate success
 * message, so confirming doesn't leave two "it worked" signals on screen.
 */
export function createCartActions(ctx: CartActionContext) {
  const { updateMessage, notifyCartAdded } = ctx;

  function commitItems(items: CartLineItem[], role: Role): void {
    addItemsToCart(items, role);
    notifyCartAdded();
  }

  /** Confirm from an item table message — also marks that table as spent. */
  function confirmAndAddToCart(finalItems: CartLineItem[], role: Role, messageId: string): void {
    const items = finalItems.filter((i) => i.quantity > 0);
    if (items.length === 0) return;
    updateMessage(messageId, (m) => (m.kind === "items" ? { ...m, confirmed: true } : m));
    commitItems(items, role);
  }

  return { confirmAndAddToCart };
}
