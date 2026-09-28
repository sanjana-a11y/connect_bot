import { useEffect, useRef, useState } from "preact/hooks";
import { getUserProfile, isAuthError, type UserProfile } from "./api";
import { textMessage, type ChatMessage, type MenuOption } from "./messages";
import { useMessages } from "./useMessages";
import { useLauncher } from "./useLauncher";
import { useCartPill } from "./useCartPill";
import { createChatFlows } from "./chatFlows";
import { createChatMenu } from "./chatMenu";

export type Mode = "menu" | "awaiting-doc-number" | "bulk-input" | "loading";

const EMPTY_PROFILE: UserProfile = { name: "", companyName: "" };

export function useChat() {
  // No synchronous signal exists for portal login anymore — the access token
  // is minted async from an httpOnly session cookie (see auth.ts). Start
  // optimistic; the profile fetch below corrects this via onAuthError if the
  // mint fails.
  const [loggedIn, setLoggedIn] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const launcher = useLauncher(loggedIn, profileLoaded);
  const cartPill = useCartPill();
  const [mode, setMode] = useState<Mode>("menu");
  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [menuUsed, setMenuUsed] = useState(false);
  const {
    messages,
    messagesRef,
    scrollElRef,
    pushMessage: pushMessageRaw,
    updateMessage,
    removeMessage,
    streamBotText,
    trackTimer,
    resetMessages,
  } = useMessages();
  const profileRef = useRef(EMPTY_PROFILE);

  // Any message the user sends — typed, a chip tap, a doc/bulk confirmation —
  // counts as "the next message" for collapsing the cart pill, so this is
  // wrapped once here rather than called from every flow that pushes one.
  function pushMessage(message: ChatMessage): string {
    if (message.from === "user") cartPill.notifyMessageSent();
    return pushMessageRaw(message);
  }

  const flows = createChatFlows({
    pushMessage,
    updateMessage,
    removeMessage,
    streamBotText,
    trackTimer,
    setMode,
    notifyCartAdded: cartPill.notifyAdded,
    getCompanyName: () => profileRef.current.companyName,
    onAuthError: () => setLoggedIn(false),
  });

  const menu = createChatMenu({
    pushMessage,
    updateMessage,
    streamBotText,
    trackTimer,
    setMode,
    setMenuUsed,
    startTransactions: () => flows.startTransactions(),
  });

  function greet(name: string): void {
    resetMessages();
    setMenuUsed(false);
    menu.greet(name);
  }

  function sendComposer(text: string): void {
    if (mode === "awaiting-doc-number") return void flows.resolveDoc(text);
    if (mode === "bulk-input") return void flows.resolveBulk(text);
    pushMessage(textMessage("user", text));
    menu.routeFreeText(text);
  }

  function resetChat(): void {
    setMode("menu");
    greet(profile.name);
  }

  /** Doc numbers already on screen, offered as one-tap clones while awaiting one. */
  function recentDocOptions(): MenuOption[] {
    const latest = [...messagesRef.current].reverse().find((m) => m.kind === "transactions");
    if (!latest || latest.kind !== "transactions") return [];
    return latest.transactions.slice(0, 3).map((tx) => ({
      label: tx.docNumber,
      onClick: () => void flows.resolveDoc(tx.docNumber),
    }));
  }

  function suggestions(): MenuOption[] {
    // Hidden until the greeting's own chips are spent, so the same three
    // actions never appear twice at once.
    if (!menuUsed || mode === "loading") return [];
    if (mode === "awaiting-doc-number") return recentDocOptions();
    if (mode === "bulk-input") return [];
    return menu.menuOptions();
  }

  useEffect(() => {
    if (!loggedIn || messagesRef.current.length > 0) return;
    let cancelled = false;

    void (async () => {
      let name = "";
      try {
        const fetched = await getUserProfile();
        if (cancelled) return;
        profileRef.current = fetched;
        setProfile(fetched);
        name = fetched.name;
      } catch (error) {
        if (cancelled) return;
        if (isAuthError(error)) return setLoggedIn(false);
        // Identity is cosmetic — greet without a name rather than not at all.
      }
      if (cancelled) return;
      // Gates the teaser's countdown (see useLauncher) — set once the name is
      // final either way, so the teaser never fires on a still-empty profile.
      setProfileLoaded(true);
      if (messagesRef.current.length === 0) greet(name);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn]);

  return {
    loggedIn,
    ...launcher,
    mode,
    messages,
    profile,
    suggestions: suggestions(),
    cartPill,
    scrollElRef,
    sendComposer,
    resolveBulk: flows.resolveBulk,
    resolveBulkFromFile: flows.resolveBulkFromFile,
    cancelFlow: menu.cancelFlow,
    resetChat,
  };
}
