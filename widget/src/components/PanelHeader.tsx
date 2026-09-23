interface PanelHeaderProps {
  onNewChat: () => void;
  onClose: () => void;
}

export function PanelHeader({ onNewChat, onClose }: PanelHeaderProps) {
  return (
    <div class="pm-header">
      <span class="pm-orb pm-orb--header">
        <span class="pm-orb-core" />
      </span>
      <div class="pm-header-titles">
        <span class="pm-header-title">ConneX</span>
        <span class="pm-header-identity">Powered by AI</span>
      </div>
      <button type="button" class="pm-header-btn" onClick={onNewChat}>
        New
      </button>
      <button type="button" class="pm-header-btn pm-header-btn--icon" aria-label="Close" onClick={onClose}>
        ✕
      </button>
    </div>
  );
}
