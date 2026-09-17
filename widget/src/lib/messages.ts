import type { CartLineItem } from "./cart";
import type { Transaction } from "./api";

export type ChatMessage =
  | { id: string; from: "bot" | "user"; kind: "text"; text: string }
  | { id: string; from: "bot"; kind: "transactions"; transactions: Transaction[] }
  | {
      id: string;
      from: "bot";
      kind: "items";
      items: CartLineItem[];
      unmatched: { erpCode: string; reason: string }[];
      onConfirm: () => void;
      confirmed: boolean;
    }
  | { id: string; from: "bot"; kind: "view-cart"; onViewCart: () => void };

let nextId = 0;

export function newMessageId(): string {
  nextId += 1;
  return `msg-${nextId}`;
}

export function textMessage(from: "bot" | "user", text: string): ChatMessage {
  return { id: newMessageId(), from, kind: "text", text };
}
