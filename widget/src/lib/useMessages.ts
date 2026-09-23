import { useEffect, useRef, useState } from "preact/hooks";
import { newMessageId, type ChatMessage } from "./messages";

/** Milliseconds between words while a bot message types itself out. */
const STREAM_INTERVAL_MS = 55;

/** Owns the chat transcript: state, mutation helpers, streaming, auto-scroll. */
export function useMessages() {
  const [messages, setMessagesState] = useState<ChatMessage[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  const scrollElRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  function setMessages(updater: (prev: ChatMessage[]) => ChatMessage[]): void {
    messagesRef.current = updater(messagesRef.current);
    setMessagesState(messagesRef.current);
  }

  function pushMessage(message: ChatMessage): string {
    setMessages((prev) => [...prev, message]);
    return message.id;
  }

  function updateMessage<M extends ChatMessage>(id: string, updater: (m: M) => M): void {
    setMessages((prev) => prev.map((m) => (m.id === id ? updater(m as M) : m)));
  }

  function removeMessage(id: string): void {
    setMessages((prev) => prev.filter((m) => m.id !== id));
  }

  function trackTimer(timer: number): number {
    timersRef.current.push(timer);
    return timer;
  }

  function clearTimers(): void {
    for (const timer of timersRef.current) {
      window.clearInterval(timer);
      window.clearTimeout(timer);
    }
    timersRef.current = [];
  }

  /** Types a bot message out word by word, blinking caret until it finishes. */
  function streamBotText(text: string, onDone?: () => void): string {
    const words = text.split(" ");
    const id = newMessageId();
    pushMessage({ id, from: "bot", kind: "text", text: words[0] ?? "", streaming: true });

    let index = 1;
    const timer = trackTimer(
      window.setInterval(() => {
        if (index >= words.length) {
          window.clearInterval(timer);
          updateMessage(id, (m) => (m.kind === "text" ? { ...m, streaming: false } : m));
          onDone?.();
          return;
        }
        const upto = words.slice(0, index + 1).join(" ");
        updateMessage(id, (m) => (m.kind === "text" ? { ...m, text: upto } : m));
        index++;
      }, STREAM_INTERVAL_MS),
    );

    return id;
  }

  function resetMessages(): void {
    clearTimers();
    messagesRef.current = [];
    setMessagesState([]);
  }

  useEffect(() => {
    if (scrollElRef.current) scrollElRef.current.scrollTop = scrollElRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => clearTimers, []);

  return {
    messages,
    messagesRef,
    scrollElRef,
    pushMessage,
    updateMessage,
    removeMessage,
    streamBotText,
    trackTimer,
    resetMessages,
  };
}
