/**
 * The widget's integration surface for the host page (connect.procmart.com),
 * exposed as `window.ConnectChatbot`. Full contract: docs/host-integration.md.
 *
 * - `resetChat()`: the host is the one place that actually knows the instant a
 *   role switch happens — it's the one calling `POST /auth/change-active-role`.
 *   Having this widget poll for the same thing independently can only ever be
 *   slower and less certain, so the host calls this right after that call
 *   succeeds, and the widget trusts it.
 * - `refreshCart()`: the host calls this after its own cart store changes, so
 *   the widget's cart badge doesn't go stale.
 * - Going the other way, the widget announces its own cart writes with the
 *   `connectchatbot:cart-updated` event (see `emitCartUpdated`).
 */
export interface PublicApiHandlers {
  resetChat: () => void;
  refreshCart: () => void;
}

export const CART_UPDATED_EVENT = "connectchatbot:cart-updated";

let activeHandlers: PublicApiHandlers | null = null;

/** Called once by useChat.ts on mount; returns the matching cleanup for its effect. */
export function registerPublicApiHandlers(handlers: PublicApiHandlers): () => void {
  activeHandlers = handlers;
  return () => {
    if (activeHandlers === handlers) activeHandlers = null;
  };
}

/** Tells the host page the cart in localStorage just changed, with the new cart as `detail`. */
export function emitCartUpdated(cart: unknown): void {
  window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: cart }));
}

export const publicApi = {
  resetChat: (): void => activeHandlers?.resetChat(),
  refreshCart: (): void => activeHandlers?.refreshCart(),
};
