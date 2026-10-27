# Host-page integration (for the portal team)

The widget (`widget.js`) exposes one global, `window.ConnectChatbot`, and fires one DOM event. Everything below is the full contract; each item is a few lines on the portal side.

## 1. Role switch → reset the chat

The widget cannot reliably detect a company/branch switch (it is an in-SPA XHR, no reload), so the portal tells it.

Call this right after `POST /api/v1/auth/change-active-role` succeeds:

```js
await changeActiveRole(roleId);          // existing portal call
window.ConnectChatbot?.resetChat();      // new: clears the chat and re-greets for the new role
```

`resetChat()` refetches the profile, wipes the on-screen transcript and the stored history for the new role, and shows a fresh greeting. It is a no-op if the widget has not loaded yet, so the optional chaining is safe.

**Also reset the cart on a role switch.** The cart in `localStorage['procmart-cart']` carries `state.role`, and the widget preserves it when adding items. The portal should clear/replace the cart itself when the role changes, before or alongside the call above.

## 2. Cart sync (bot ⇄ item cart)

Same-tab writes to `localStorage['procmart-cart']` do not re-render the portal's cart UI (tested, including a manual `StorageEvent`). So the widget announces every cart write itself.

**Bot → portal cart.** After each add, the widget writes the cart and dispatches:

```
window event: "connectchatbot:cart-updated"
event.detail: the full cart as written, i.e. { state: { items, totalAmount, role }, version }
```

Portal side, one listener that pushes the new cart into the portal's store:

```js
window.addEventListener("connectchatbot:cart-updated", () => {
  // Cart is persisted as { state, version }, which is the shape of a Zustand
  // persist payload — if that is what the cart store is, this is enough:
  useCartStore.persist.rehydrate();
  // Otherwise: read JSON.parse(localStorage.getItem("procmart-cart")) (or
  // event.detail) and call the store's own setter.
});
```

**Portal cart → bot.** When the user changes the cart on the site (add, remove, quantity), tell the widget so its cart badge stays correct:

```js
useCartStore.subscribe(() => window.ConnectChatbot?.refreshCart());
```

`refreshCart()` re-reads `procmart-cart` and updates the badge; it never opens or animates anything.

## 3. Chat history

Current implementation: the widget stores the text transcript (last 50 messages, 7-day expiry) in the user's browser, under `connectchatbot:history:v1:{userId}:{companyId}:{branchId}`. Scoping by user and role means another user, or the same user in another role, never sees it. `resetChat()` and the widget's "New chat" button delete it.

Limits to be aware of: it is per browser (not across devices), and only text messages are restored. PO lists, item tables and tracking timelines are not, because they hold live data and callbacks.

If the team wants server-side history (cross-device, auditable), the only seam is `widget/src/lib/chatHistory.ts` (`loadHistory` / `saveHistory` / `clearHistory`). It needs a store keyed by the same user + company + branch, and two endpoints (`GET`/`PUT /history`) behind the existing bearer-token auth. That needs a database, which the backend does not have today.

## 4. Other behaviour worth knowing

- **Reorder only adds active rate contracts.** When a past PO is reordered, each line is checked against the live rate-contract search. Lines whose contract was deleted or replaced are not added and are listed as "Not added" with the reason.
- **Abuse filter.** Abusive messages typed into the chat are masked in the transcript and answered with a short reminder; nothing is routed or sent to the backend.
