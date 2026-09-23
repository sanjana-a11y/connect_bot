interface TeaserProps {
  message: string;
  onOpen: () => void;
  onDismiss: () => void;
}

/** Proactive nudge bubble beside the launcher — the thing that actually gets noticed. */
export function Teaser({ message, onOpen, onDismiss }: TeaserProps) {
  return (
    <div class="pm-teaser" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen()}>
      <span class="pm-orb pm-orb--row pm-teaser-avatar">
        <span class="pm-orb-core" />
      </span>
      <span class="pm-teaser-text">{message}</span>
      <button
        type="button"
        class="pm-teaser-close"
        aria-label="Dismiss"
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <path d="M6 6 L18 18 M18 6 L6 18" />
        </svg>
      </button>
    </div>
  );
}
