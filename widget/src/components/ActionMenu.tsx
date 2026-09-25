import type { ActionIcon, ActionOption } from "../lib/messages";

const ICON_PATHS: Record<ActionIcon, string> = {
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  repeat: "m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3",
  code: "m16 18 6-6-6-6M8 6l-6 6 6 6",
};

function ActionIconGlyph({ icon }: { icon: ActionIcon }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d={ICON_PATHS[icon]} />
    </svg>
  );
}

/** The opening menu's richer cards — an icon, a bold label, and a one-line description, so a first-time user knows what each option actually does before tapping it. */
export function ActionMenu({ options }: { options: ActionOption[] }) {
  return (
    <div class="pm-actions">
      {options.map((opt, i) => (
        <button
          key={opt.label}
          type="button"
          class="pm-action"
          style={{ animationDelay: `${i * 80}ms` }}
          onClick={opt.onClick}
        >
          <span class="pm-action-icon">
            <ActionIconGlyph icon={opt.icon} />
          </span>
          <span class="pm-action-text">
            <span class="pm-action-title">{opt.label}</span>
            <span class="pm-action-desc">{opt.description}</span>
          </span>
          <span class="pm-action-chev" aria-hidden="true">
            ›
          </span>
        </button>
      ))}
    </div>
  );
}
