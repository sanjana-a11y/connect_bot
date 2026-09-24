export function extensionOf(fileName: string): string {
  const parts = fileName.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : "FILE";
}

/**
 * A generic document glyph with the real extension stamped on it — deliberately
 * not Excel/Sheets branding, which would be someone else's trademark on a page
 * we don't own. Shared by the chat attachment bubble and the composer's chip.
 */
export function FileIcon({ fileName, size = 30 }: { fileName: string; size?: number }) {
  const extension = extensionOf(fileName);
  const variant = extension === "XLSX" ? "pm-file-icon--sheet" : "pm-file-icon--csv";

  return (
    <span class={`pm-file-icon ${variant}`} aria-hidden="true">
      <svg viewBox="0 0 24 28" width={(size * 24) / 28} height={size} fill="none">
        <path
          d="M2 2.5A1.5 1.5 0 0 1 3.5 1h10L22 9.5v16a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 25.5v-23Z"
          fill="currentColor"
          opacity="0.14"
        />
        <path
          d="M2 2.5A1.5 1.5 0 0 1 3.5 1h10L22 9.5v16a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 25.5v-23Z"
          stroke="currentColor"
          stroke-width="1.5"
        />
        <path d="M13.5 1v7A1.5 1.5 0 0 0 15 9.5h7" stroke="currentColor" stroke-width="1.5" />
      </svg>
      <span class="pm-file-icon-ext">{extension}</span>
    </span>
  );
}
