import type { CSSProperties } from "react";
import { EmptyState } from "@/components/EmptyState";
import { Flip } from "@/components/Flip";
import { Fold } from "@/components/Fold";
import { Panel, PanelLabel } from "@/components/Panel";
import { plural } from "@/lib/dates";
import type { HistoryLine } from "@/lib/job";
import { STAGE_TONE_VAR } from "@/lib/stages";
import styles from "./job.module.css";

/** How many of the latest lines show before the earlier ones fold away. */
const LATEST = 6;

/**
 * Every stage move and every other change, oldest first. A stage move's dot is
 * its stage's pastel; any other change has a plain white dot (stage colours
 * are only for stages). A new line fades in at the bottom while the others
 * move up to make room (Flip).
 */
export function HistoryPanel({ history }: { history: HistoryLine[] }) {
  const earlier = history.slice(0, -LATEST);
  const latest = history.slice(-LATEST);
  // Only the latest lines are measured: lines folded away aren't on screen, and lines never come back out of the fold.
  const line = (h: HistoryLine, flip: boolean) => (
    <li key={h.id} data-flip={flip ? h.id : undefined}>
      <span
        className={h.stage ? styles.dot : `${styles.dot} ${styles.editDot}`}
        style={h.stage ? ({ "--tone": STAGE_TONE_VAR[h.stage] } as CSSProperties) : undefined}
        aria-hidden="true"
      />
      <span className={styles.on}>{h.on}</span>
      <span>{h.words}</span>
    </li>
  );

  return (
    <Panel as="section" padded aria-labelledby="history-title">
      <PanelLabel id="history-title">How it moved</PanelLabel>
      {history.length === 0 ? (
        <EmptyState inline>It hasn&apos;t moved yet.</EmptyState>
      ) : (
        <Flip as="div">
          {earlier.length > 0 && (
            <Fold label={`Show ${plural(earlier.length, "earlier change")}`} className={styles.earlier}>
              <ol className={styles.history}>{earlier.map((h) => line(h, false))}</ol>
            </Fold>
          )}
          <ol className={styles.history}>{latest.map((h) => line(h, true))}</ol>
        </Flip>
      )}
    </Panel>
  );
}
