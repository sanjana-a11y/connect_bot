/**
 * Chat transcript persistence. Only plain text messages are kept: cards
 * (PO lists, item tables, tracking timelines) hold live callbacks and
 * possibly stale data, so they're not restored.
 *
 * Storage is localStorage behind the load/save/clear functions below — the
 * single seam to swap for a server-side store (see docs/host-integration.md).
 * Keys are scoped to user + company + branch, so a different user or a role
 * switch can never see another identity's transcript.
 */
import type { ChatMessage } from "./messages";

export interface HistoryIdentity {
  userId: number;
  companyId: number;
  branchId: number;
}

export interface StoredMessage {
  from: "bot" | "user";
  text: string;
}

interface StoredHistory {
  savedAt: number;
  messages: StoredMessage[];
}

const KEY_PREFIX = "connectchatbot:history:v1";
export const MAX_STORED_MESSAGES = 50;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function keyFor({ userId, companyId, branchId }: HistoryIdentity): string {
  return `${KEY_PREFIX}:${userId}:${companyId}:${branchId}`;
}

/** The persistable subset of a live transcript: finished text messages, newest 50. */
export function toStoredMessages(messages: ChatMessage[]): StoredMessage[] {
  return messages
    .flatMap((m): StoredMessage[] => (m.kind === "text" && !m.streaming ? [{ from: m.from, text: m.text }] : []))
    .slice(-MAX_STORED_MESSAGES);
}

export function loadHistory(identity: HistoryIdentity, now = Date.now()): StoredMessage[] {
  try {
    const raw = localStorage.getItem(keyFor(identity));
    if (!raw) return [];
    const stored = JSON.parse(raw) as StoredHistory;
    if (now - stored.savedAt > MAX_AGE_MS) {
      clearHistory(identity);
      return [];
    }
    return stored.messages;
  } catch {
    return []; // storage blocked or corrupt — history is a convenience, never fatal
  }
}

export function saveHistory(identity: HistoryIdentity, messages: StoredMessage[], now = Date.now()): void {
  try {
    const payload: StoredHistory = { savedAt: now, messages };
    localStorage.setItem(keyFor(identity), JSON.stringify(payload));
  } catch {
    // Quota or blocked storage: skip silently, the live chat is unaffected.
  }
}

export function clearHistory(identity: HistoryIdentity): void {
  try {
    localStorage.removeItem(keyFor(identity));
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
