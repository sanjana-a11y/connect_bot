import { useEffect, useRef, useState } from "preact/hooks";
import { getCartSummary } from "./cart";

/** Auto-collapses this long after the pill appears, if nothing else triggers it first. */
const AUTO_COLLAPSE_MS = 5000;
/** Must match the CSS exit animation's duration (styles-cart-pill.css). */
const EXIT_DURATION_MS = 450;
/** How long the docked button's bump lasts on a repeat add. */
const PULSE_MS = 600;

export type PillStage = "hidden" | "visible" | "exiting";

/**
 * Owns the floating cart pill's one-time lifecycle: it appears on the first
 * add, collapses back to a circle on the next message sent (or after a
 * timeout), and settles into a small permanent dock next to the composer.
 * Every add after that first collapse only bumps the dock's badge — the big
 * pill is a one-time introduction, not a repeating interruption.
 */
export function useCartPill() {
  const [itemCount, setItemCount] = useState(0);
  const [stage, setStage] = useState<PillStage>("hidden");
  const [docked, setDocked] = useState(false);
  const [pulse, setPulse] = useState(false);
  const hasDockedRef = useRef(false);
  const collapseTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  function clearCollapseTimer(): void {
    if (collapseTimerRef.current !== null) {
      window.clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
  }

  function bumpPulse(): void {
    setPulse(true);
    if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setPulse(false), PULSE_MS);
  }

  /** Shrinks the pill back to a circle, then hands off to the permanent dock. */
  function beginExit(): void {
    clearCollapseTimer();
    setStage((prev) => (prev === "visible" ? "exiting" : prev));
    window.setTimeout(() => {
      setStage("hidden");
      hasDockedRef.current = true;
      setDocked(true);
    }, EXIT_DURATION_MS);
  }

  function notifyAdded(): void {
    setItemCount(getCartSummary().itemCount);

    if (hasDockedRef.current) {
      bumpPulse();
      return;
    }

    // A repeat add while the pill is already floating gets a bump, not a
    // second entrance — replaying the widen animation on top of itself would
    // look like a stutter rather than an update.
    if (stage === "visible") bumpPulse();
    setStage("visible");
    clearCollapseTimer();
    collapseTimerRef.current = window.setTimeout(beginExit, AUTO_COLLAPSE_MS);
  }

  /** Re-reads the cart badge without any animation — for changes the host page made. */
  function refresh(): void {
    setItemCount(getCartSummary().itemCount);
  }

  function notifyMessageSent(): void {
    if (stage === "visible") beginExit();
  }

  useEffect(() => clearCollapseTimer, []);

  return { itemCount, stage, docked, pulse, notifyAdded, notifyMessageSent, refresh };
}
