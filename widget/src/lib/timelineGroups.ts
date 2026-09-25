import type { TimelineStep } from "./api";

export interface TimelineGroup {
  status: string;
  color: string;
  /** Earliest date among the group's items — the approved design shows one representative date per stage, not one per item. */
  date: string | null;
  items: TimelineStep[];
}

/**
 * Groups flat schedule steps by their real status string for the stage-card
 * layout (Acknowledged / Dispatched / Delivered, etc.) — deliberately not a
 * fixed 5-stage taxonomy, since po-schedules is only confirmed live to return
 * "Dispatched"; other values are plausible but unverified, and hard-coding a
 * designer's placeholder vocabulary risks a status that never matches any
 * bucket and silently vanishes.
 *
 * Groups are ordered by their earliest date rather than a guessed stage rank
 * — earlier-dated activity did happen first in the PO's life, so this reads
 * as a sensible top-to-bottom progression without asserting semantics the
 * data hasn't confirmed.
 */
export function groupTimelineSteps(steps: TimelineStep[]): TimelineGroup[] {
  const byStatus = new Map<string, TimelineStep[]>();
  for (const step of steps) {
    const list = byStatus.get(step.status);
    if (list) list.push(step);
    else byStatus.set(step.status, [step]);
  }

  const earliestOf = (items: TimelineStep[]): string | null => {
    const dates = items.map((item) => item.date).filter((d): d is string => d !== null);
    return dates.length > 0 ? dates.reduce((min, d) => (d < min ? d : min)) : null;
  };

  const groups: TimelineGroup[] = [...byStatus.entries()].map(([status, items]) => ({
    status,
    color: stageColor(status),
    date: earliestOf(items),
    items,
  }));

  return groups.sort((a, b) => (a.date ?? "￿").localeCompare(b.date ?? "￿"));
}

// This exact 5-color palette is the approved design's own STAGE_META/
// OVERALL_META, not the app's shared statusTone system — that system stays
// generic (blue for anything shipping-shaped) because the PRD's status enum
// is still unconfirmed elsewhere; here the design gave an explicit, final
// palette to match exactly. Best-effort keyword match, since po-schedules is
// only confirmed live to return "Dispatched" — an unmatched status still
// falls back to the design's own "acknowledged" neutral grey rather than
// inventing a color.
const STAGE_COLOR_RULES: { pattern: RegExp; color: string }[] = [
  { pattern: /partial.*dispatch|dispatch.*partial/i, color: "#B45F1F" },
  { pattern: /deliver/i, color: "#146C46" },
  { pattern: /dispatch/i, color: "#1E8E5A" },
  { pattern: /progress/i, color: "#8A6D00" },
];

export function stageColor(status: string): string {
  return STAGE_COLOR_RULES.find((rule) => rule.pattern.test(status))?.color ?? "#737373";
}

export function overallStatusColor(status: string): string {
  const s = status.toLowerCase();
  if (/deliver/.test(s) && !/partial/.test(s)) return "#1E8E5A";
  if (/confirm|partial/.test(s)) return "#2C4BD4";
  if (/draft|pending|await|progress|scheduled/.test(s)) return "#8A6D00";
  return "#737373";
}
