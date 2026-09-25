import { useState } from "preact/hooks";
import type { TimelineStep } from "../lib/api";
import { groupTimelineSteps, overallStatusColor } from "../lib/timelineGroups";
import { poTrackingUrl } from "../lib/siteLinks";
import { ItemThumb } from "./ItemThumb";

interface TimelineProps {
  docNumber: string;
  overallStatus: string;
  timeline: TimelineStep[];
  docNo: number;
}

function formatDate(date: string | null): string {
  if (!date) return "Date not set";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** Item-level dispatch/delivery status for one PO, grouped by stage — pushed as its own message so it doesn't get lost inside the PO list. */
export function Timeline({ docNumber, overallStatus, timeline, docNo }: TimelineProps) {
  const groups = groupTimelineSteps(timeline);
  // Collapsed by default, per the approved design — a stage opens on demand
  // rather than dumping every line item on screen at once.
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const toggle = (status: string) => setExpanded((prev) => ({ ...prev, [status]: !prev[status] }));

  return (
    <div class="pm-card pm-timeline-card">
      <div class="pm-card-head">
        <span class="pm-card-title">PO {docNumber}</span>
        <span class="pm-card-subtitle" style={{ color: overallStatusColor(overallStatus) }}>
          {overallStatus}
        </span>
      </div>

      {groups.length === 0 ? (
        <div class="pm-empty">No dispatch has been scheduled for this PO yet.</div>
      ) : (
        <div class="pm-stages">
          {groups.map((group) => {
            const isOpen = !!expanded[group.status];
            const thumbs = group.items.slice(0, 3);
            const overflow = group.items.length - thumbs.length;

            return (
              <div key={group.status} class="pm-stage">
                <button type="button" class="pm-stage-head" onClick={() => toggle(group.status)}>
                  <span class="pm-stage-dot" style={{ background: group.color }} />
                  <span class="pm-stage-label" style={{ color: group.color }}>
                    {group.status}
                  </span>
                  <span class="pm-stage-date">· {formatDate(group.date)}</span>
                  <span class={`pm-stage-chevron${isOpen ? " pm-stage-chevron--open" : ""}`} aria-hidden="true">
                    ▾
                  </span>
                </button>

                {isOpen ? (
                  <div class="pm-stage-items">
                    {group.items.map((item, i) => (
                      <div key={`${item.itemName}-${item.erpCode}-${item.date}-${i}`} class="pm-stage-item">
                        <span class="pm-stage-avatar">
                          <ItemThumb image={item.image} erpCode={item.erpCode ?? ""} />
                        </span>
                        <span class="pm-stage-item-text">
                          <span class="pm-stage-item-name">{item.itemName || item.erpCode || "Item"}</span>
                          <span class="pm-stage-item-meta">
                            {item.quantity} unit{item.quantity === 1 ? "" : "s"}
                            {item.itemName && item.erpCode ? ` · ${item.erpCode}` : ""}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <button type="button" class="pm-stage-thumbs" onClick={() => toggle(group.status)}>
                    {thumbs.map((item, i) => (
                      <span key={i} class="pm-stage-thumb">
                        <ItemThumb image={item.image} erpCode={item.erpCode ?? ""} />
                      </span>
                    ))}
                    {overflow > 0 && <span class="pm-stage-thumb pm-stage-thumb--overflow">+{overflow}</span>}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <a class="pm-txn-detail-link pm-timeline-link" href={poTrackingUrl(docNo)} target="_blank" rel="noopener noreferrer">
        View full details ↗
      </a>
    </div>
  );
}
