import { useChat, type Mode } from "../lib/useChat";
import { MessageList } from "./MessageList";
import { Composer } from "./Composer";
import { Launcher } from "./Launcher";
import { Teaser } from "./Teaser";
import { PanelHeader } from "./PanelHeader";
import { CartPill } from "./CartPill";
import { SuggestionChips } from "./SuggestionChips";
import { LoginPrompt } from "./LoginPrompt";

export type { Mode };

const TEASER_MESSAGE = "👋 Need help with an order? I'm ConneX — ask me anything.";

export function ChatPanel() {
  const chat = useChat();

  if (!chat.loggedIn) {
    return (
      <div class="pm-panel">
        <PanelHeader onNewChat={() => {}} onClose={() => {}} />
        <LoginPrompt />
      </div>
    );
  }

  const canCancel = chat.mode === "awaiting-doc-number" || chat.mode === "bulk-input";

  // Panel-then-launcher DOM order, in a bottom-anchored column: the launcher
  // always ends up flush with the fixed corner, and the panel (when open)
  // stacks above it rather than covering it — so the same button that opened
  // the chat stays reachable to close it.
  return (
    <div class="pm-widget">
      {chat.open && (
        <div class="pm-panel">
          <PanelHeader onNewChat={chat.resetChat} onClose={chat.closePanel} />

          <div class="pm-content">
            <MessageList messages={chat.messages} scrollRef={(el) => (chat.scrollElRef.current = el)} />
            <CartPill count={chat.cartPill.itemCount} stage={chat.cartPill.stage} pulse={chat.cartPill.pulse} />
          </div>

          <SuggestionChips options={chat.suggestions} variant="composer" />

          <Composer
            mode={chat.mode}
            disabled={chat.mode === "loading"}
            canCancel={canCancel}
            onSend={chat.sendComposer}
            onCancel={chat.cancelFlow}
            onResolveAsBulk={chat.resolveBulk}
            onResolveFile={chat.resolveBulkFromFile}
            cartDock={chat.cartPill.docked ? { count: chat.cartPill.itemCount, pulse: chat.cartPill.pulse } : null}
          />
        </div>
      )}

      {!chat.open && chat.showTeaser && (
        <Teaser message={TEASER_MESSAGE} onOpen={chat.openPanel} onDismiss={chat.dismissTeaser} />
      )}

      <Launcher
        open={chat.open}
        onToggle={chat.open ? chat.closePanel : chat.openPanel}
        unreadCount={chat.hasUnread ? 1 : 0}
      />
    </div>
  );
}
