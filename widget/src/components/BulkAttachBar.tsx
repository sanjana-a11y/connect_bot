import { useRef, useState } from "preact/hooks";
import { isSupportedBulkFile, formatFileSize, SUPPORTED_BULK_FILE_EXTENSIONS } from "../lib/bulk";
import { bulkTemplateUrl } from "../lib/api";
import { FileIcon } from "./FileIcon";

interface BulkAttachBarProps {
  disabled: boolean;
  onResolveFile: (file: File) => void;
}

function PaperclipIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <path
        d="M10.5 5 5.75 9.75a1.5 1.5 0 0 0 2.12 2.12l5-5a3 3 0 0 0-4.24-4.24L3.4 7.86a4.5 4.5 0 0 0 6.36 6.36l4-4"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
      <path
        d="M8 2v8m0 0L5 7m3 3 3-3M2.5 12.5v1a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

/** Bulk-input file affordances: pick a CSV/XLSX, grab the sample sheet, review before resolving. */
export function BulkAttachBar({ disabled, onResolveFile }: BulkAttachBarProps) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function pick(picked: File | undefined) {
    if (!picked) return;
    if (!isSupportedBulkFile(picked)) {
      setError(`Only ${SUPPORTED_BULK_FILE_EXTENSIONS.join(" or ")} files are supported.`);
      setFile(null);
      return;
    }
    setError("");
    setFile(picked);
  }

  function clear() {
    setFile(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div class="pm-attach">
      <input
        ref={inputRef}
        type="file"
        accept={SUPPORTED_BULK_FILE_EXTENSIONS.join(",")}
        class="pm-file-input"
        disabled={disabled}
        onChange={(e) => pick((e.target as HTMLInputElement).files?.[0])}
      />

      {file ? (
        <div class="pm-attach-file">
          <FileIcon fileName={file.name} size={26} />
          <span class="pm-attach-file-text">
            <span class="pm-attach-file-name" title={file.name}>
              {file.name}
            </span>
            <span class="pm-attach-file-size">{formatFileSize(file.size)}</span>
          </span>
          <button
            type="button"
            class="pm-btn-solid pm-btn-small"
            disabled={disabled}
            onClick={() => {
              onResolveFile(file);
              clear();
            }}
          >
            Resolve
          </button>
          <button type="button" class="pm-icon-btn" aria-label="Remove file" onClick={clear}>
            ✕
          </button>
        </div>
      ) : (
        <div class="pm-attach-row">
          <button type="button" class="pm-attach-pick" disabled={disabled} onClick={() => inputRef.current?.click()}>
            <PaperclipIcon />
            Attach .csv or .xlsx
          </button>
          <a class="pm-attach-sample" href={bulkTemplateUrl()} target="_blank" rel="noopener">
            <DownloadIcon />
            Sample sheet
          </a>
        </div>
      )}

      {error && <div class="pm-attach-error">{error}</div>}
    </div>
  );
}
