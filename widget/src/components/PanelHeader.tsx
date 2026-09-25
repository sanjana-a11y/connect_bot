interface PanelHeaderProps {
  onNewChat: () => void;
  onClose: () => void;
  /** Below the fullscreen breakpoint the panel covers the whole screen, so closing it reads as "collapse back down", not "end this" — a chevron says that, an X doesn't. */
  isMobile: boolean;
}

export function PanelHeader({ onNewChat, onClose, isMobile }: PanelHeaderProps) {
  return (
    <div class="pm-header">
      <span class="pm-orb pm-orb--header">
        <span class="pm-orb-core" />
      </span>
      <div class="pm-header-titles">
        <span class="pm-header-title">ConneX</span>
        <span class="pm-header-identity">Powered by AI</span>
      </div>
      <button type="button" class="pm-header-btn" aria-label="Start over" onClick={onNewChat}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      </button>
      <button
        type="button"
        class="pm-header-btn pm-header-btn--icon"
        aria-label={isMobile ? "Collapse" : "Close"}
        onClick={onClose}
      >
        {isMobile ? (
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m6 9 6 6 6-6" />
          </svg>
        ) : (
          "✕"
        )}
      </button>
    </div>
  );
}
