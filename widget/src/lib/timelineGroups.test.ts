import { describe, expect, it } from "vitest";
import { groupTimelineSteps, stageColor, overallStatusColor } from "./timelineGroups";

function step(overrides: Partial<Parameters<typeof groupTimelineSteps>[0][number]> = {}) {
  return {
    date: "2026-09-07",
    status: "Dispatched",
    quantity: 10,
    itemName: "Box File",
    erpCode: "ERP-1",
    image: [],
    ...overrides,
  };
}

describe("groupTimelineSteps", () => {
  it("groups steps sharing the same status into one bucket", () => {
    const groups = groupTimelineSteps([
      step({ itemName: "Box File" }),
      step({ itemName: "Marker" }),
      step({ status: "Delivered", itemName: "Helmet" }),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups.find((g) => g.status === "Dispatched")?.items).toHaveLength(2);
    expect(groups.find((g) => g.status === "Delivered")?.items).toHaveLength(1);
  });

  it("orders groups by earliest date, not by insertion order", () => {
    const groups = groupTimelineSteps([
      step({ status: "Delivered", date: "2026-09-12" }),
      step({ status: "Acknowledged", date: "2026-09-01" }),
      step({ status: "Dispatched", date: "2026-09-07" }),
    ]);
    expect(groups.map((g) => g.status)).toEqual(["Acknowledged", "Dispatched", "Delivered"]);
  });

  it("puts a status whose items have no date last, rather than first", () => {
    const groups = groupTimelineSteps([
      step({ status: "Draft", date: null }),
      step({ status: "Dispatched", date: "2026-09-07" }),
    ]);
    expect(groups.map((g) => g.status)).toEqual(["Dispatched", "Draft"]);
  });

  it("does not invent a fixed stage taxonomy — an unrecognized status still gets its own group", () => {
    const groups = groupTimelineSteps([step({ status: "Some Future Status Nobody Has Seen Yet" })]);
    expect(groups).toHaveLength(1);
    expect(groups[0].status).toBe("Some Future Status Nobody Has Seen Yet");
  });

  it("returns an empty list for no steps", () => {
    expect(groupTimelineSteps([])).toEqual([]);
  });

  it("exposes the group's earliest date for the stage-header date", () => {
    const groups = groupTimelineSteps([
      step({ status: "Dispatched", date: "2026-09-12" }),
      step({ status: "Dispatched", date: "2026-09-07" }),
    ]);
    expect(groups[0].date).toBe("2026-09-07");
  });

  it("uses null as the stage date when none of its items have one", () => {
    const groups = groupTimelineSteps([step({ status: "Draft", date: null })]);
    expect(groups[0].date).toBeNull();
  });
});

describe("stageColor", () => {
  it("matches the approved design's exact palette per stage", () => {
    expect(stageColor("Acknowledged")).toBe("#737373");
    expect(stageColor("In progress")).toBe("#8A6D00");
    expect(stageColor("Partially dispatched")).toBe("#B45F1F");
    expect(stageColor("Dispatched")).toBe("#1E8E5A");
    expect(stageColor("Delivered")).toBe("#146C46");
  });

  it("falls back to the neutral/acknowledged color for an unrecognized status", () => {
    expect(stageColor("Some new status")).toBe("#737373");
  });
});

describe("overallStatusColor", () => {
  it("matches the approved design's overall badge palette", () => {
    expect(overallStatusColor("confirmed PO")).toBe("#2C4BD4");
    expect(overallStatusColor("Partially delivered")).toBe("#2C4BD4");
    expect(overallStatusColor("Delivered")).toBe("#1E8E5A");
    expect(overallStatusColor("In progress")).toBe("#8A6D00");
  });
});

