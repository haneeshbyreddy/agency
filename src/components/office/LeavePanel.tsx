"use client";

import { useEffect, useRef } from "react";
import { answerLeave } from "@/app/(app)/office/actions";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { FormError } from "@/components/Field";
import { Flip } from "@/components/Flip";
import { HeightTween } from "@/components/HeightTween";
import { PanelLabel, panelClass } from "@/components/Panel";
import { Sticker } from "@/components/Sticker";
import { useJobForm } from "@/components/job/useJobForm";
import type { LeaveAhead, LeaveAsk } from "@/lib/office";
import styles from "./office.module.css";

/** One request: who, when, why, the line that helps decide, and the two answers. */
function Ask({ ask }: { ask: LeaveAsk }) {
  const { onSubmit, pending, error, label } = useJobForm(answerLeave, undefined, "press");
  return (
    // While the answer is on its way the request fades out; when the page
    // refreshes it is gone and the rest slide up to close the gap.
    <li data-flip={`ask-${ask.id}`} className={[styles.ask, pending && styles.leaving].filter(Boolean).join(" ")}>
      <div className={styles.askWho}>
        <Avatar initials={ask.initials} size="lg" />
        <span className={styles.askLines}>
          <span className={styles.askName}>{ask.asks}</span>
          <span className={styles.askDetail}>{ask.detail}</span>
        </span>
      </div>
      <p className={styles.askHelp}>{ask.help}</p>
      <form onSubmit={onSubmit} className={styles.askActions} aria-busy={pending}>
        <input type="hidden" name="id" value={ask.id} />
        <Button type="submit" name="answer" value="approved" variant="primary" inactive={pending}>
          {label("Approve", "approved")}
        </Button>
        <Button type="submit" name="answer" value="declined" inactive={pending}>
          {label("Decline", "declined")}
        </Button>
      </form>
      {error && (
        <div className={styles.askError}>
          <FormError>{error}</FormError>
        </div>
      )}
    </li>
  );
}

/**
 * Leave requests waiting for the owner, then the approved leave coming up.
 * The envelope means a request, so it is only here while one is waiting.
 */
export function LeavePanel({ requests, comingUp }: { requests: LeaveAsk[]; comingUp: LeaveAhead[] }) {
  const panel = useRef<HTMLElement>(null);
  const count = requests.length;
  const before = useRef(count);

  // An answered request takes its buttons with it: keep the keyboard in this panel.
  useEffect(() => {
    const fewer = count < before.current;
    before.current = count;
    if (fewer && (!document.activeElement || document.activeElement === document.body)) panel.current?.focus({ preventScroll: true });
  }, [count]);

  return (
    <section id="leave" ref={panel} tabIndex={-1} aria-labelledby="leave-title" className={`${panelClass} ${styles.padded} ${styles.leavePanel}`}>
      {count > 0 && <Sticker name="envelope" tilt={-9} className={styles.corner} style={{ right: -12, top: -22 }} />}
      <PanelLabel id="leave-title">{count === 1 ? "Leave request" : "Leave requests"}</PanelLabel>

      {/* An answered request fades out; then the rest slide up and the panel eases to its new height, so nothing below jumps. */}
      <HeightTween value={[...requests.map((r) => r.id), "|", ...comingUp.map((l) => l.id)].join(" ")}>
        <Flip as="div" className={styles.leaveBody}>
          {count === 0 ? (
            <div data-flip="none" className={styles.leaveNone}>
              <EmptyState bare>No leave requests waiting.</EmptyState>
            </div>
          ) : (
            <ul className={styles.asks} aria-live="polite" aria-relevant="removals">
              {requests.map((r) => (
                <Ask key={r.id} ask={r} />
              ))}
            </ul>
          )}

          <p data-flip="note" className={styles.leaveNote}>
            Approved leave fills the grid below and shows on Home as &ldquo;On leave today&rdquo;.
          </p>

          <h3 data-flip="ahead" className={styles.subLabel}>
            Coming up
          </h3>
          {comingUp.length === 0 ? (
            <div data-flip="ahead-none">
              <EmptyState inline>No approved leave coming up.</EmptyState>
            </div>
          ) : (
            <ul className={styles.ahead}>
              {comingUp.map((l) => (
                <li key={l.id} data-flip={`ahead-${l.id}`} className={styles.aheadRow}>
                  <span className={styles.aheadName}>{l.name}</span>
                  <span className={styles.aheadWhen}>{l.when}</span>
                  {l.reason && <span className={styles.aheadWhy}>{l.reason}</span>}
                </li>
              ))}
            </ul>
          )}
        </Flip>
      </HeightTween>
    </section>
  );
}
