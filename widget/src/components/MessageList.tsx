import type { ComponentChildren } from "preact";
import type { ChatMessage } from "../lib/messages";
import { TransactionList } from "./TransactionList";
import { ItemPreview } from "./ItemPreview";
import { FileBubble } from "./FileBubble";
import { Timeline } from "./Timeline";
import { SuggestionChips } from "./SuggestionChips";
import { ActionMenu } from "./ActionMenu";

interface MessageListProps {
  messages: ChatMessage[];
  scrollRef: (el: HTMLDivElement | null) => void;
}

export function MessageList({ messages, scrollRef }: MessageListProps) {
  return (
    <div ref={scrollRef} class="pm-scroll pm-message-list">
      {messages.map((m) => {
        if (m.kind === "text") {
          return m.from === "user" ? (
            <div key={m.id} class="pm-row pm-row--user">
              <div class="pm-bubble-user">{m.text}</div>
            </div>
          ) : (
            <BotRow key={m.id}>
              <div class="pm-text">
                {m.text}
                {m.streaming && <span class="pm-caret" />}
              </div>
            </BotRow>
          );
        }

        if (m.kind === "file") {
          return (
            <div key={m.id} class="pm-row pm-row--user">
              <FileBubble fileName={m.fileName} fileSize={m.fileSize} status={m.status} />
            </div>
          );
        }

        if (m.kind === "thinking") {
          return (
            <BotRow key={m.id}>
              <div class="pm-thinking">
                <span class="pm-thinking-ring" />
                <span class="pm-thinking-label">{m.label}</span>
              </div>
            </BotRow>
          );
        }

        if (m.kind === "skeleton") {
          return (
            <BotRow key={m.id}>
              <div class="pm-skeleton">
                {m.bars.map((bar, i) => (
                  <div key={i} class="pm-skeleton-group">
                    <span class="pm-skeleton-bar" style={{ width: bar.w1 }} />
                    <span class="pm-skeleton-bar pm-skeleton-bar--short" style={{ width: bar.w2 }} />
                  </div>
                ))}
              </div>
            </BotRow>
          );
        }

        if (m.kind === "menu") {
          // Once tapped, the same actions live on the composer's quick-reply
          // bar — keeping them here too would just duplicate the row.
          if (m.used) return null;
          return (
            <BotRow key={m.id}>
              <SuggestionChips options={m.options} />
            </BotRow>
          );
        }

        if (m.kind === "actions") {
          if (m.used) return null;
          return (
            <BotRow key={m.id}>
              <ActionMenu options={m.options} />
            </BotRow>
          );
        }

        if (m.kind === "transactions") {
          return (
            <BotRow key={m.id}>
              <TransactionList
                transactions={m.transactions}
                animateFrom={m.animateFrom}
                hasMore={m.hasMore}
                loadingMore={m.loadingMore}
                onShowMore={m.onShowMore}
                onTrack={m.onTrack}
                onReorder={m.onReorder}
              />
            </BotRow>
          );
        }

        if (m.kind === "track") {
          return (
            <BotRow key={m.id}>
              <Timeline docNumber={m.docNumber} overallStatus={m.overallStatus} timeline={m.timeline} docNo={m.docNo} />
            </BotRow>
          );
        }

        // kind === "items"
        return (
          <BotRow key={m.id}>
            <ItemPreview
              title={m.title}
              subtitle={m.subtitle}
              items={m.items}
              unmatched={m.unmatched}
              choices={m.choices}
              duplicates={m.duplicates}
              confirmLabel={m.confirmLabel}
              confirmed={m.confirmed}
              onConfirm={m.onConfirm}
            />
          </BotRow>
        );
      })}
    </div>
  );
}

/** Avatar plus the content column it speaks into. */
function BotRow({ children }: { children: ComponentChildren }) {
  return (
    <div class="pm-row pm-row--bot">
      <span class="pm-orb pm-orb--row">
        <span class="pm-orb-core" />
      </span>
      <div class="pm-row-content">{children}</div>
    </div>
  );
}
