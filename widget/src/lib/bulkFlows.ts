import {
  resolveErpCodes,
  resolveBulkFile,
  isAuthError,
  BulkFileFormatError,
  type ResolveErpCodesResult,
} from "./api";
import { newMessageId, textMessage, fileMessage, type FileUploadStatus } from "./messages";
import { createThinking, type ThinkingContext } from "./thinking";
import { parseBulkInput, bulkFileFormatErrorMessage } from "./bulk";
import type { Mode } from "./useChat";
import type { CartLineItem } from "./cart";
import type { Role } from "./api";

interface BulkFlowContext extends ThinkingContext {
  streamBotText: (text: string, onDone?: () => void) => string;
  setMode: (mode: Mode) => void;
  onAuthError: () => void;
  confirmAndAddToCart: (items: CartLineItem[], role: Role, messageId: string) => void;
}

/** ERP bulk-resolve flows: paste-as-text and CSV/XLSX file upload, sharing one result renderer. */
export function createBulkFlows(ctx: BulkFlowContext) {
  const { pushMessage, updateMessage, streamBotText, setMode, onAuthError, confirmAndAddToCart } = ctx;
  const startThinking = createThinking(ctx);

  /** Renders a resolved-codes result (from either the paste or file-upload path) as an editable items message. */
  function showResolvedCodes(title: string, { matched, unmatched, choices, duplicates, role }: ResolveErpCodesResult): void {
    const messageId = newMessageId();
    const total = matched.length + unmatched.length + choices.length;
    const parts = [`${matched.length} of ${total} matched`];
    if (choices.length > 0) parts.push(`${choices.length} need${choices.length === 1 ? "s" : ""} a choice`);

    pushMessage({
      id: messageId,
      from: "bot",
      kind: "items",
      title,
      subtitle: parts.join(", "),
      items: matched,
      unmatched,
      choices,
      duplicates,
      role,
      confirmLabel: "Add items",
      confirmed: false,
      onConfirm: (finalItems) => confirmAndAddToCart(finalItems, role, messageId),
    });
  }

  async function resolveBulk(raw: string): Promise<void> {
    const parsed = parseBulkInput(raw);
    if (parsed.length === 0) {
      streamBotText('I could not read any codes. Try "ERP-10234, 4".');
      return;
    }

    pushMessage(textMessage("user", parsed.length > 4 ? `${parsed.length} codes pasted` : raw));
    setMode("loading");
    const thinking = startThinking(
      [`Parsing ${parsed.length} lines…`, "Matching against your rate contract…", "Checking availability…"],
      2,
    );

    try {
      const result = await resolveErpCodes(parsed);
      thinking.stop();
      showResolvedCodes("Resolved ERP codes", result);
    } catch (error) {
      thinking.stop();
      if (isAuthError(error)) return onAuthError();
      streamBotText("Couldn't resolve those ERP codes right now.");
    } finally {
      setMode("menu");
    }
  }

  async function resolveBulkFromFile(file: File): Promise<void> {
    const fileMessageId = pushMessage(fileMessage(file));
    const setFileStatus = (status: FileUploadStatus) =>
      updateMessage(fileMessageId, (m) => (m.kind === "file" ? { ...m, status } : m));

    setMode("loading");
    const thinking = startThinking(
      ["Reading the file…", "Matching against your rate contract…", "Checking availability…"],
      2,
    );

    try {
      const result = await resolveBulkFile(file);
      thinking.stop();
      setFileStatus("done");
      showResolvedCodes(file.name, result);
    } catch (error) {
      thinking.stop();
      setFileStatus("error");
      if (isAuthError(error)) return onAuthError();
      if (error instanceof BulkFileFormatError) {
        streamBotText(bulkFileFormatErrorMessage(error.reason, error.detectedHeaders));
        return;
      }
      streamBotText("Couldn't read that file right now.");
    } finally {
      setMode("menu");
    }
  }

  return { resolveBulk, resolveBulkFromFile };
}
