import type { FileUploadStatus } from "../lib/messages";
import { formatFileSize } from "../lib/bulk";
import { FileIcon } from "./FileIcon";

interface FileBubbleProps {
  fileName: string;
  fileSize: number;
  status: FileUploadStatus;
}

const STATUS_LABELS: Record<FileUploadStatus, string> = {
  uploading: "Uploading…",
  done: "",
  error: "Upload failed",
};

export function FileBubble({ fileName, fileSize, status }: FileBubbleProps) {
  const meta = STATUS_LABELS[status] || formatFileSize(fileSize);

  return (
    <div class={`pm-file-bubble ${status === "error" ? "pm-file-bubble--error" : ""}`}>
      <FileIcon fileName={fileName} />
      <span class="pm-file-bubble-text">
        <span class="pm-file-bubble-name" title={fileName}>
          {fileName}
        </span>
        <span class="pm-file-bubble-meta">
          {status === "uploading" && <span class="pm-file-spinner" />}
          {meta}
        </span>
      </span>
    </div>
  );
}
