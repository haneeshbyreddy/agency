import type { CSSProperties } from "react";
import { Panel, PanelLabel } from "@/components/Panel";
import type { JobData } from "@/lib/job";
import { STAGE_TONE_VAR } from "@/lib/stages";
import styles from "./job.module.css";

/** Every stage move, oldest first, read straight from the StageEvents. */
export function HistoryPanel({ history }: { history: JobData["history"] }) {
  return (
    <Panel as="section" padded aria-labelledby="history-title">
      <PanelLabel id="history-title">How it moved</PanelLabel>
      {history.length === 0 ? (
        <p className={styles.quiet}>It hasn&apos;t moved yet.</p>
      ) : (
        <ol className={styles.history}>
          {history.map((h) => (
            <li key={h.id}>
              <span className={styles.dot} style={{ "--tone": STAGE_TONE_VAR[h.stage] } as CSSProperties} aria-hidden="true" />
              <span className={styles.on}>{h.on}</span>
              <span>{h.words}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
