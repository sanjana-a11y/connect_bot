import type { CartLineItem } from "./cart";
import type { Transaction, Role, DuplicateMerge, ChoiceGroup, TimelineStep } from "./api";

export interface MenuOption {
  label: string;
  onClick: () => void;
}

export type ActionIcon = "list" | "repeat" | "code";

/** A menu option with room to explain itself — used once, for the opening menu, where a bare label isn't enough context yet. */
export interface ActionOption {
  icon: ActionIcon;
  label: string;
  description: string;
  onClick: () => void;
}

export interface SkeletonBar {
  w1: string;
  w2: string;
}

/** An attached bulk-add file, shown as an attachment bubble rather than plain text. */
export type FileUploadStatus = "uploading" | "done" | "error";

export type ChatMessage =
  | { id: string; from: "bot" | "user"; kind: "text"; text: string; streaming?: boolean }
  | {
      id: string;
      from: "user";
      kind: "file";
      fileName: string;
      fileSize: number;
      status: FileUploadStatus;
    }
  | { id: string; from: "bot"; kind: "thinking"; label: string }
  | { id: string; from: "bot"; kind: "skeleton"; bars: SkeletonBar[] }
  | { id: string; from: "bot"; kind: "menu"; options: MenuOption[]; used: boolean }
  | { id: string; from: "bot"; kind: "actions"; options: ActionOption[]; used: boolean }
  | {
      id: string;
      from: "bot";
      kind: "transactions";
      transactions: Transaction[];
      /** Index the stagger animation starts at, so "show more" only animates new rows. */
      animateFrom: number;
      page: number;
      hasMore: boolean;
      loadingMore: boolean;
      onShowMore: () => void;
      onTrack: (docNumber: string) => void;
      onReorder: (docNumber: string) => void;
    }
  | {
      id: string;
      from: "bot";
      kind: "items";
      title: string;
      subtitle: string;
      items: CartLineItem[];
      unmatched: { erpCode: string; reason: string }[];
      choices: ChoiceGroup[];
      duplicates: DuplicateMerge[];
      role: Role;
      confirmLabel: string;
      confirmed: boolean;
      onConfirm: (finalItems: CartLineItem[]) => void;
    }
  | {
      id: string;
      from: "bot";
      kind: "track";
      docNumber: string;
      overallStatus: string;
      timeline: TimelineStep[];
      docNo: number;
    };

let nextId = 0;

export function newMessageId(): string {
  nextId += 1;
  return `msg-${nextId}`;
}

export function textMessage(from: "bot" | "user", text: string): ChatMessage {
  return { id: newMessageId(), from, kind: "text", text };
}

export function fileMessage(file: File): ChatMessage {
  return {
    id: newMessageId(),
    from: "user",
    kind: "file",
    fileName: file.name,
    fileSize: file.size,
    status: "uploading",
  };
}

export function thinkingMessage(label: string): ChatMessage {
  return { id: newMessageId(), from: "bot", kind: "thinking", label };
}

/** Shimmer placeholder rows shown while a list/table is loading. */
export function skeletonMessage(rowCount: number): ChatMessage {
  const bars: SkeletonBar[] = [];
  for (let i = 0; i < rowCount; i++) {
    bars.push({ w1: `${52 + (i % 3) * 12}%`, w2: `${30 + (i % 2) * 14}%` });
  }
  return { id: newMessageId(), from: "bot", kind: "skeleton", bars };
}
