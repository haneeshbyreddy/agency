import type { CSSProperties } from "react";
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
 * are only for stages).
 */
export function HistoryPanel({ history }: { history: HistoryLine[] }) {
  const earlier = history.slice(0, -LATEST);
  const latest = history.slice(-LATEST);
  const line = (h: HistoryLine) => (
    <li key={h.id}>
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
        <p className={styles.quiet}>It hasn&apos;t moved yet.</p>
      ) : (
        <>
          {earlier.length > 0 && (
            <details className={styles.earlier}>
              <summary className={styles.olderSummary}>Show {plural(earlier.length, "earlier change")}</summary>
              <ol className={styles.history}>{earlier.map(line)}</ol>
            </details>
          )}
          <ol className={styles.history}>{latest.map(line)}</ol>
        </>
      )}
    </Panel>
  );
}
