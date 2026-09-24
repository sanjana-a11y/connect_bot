import { skeletonMessage, thinkingMessage, type ChatMessage } from "./messages";

/** How often the thinking row swaps to the next status label. */
const LABEL_ROTATE_MS = 950;
/** Delay before the shimmer placeholder joins the thinking row. */
const SKELETON_DELAY_MS = 700;

export interface ThinkingContext {
  pushMessage: (message: ChatMessage) => string;
  updateMessage: <M extends ChatMessage>(id: string, updater: (m: M) => M) => void;
  removeMessage: (id: string) => void;
  trackTimer: (timer: number) => number;
}

export interface ThinkingHandle {
  /** Clears the timers and removes the thinking/skeleton rows. */
  stop: () => void;
}

/**
 * The design's loading state: a pulsing row whose label cycles through the
 * steps actually being performed, joined shortly after by shimmer rows shaped
 * like the table that is about to replace them.
 */
export function createThinking(ctx: ThinkingContext) {
  const { pushMessage, updateMessage, removeMessage, trackTimer } = ctx;

  return function startThinking(labels: string[], skeletonRows: number): ThinkingHandle {
    const thinkingId = pushMessage(thinkingMessage(labels[0] ?? ""));
    let skeletonId: string | null = null;

    let index = 0;
    const rotate = trackTimer(
      window.setInterval(() => {
        index = (index + 1) % labels.length;
        updateMessage(thinkingId, (m) => (m.kind === "thinking" ? { ...m, label: labels[index] } : m));
      }, LABEL_ROTATE_MS),
    );

    const skeletonTimer = trackTimer(
      window.setTimeout(() => {
        skeletonId = pushMessage(skeletonMessage(skeletonRows));
      }, SKELETON_DELAY_MS),
    );

    return {
      stop: () => {
        window.clearInterval(rotate);
        window.clearTimeout(skeletonTimer);
        removeMessage(thinkingId);
        if (skeletonId) removeMessage(skeletonId);
      },
    };
  };
}
