import { beforeEach, describe, expect, it } from "vitest";
import { clearHistory, loadHistory, saveHistory, toStoredMessages, MAX_STORED_MESSAGES } from "./chatHistory";
import { textMessage } from "./messages";

const identity = { userId: 1, companyId: 2, branchId: 3 };

beforeEach(() => localStorage.clear());

describe("chat history", () => {
  it("round-trips a transcript", () => {
    saveHistory(identity, [{ from: "user", text: "hi" }]);
    expect(loadHistory(identity)).toEqual([{ from: "user", text: "hi" }]);
  });

  it("isolates transcripts by user and role", () => {
    saveHistory(identity, [{ from: "user", text: "hi" }]);
    expect(loadHistory({ ...identity, branchId: 4 })).toEqual([]);
    expect(loadHistory({ ...identity, userId: 9 })).toEqual([]);
  });

  it("drops history older than a week", () => {
    saveHistory(identity, [{ from: "user", text: "old" }], 0);
    expect(loadHistory(identity, 8 * 24 * 60 * 60 * 1000)).toEqual([]);
    expect(localStorage.length).toBe(0);
  });

  it("survives corrupt stored data", () => {
    localStorage.setItem("connectchatbot:history:v1:1:2:3", "{nope");
    expect(loadHistory(identity)).toEqual([]);
  });

  it("clears on request", () => {
    saveHistory(identity, [{ from: "bot", text: "x" }]);
    clearHistory(identity);
    expect(loadHistory(identity)).toEqual([]);
  });

  it("keeps only finished text messages, capped to the newest", () => {
    const many = Array.from({ length: MAX_STORED_MESSAGES + 5 }, (_, i) => textMessage("user", `m${i}`));
    const streaming = { ...textMessage("bot", "typing"), streaming: true } as ReturnType<typeof textMessage>;
    const stored = toStoredMessages([...many, streaming]);
    expect(stored).toHaveLength(MAX_STORED_MESSAGES);
    expect(stored[stored.length - 1].text).toBe(`m${MAX_STORED_MESSAGES + 4}`);
  });
});
