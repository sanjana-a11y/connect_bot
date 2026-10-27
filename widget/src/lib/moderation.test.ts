import { describe, expect, it } from "vitest";
import { containsAbuse, maskAbuse } from "./moderation";

describe("moderation", () => {
  it("flags plain and obfuscated abuse", () => {
    expect(containsAbuse("you are an asshole")).toBe(true);
    expect(containsAbuse("you are an a$$hole")).toBe(true);
  });

  it("lets ordinary ordering language through", () => {
    for (const text of ["track my PO status", "reorder PO-1042 again", "Scunthorpe branch", "ERP-1001, 20"]) {
      expect(containsAbuse(text)).toBe(false);
    }
  });

  it("masks only the abusive word", () => {
    expect(maskAbuse("this is shit, track my PO")).toBe("this is ****, track my PO");
  });
});
