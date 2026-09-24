import { useState } from "preact/hooks";
import { countErpCodes } from "../lib/bulk";
import { CartDock } from "./CartDock";
import { BulkAttachBar } from "./BulkAttachBar";
import type { Mode } from "./ChatPanel";

const PLACEHOLDERS: Record<Mode, string> = {
  menu: "Ask for transactions, a clone, or paste ERP codes",
  "awaiting-doc-number": "DOC-77341",
  "bulk-input": "ERP-10234, 4",
  loading: "",
};

const HINTS: Record<Mode, string> = {
  menu: "Items go to your cart — nothing is ordered here",
  "awaiting-doc-number": "Enter the document number to clone",
  "bulk-input": "One \"ERP code, quantity\" pair per line",
  loading: "",
};

interface ComposerProps {
  mode: Mode;
  disabled: boolean;
  canCancel: boolean;
  onSend: (text: string) => void;
  onCancel: () => void;
  onResolveAsBulk: (text: string) => void;
  onResolveFile: (file: File) => void;
  cartDock: { count: number; pulse: boolean } | null;
}

export function Composer({
  mode,
  disabled,
  canCancel,
  onSend,
  onCancel,
  onResolveAsBulk,
  onResolveFile,
  cartDock,
}: ComposerProps) {
  const [value, setValue] = useState("");
  const [pasteCount, setPasteCount] = useState(0);

  function submit() {
    const text = value.trim();
    if (!text || disabled) return;
    setPasteCount(0);
    onSend(text);
    setValue("");
  }

  return (
    <div class="pm-composer">
      {mode === "bulk-input" && <BulkAttachBar disabled={disabled} onResolveFile={onResolveFile} />}

      {pasteCount > 1 && (
        <div class="pm-paste-hint">
          <span>{pasteCount} codes detected in your paste</span>
          <span class="pm-paste-hint-actions">
            <button
              type="button"
              class="pm-btn-solid pm-btn-small"
              onClick={() => {
                onResolveAsBulk(value);
                setValue("");
                setPasteCount(0);
              }}
            >
              Resolve
            </button>
            <button type="button" class="pm-icon-btn" aria-label="Dismiss" onClick={() => setPasteCount(0)}>
              ✕
            </button>
          </span>
        </div>
      )}

      <div class="pm-composer-row">
        <div class="pm-input-row">
          <textarea
            rows={1}
            class="pm-textarea"
            value={value}
            disabled={disabled}
            placeholder={PLACEHOLDERS[mode]}
            onInput={(e) => setValue((e.target as HTMLTextAreaElement).value)}
            onPaste={(e) => {
              const pasted = e.clipboardData?.getData("text") ?? "";
              const count = countErpCodes(pasted);
              if (mode === "menu" && count > 1) setPasteCount(count);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
          />
          {canCancel && (
            <button type="button" class="pm-icon-btn pm-icon-btn--bordered" aria-label="Cancel" onClick={onCancel}>
              ✕
            </button>
          )}
          <button
            type="button"
            class="pm-send-btn"
            disabled={disabled || value.trim().length === 0}
            aria-label="Send"
            onClick={submit}
          >
            →
          </button>
        </div>
        {cartDock && <CartDock count={cartDock.count} pulse={cartDock.pulse} />}
      </div>
      <div class="pm-composer-hint">{HINTS[mode]}</div>
    </div>
  );
}
