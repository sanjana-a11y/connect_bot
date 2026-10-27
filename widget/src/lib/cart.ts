import { emitCartUpdated } from "./publicApi";

const CART_KEY = "procmart-cart";

// TODO: confirm the real cart page path before final embed.
const CART_PAGE_PATH = "/cart";

export interface CartLineItem {
  buyerRateContractId: number;
  productName: string;
  price: number;
  image: string[];
  quantity: number;
  erpCode: string;
  UOM: string;
  companyERPUOM: string;
  brandName: string;
  categoryName: string;
  gstRate: number;
  companyERPCode: string;
  HSNCode: number;
  companyHSNOverride: number;
  companyGSTOverride: number;
  leadTime: number;
  materialId: number;
  productLabel: string;
}

export interface CartState {
  state: {
    items: CartLineItem[];
    totalAmount: number;
    role: { companyId: number; branchId: number };
  };
  version: number;
}

export function readCart(): CartState | null {
  const raw = localStorage.getItem(CART_KEY);
  if (!raw) return null;
  return JSON.parse(raw) as CartState;
}

/**
 * Writes the cart, then announces it to the host page: same-tab writes don't
 * reach the site's own cart store by themselves (see navigateToCart), so the
 * host listens for this event to sync — see docs/host-integration.md.
 */
export function writeCart(cart: CartState): void {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  emitCartUpdated(cart);
}

function isValidRole(role: unknown): role is { companyId: number; branchId: number } {
  return (
    typeof role === "object" &&
    role !== null &&
    typeof (role as { companyId: unknown }).companyId === "number" &&
    typeof (role as { branchId: unknown }).branchId === "number"
  );
}

/**
 * PRD §3.4 merge logic. One behavior is still an open product question
 * (PRD §6.1) and is called out here rather than silently picked:
 *  - Existing-item behavior: currently sums quantities (matches the PRD's
 *    own working assumption). Change to replace-in-place if product decides
 *    otherwise.
 *
 * Dedupe key (PRD §6.4): the app's own real uniqueness key was never
 * confirmed, so this matches on `materialId` AND `buyerRateContractId`
 * together rather than picking one. Same material under two different rate
 * contracts (different pricing/terms) is treated as two distinct lines
 * instead of being silently collapsed into one at the wrong price — the
 * failure mode a same-key-only guess risks at checkout.
 *
 * `fallbackRole` is used when the existing cart's own `role` is missing/null
 * — confirmed live that the site itself can leave it `null` before a role is
 * set, and blindly preserving that null was breaking the site's own cart page.
 */
export function mergeItems(
  existing: CartState,
  newItems: CartLineItem[],
  fallbackRole: { companyId: number; branchId: number },
): CartState {
  const items = existing.state.items.map((item) => ({ ...item }));

  for (const newItem of newItems) {
    const existingItem = items.find(
      (item) => item.materialId === newItem.materialId && item.buyerRateContractId === newItem.buyerRateContractId,
    );
    if (existingItem) {
      existingItem.quantity += newItem.quantity;
    } else {
      items.push({ ...newItem });
    }
  }

  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return {
    version: existing.version,
    state: {
      items,
      totalAmount,
      role: isValidRole(existing.state.role) ? existing.state.role : fallbackRole,
    },
  };
}

/**
 * Reads the current cart, merges in `newItems`, and writes the result back.
 * If no cart exists yet (or its role is missing/invalid), `fallbackRole` is
 * used — sourced from the backend's own `/auth/user-details` resolution (the
 * same real role the site itself would use), never hardcoded, per PRD §2.5/§3.4.
 */
export function addItemsToCart(
  newItems: CartLineItem[],
  fallbackRole: { companyId: number; branchId: number },
): { ok: true } {
  const existing = readCart() ?? { version: 0, state: { items: [], totalAmount: 0, role: fallbackRole } };
  writeCart(mergeItems(existing, newItems, fallbackRole));
  return { ok: true };
}

/**
 * Per PRD §2.4: same-tab writes to `procmart-cart` do not live-update the
 * cart UI (confirmed, including with a manually dispatched StorageEvent) — a
 * navigation is required for the user to see the added items.
 */
export function navigateToCart(): void {
  window.location.href = CART_PAGE_PATH;
}

/**
 * Widget-local read of the current cart, for the floating cart pill/dock.
 * `itemCount` is the number of distinct lines ("5 items"), not a sum of
 * quantities — the cart page itself counts unique items, and summing
 * quantities instead was reporting a much larger, misleading number.
 */
export function getCartSummary(): { itemCount: number; value: number } {
  const cart = readCart();
  if (!cart) return { itemCount: 0, value: 0 };
  return {
    itemCount: cart.state.items.length,
    value: cart.state.items.reduce((n, item) => n + item.price * item.quantity, 0),
  };
}
