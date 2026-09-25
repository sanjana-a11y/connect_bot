// The exact status enum is still open (PRD §6.2), so statuses are matched by
// keyword rather than by an exhaustive list of literals — an unseen label like
// "Draft PO" or "Confirmed PO" still lands on a sensible tone instead of
// falling through to grey. This only drives colour, never filtering.
export type StatusTone = "neutral" | "pending" | "progress" | "done" | "failed";

export const TONE_COLORS: Record<StatusTone, string> = {
  neutral: "var(--pm-text-muted)",
  pending: "var(--pm-warning)",
  progress: "var(--pm-link)",
  done: "var(--pm-success)",
  failed: "var(--pm-danger)",
};

// Order matters: "Pending approval" must read as pending, not as approved, and
// "Partially delivered" must read as in-progress, not as done — a status
// starting with "partial" would otherwise hit the "deliver" keyword below and
// render identically to a fully completed "Delivered".
export function statusTone(status: string): StatusTone {
  const s = status.toLowerCase();
  if (/cancel|reject|fail|return|hold/.test(s)) return "failed";
  if (/partial/.test(s)) return "progress";
  if (/invoice|deliver|complete|closed|received|fulfil/.test(s)) return "done";
  // "In progress" reads as amber/pending here — actively-being-worked-on but
  // not yet shipped — not blue, which is reserved for actual shipping motion
  // below. "Acknowledged" is deliberately left unmatched: it falls through to
  // neutral grey, the "received, nothing has happened yet" baseline state.
  if (/draft|pending|await|review|submitted|created|scheduled|in progress/.test(s)) return "pending";
  if (/confirm|process|ship|transit|dispatch|approve|open|active/.test(s)) return "progress";
  return "neutral";
}

export function statusColor(status: string): string {
  return TONE_COLORS[statusTone(status)];
}
