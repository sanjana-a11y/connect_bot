import { navigateToCart } from "../lib/cart";

interface CartDockProps {
  count: number;
  pulse: boolean;
}

/**
 * The cart pill's permanent resting place, docked beside the composer's
 * input row. Only rendered once the pill has collapsed into it the first
 * time (see useCartPill) — every add after that just bumps this badge.
 */
export function CartDock({ count, pulse }: CartDockProps) {
  return (
    <button
      type="button"
      class={`pm-cart-dock${pulse ? " pm-cart-dock--pulse" : ""}`}
      onClick={navigateToCart}
      aria-label={`View cart, ${count} item${count === 1 ? "" : "s"}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 3h2l.4 2M7 13h10l3.6-8H5.4M7 13L5.4 5M7 13l-2.29 2.29c-.63.63-.18 1.71.71 1.71H17" />
        <circle cx="9" cy="20" r="1.5" fill="currentColor" stroke="none" />
        <circle cx="17" cy="20" r="1.5" fill="currentColor" stroke="none" />
      </svg>
      {count > 0 && (
        <span class="pm-cart-dock-badge" aria-hidden="true">
          {count}
        </span>
      )}
    </button>
  );
}
