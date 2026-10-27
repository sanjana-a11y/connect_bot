import { useEffect, useRef } from "preact/hooks";
import type { ChatMessage } from "./messages";
import type { UserProfile } from "./api";
import { clearHistory, loadHistory, saveHistory, toStoredMessages, type HistoryIdentity, type StoredMessage } from "./chatHistory";

/** A profile that never loaded has no ids; storing under zeros would share one transcript across users. */
function identityOf({ userId, companyId, branchId }: UserProfile): HistoryIdentity | null {
  return userId ? { userId, companyId, branchId } : null;
}

/**
 * Keeps the stored transcript in step with the live one. Nothing is saved
 * until `resume`/`startFresh` binds an identity, so a transcript can never be
 * written under the wrong user or role.
 */
export function useChatHistory(messages: ChatMessage[]) {
  const identityRef = useRef<HistoryIdentity | null>(null);

  useEffect(() => {
    if (identityRef.current && messages.length > 0) saveHistory(identityRef.current, toStoredMessages(messages));
  }, [messages]);

  /** Binds the identity and returns whatever transcript it left behind. */
  function resume(profile: UserProfile): StoredMessage[] {
    identityRef.current = identityOf(profile);
    return identityRef.current ? loadHistory(identityRef.current) : [];
  }

  /** Binds the identity with an empty transcript, discarding any stored one. */
  function startFresh(profile: UserProfile): void {
    identityRef.current = identityOf(profile);
    if (identityRef.current) clearHistory(identityRef.current);
  }

  /** Deletes the current identity's transcript and stops saving until the next bind. */
  function forget(): void {
    if (identityRef.current) clearHistory(identityRef.current);
    identityRef.current = null;
  }

  return { resume, startFresh, forget };
}
