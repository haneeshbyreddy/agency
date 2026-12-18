import type { CSSProperties } from "react";
import { STAGE_LABEL, STAGE_TONE_VAR, type Stage } from "@/lib/stages";
import styles from "./StageTrack.module.css";

export type TrackStep = {
  stage: Stage;
  /** past = it has been through it, current = where it is, ahead = not yet. */
  state: "past" | "current" | "ahead";
  /** Under the tag: the date, "Now · round 2", or "Not yet". */
  note: string;
};

type StageTrackProps = {
  steps: TrackStep[];
  /** Shown when the client has asked for changes: "Changes asked on 11 Dec sent it back once". */
  loopBack: string | null;
};

/**
 * Brief → Making → With client → Done. Each step keeps its element as the job
 * moves, so its colour crossfades to the new state instead of jumping.
 */
export function StageTrack({ steps, loopBack }: StageTrackProps) {
  return (
    <div className={styles.track}>
      <ol className={styles.steps}>
        {steps.map(({ stage, state, note }) => (
          <li key={stage} className={`${styles.step} ${styles[state]}`} aria-current={state === "current" ? "step" : undefined}>
            <span className={styles.tag} style={{ "--tone": STAGE_TONE_VAR[stage] } as CSSProperties}>
              {state === "past" && (
                <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 6.3 5 8.6 9.6 3.4" />
                </svg>
              )}
              {STAGE_LABEL[stage]}
            </span>
            {note && <span className={styles.note}>{note}</span>}
          </li>
        ))}
      </ol>
      {loopBack && (
        <div className={styles.loop}>
          {/* From With client back to Making: drawn under the two steps it joins. */}
          <svg aria-hidden="true" className={styles.arc} viewBox="0 0 100 30" preserveAspectRatio="none">
            <path d="M100 1 C100 34 0 34 0 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
          </svg>
          <svg aria-hidden="true" className={styles.head} width="12" height="9" viewBox="0 0 12 9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 8 6 1.5 11 8" />
          </svg>
          <p className={styles.caption}>{loopBack}</p>
        </div>
      )}
    </div>
  );
}
