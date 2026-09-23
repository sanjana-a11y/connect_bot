import { useEffect, useState } from "preact/hooks";
import { navigateToCart } from "../lib/cart";
import type { PillStage } from "../lib/useCartPill";

interface CartPillProps {
  count: number;
  stage: PillStage;
  pulse: boolean;
}

/**
 * The one-time floating introduction: mounts as a bare circle, expands into
 * the full pill, then — on the next message sent or after a timeout —
 * shrinks back to a circle and hands off to CartDock, never to reappear
 * (see useCartPill). Session-gated: a pre-existing cart from an earlier
 * visit never triggers this on its own.
 */
export function CartPill({ count, stage, pulse }: CartPillProps) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (stage !== "visible") {
      setExpanded(false);
      return;
    }
    const timer = window.setTimeout(() => setExpanded(true), 50);
    return () => window.clearTimeout(timer);
  }, [stage]);

  if (stage === "hidden") return null;

  const classes = ["pm-cart-pill", expanded && "pm-cart-pill--expanded", pulse && "pm-cart-pill--pulse", stage === "exiting" && "pm-cart-pill--exiting"]
    .filter(Boolean)
    .join(" ");

  return (
    <button type="button" class={classes} disabled={stage === "exiting"} onClick={navigateToCart}>
      <span class="pm-cart-pill-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 3h2l.4 2M7 13h10l3.6-8H5.4M7 13L5.4 5M7 13l-2.29 2.29c-.63.63-.18 1.71.71 1.71H17" />
          <circle cx="9" cy="20" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="17" cy="20" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <span class="pm-cart-pill-text">
        <span class="pm-cart-pill-title">View cart</span>
        <span class="pm-cart-pill-meta">
          {count} {count === 1 ? "ITEM" : "ITEMS"}
        </span>
      </span>
      <span class="pm-cart-pill-arrow" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </span>
    </button>
  );
}
