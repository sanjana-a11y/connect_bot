interface LauncherProps {
  open: boolean;
  onToggle: () => void;
  unreadCount: number;
}

/**
 * The one button that's always on screen: launcher when closed, and — instead
 * of vanishing behind the panel — a persistent close affordance anchored to
 * the panel's corner while open.
 *
 * Exactly one icon is ever in the DOM. Stacking both and toggling opacity
 * could not work: the sparkle's infinite `pm-sparkle` animation drives the
 * same properties a fade-out transition needs, and animations beat
 * transitions, so the old icon stayed visible under the new one. Swapping the
 * element (distinct `key` forces a real remount) replays the entrance
 * keyframes instead, so the icon is replaced outright and then rotates in.
 */
export function Launcher({ open, onToggle, unreadCount }: LauncherProps) {
  const label = open ? "Close ConneX" : unreadCount > 0 ? `Open ConneX, ${unreadCount} new message` : "Open ConneX";

  return (
    <button type="button" class="pm-launcher" onClick={onToggle} aria-label={label} aria-expanded={open}>
      <span class="pm-fab-icon-wrap">
        {open ? (
          <svg
            key="cross"
            class="pm-fab-icon pm-fab-icon--cross"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.25"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M6 6 L18 18 M18 6 L6 18" />
          </svg>
        ) : (
          <svg
            key="sparkle"
            class="pm-fab-icon pm-fab-icon--sparkle"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M11 4 L13.19 10.31 L19.5 12.5 L13.19 14.69 L11 21 L8.81 14.69 L2.5 12.5 L8.81 10.31 Z" />
            <path d="M18.5 2.5 L19.28 4.72 L21.5 5.5 L19.28 6.28 L18.5 8.5 L17.72 6.28 L15.5 5.5 L17.72 4.72 Z" />
          </svg>
        )}
      </span>
      {!open && unreadCount > 0 && (
        <span class="pm-launcher-badge" aria-hidden="true">
          {unreadCount}
        </span>
      )}
    </button>
  );
}
