"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { STAGE_LABEL, STAGE_TONE_VAR, type Stage } from "@/lib/stages";
import { fadeIn, popIn, useOnChange } from "./job/Changing";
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

/** "Now · round 2" → ["Now · round ", 2]: the number is drawn on its own so it can pop when it goes up. */
function splitRound(note: string): [string, number] | null {
  const m = /^(.*\bround )(\d+)$/.exec(note);
  return m ? [m[1], Number(m[2])] : null;
}

/**
 * Brief → Making → With client → Done. Each step keeps its element as the job
 * moves, so its colours crossfade to the new state instead of jumping (base);
 * the new current bubble pops from 85%, and so does the round number when it
 * goes up (Motion board: a job changes stage).
 */
export function StageTrack({ steps, loopBack }: StageTrackProps) {
  const list = useRef<HTMLOListElement>(null);
  const loop = useRef<HTMLDivElement>(null);
  const current = steps.find((s) => s.state === "current");
  const round = current ? (splitRound(current.note)?.[1] ?? null) : null;

  useOnChange(current?.stage ?? "", () => popIn(list.current?.querySelector(`.${styles.current} .${styles.tag}`)));

  // The round only shows while the job is with the client; remember the last one seen.
  const lastRound = useRef(round);
  useLayoutEffect(() => {
    const was = lastRound.current;
    if (round === null) return;
    lastRound.current = round;
    if (was !== null && round > was) popIn(list.current?.querySelector(`.${styles.round}`));
  });

  // The first "asked for changes" draws the loop back; later ones rewrite its caption.
  useOnChange(loopBack ?? "", () => fadeIn(loop.current));

  return (
    <div className={styles.track}>
      <ol ref={list} className={styles.steps}>
        {steps.map(({ stage, state, note }) => {
          const split = state === "current" ? splitRound(note) : null;
          return (
            <li key={stage} className={`${styles.step} ${styles[state]}`} aria-current={state === "current" ? "step" : undefined}>
              <span className={styles.tag} style={{ "--tone": STAGE_TONE_VAR[stage] } as CSSProperties}>
                {state === "past" && (
                  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.5 6.3 5 8.6 9.6 3.4" />
                  </svg>
                )}
                {STAGE_LABEL[stage]}
              </span>
              {note && (
                <span className={styles.note}>
                  {split ? (
                    <>
                      {split[0]}
                      <span className={styles.round}>{split[1]}</span>
                    </>
                  ) : (
                    note
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {loopBack && (
        <div ref={loop} className={styles.loop}>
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
