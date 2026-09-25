import { useEffect, useRef, useState } from "preact/hooks";

/** Time after closing/dismissing before the teaser is allowed to nudge again. */
const SECOND_NUDGE_DELAY_MS = 30_000;
/** Total nudges across the session — the initial one plus this many re-nudges. */
const MAX_NUDGES = 2;

/**
 * Open/close state plus the teaser bubble's nudge schedule — independent of
 * chat content. `profileReady` gates the very first nudge: the teaser's
 * copy is personalized with the user's name, and starting its countdown
 * before that fetch has settled races it — on real network latency the
 * teaser would show its generic fallback text and never get revisited, since
 * nothing re-triggers this timer once it's already fired.
 */
export function useLauncher(active: boolean, profileReady: boolean) {
  const [open, setOpen] = useState(false);
  // The launcher badge nudges a first open; it clears for the rest of this
  // page view once the panel has been opened, so it never nags mid-session.
  const [hasUnread, setHasUnread] = useState(true);
  // The teaser bubble is the thing that actually gets noticed — it appears a
  // beat after load (not instantly, which reads as a popup ad) and can be
  // dismissed on its own without clearing the launcher's unread badge.
  const [teaserVisible, setTeaserVisible] = useState(false);
  const [teaserDismissed, setTeaserDismissed] = useState(false);
  const [nudgeCount, setNudgeCount] = useState(0);
  const nudgeTimerRef = useRef<number | null>(null);

  function clearScheduledNudge(): void {
    if (nudgeTimerRef.current !== null) {
      window.clearTimeout(nudgeTimerRef.current);
      nudgeTimerRef.current = null;
    }
  }

  /** Brings the teaser back after a delay, unless the user re-engages first. */
  function scheduleNudge(): void {
    clearScheduledNudge();
    if (nudgeCount >= MAX_NUDGES) return;
    nudgeTimerRef.current = window.setTimeout(() => {
      setTeaserDismissed(false);
      setTeaserVisible(true);
      setNudgeCount((n) => n + 1);
      nudgeTimerRef.current = null;
    }, SECOND_NUDGE_DELAY_MS);
  }

  function openPanel(): void {
    clearScheduledNudge();
    setOpen(true);
    setHasUnread(false);
    setTeaserDismissed(true);
  }

  /** Closing (not just dismissing the teaser) still counts as "left" — nudge again later. */
  function closePanel(): void {
    setOpen(false);
    scheduleNudge();
  }

  function dismissTeaser(): void {
    setTeaserDismissed(true);
    scheduleNudge();
  }

  useEffect(() => {
    if (!active || !profileReady) return;
    const timer = window.setTimeout(() => {
      setTeaserVisible(true);
      setNudgeCount(1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [active, profileReady]);

  useEffect(() => clearScheduledNudge, []);

  return {
    open,
    openPanel,
    closePanel,
    hasUnread,
    showTeaser: teaserVisible && !teaserDismissed && !open,
    dismissTeaser,
  };
}
