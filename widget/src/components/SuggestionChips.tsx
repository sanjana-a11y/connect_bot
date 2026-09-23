import type { MenuOption } from "../lib/messages";

interface SuggestionChipsProps {
  options: MenuOption[];
  disabled?: boolean;
  /** "composer" pins the row just above the input, per the design's quick-reply bar. */
  variant?: "inline" | "composer";
}

export function SuggestionChips({ options, disabled, variant = "inline" }: SuggestionChipsProps) {
  if (options.length === 0) return null;

  return (
    <div class={`pm-chip-row${variant === "composer" ? " pm-chip-row--composer" : ""}`}>
      {options.map((opt, i) => (
        <button
          key={opt.label}
          type="button"
          class="pm-chip"
          disabled={disabled}
          style={{ animationDelay: `${i * 60}ms` }}
          onClick={opt.onClick}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
