import { HeightTween } from "@/components/HeightTween";
import { Panel, PanelLabel } from "@/components/Panel";
import { StageTrack } from "@/components/StageTrack";
import { Sticker } from "@/components/Sticker";
import type { JobData } from "@/lib/job";
import { FadeOnChange } from "./Changing";
import { ParkForm } from "./ParkForm";
import { StageMoves } from "./StageMoves";
import styles from "./job.module.css";

/**
 * Where the job is, and the one thing to do next. After a move the track's
 * colours crossfade and its new bubble pops (StageTrack); the sentence and
 * buttons fade to the next ones while the panel eases to its new height, so
 * nothing under it jumps.
 */
export function StagePanel({ job }: { job: JobData }) {
  const { text, moves, hint } = job.next;
  const waiting = job.stage === "with_client" && !job.parked;
  const where = `${job.stage}${job.parked ? ":parked" : ""}`;
  return (
    <Panel as="section" padded aria-labelledby="stage-title">
      {waiting && <Sticker name="hourglass" tilt={12} className={styles.corner} style={{ right: -10, top: -28 }} />}
      <PanelLabel id="stage-title">Stage</PanelLabel>
      <HeightTween value={where}>
        <StageTrack steps={job.track.steps} loopBack={job.track.loopBack} />

        <FadeOnChange value={where}>
          <div className={styles.next}>
            <p className={styles.nextText} aria-live="polite">
              {text.before}
              {text.strong && <b>{text.strong}</b>}
              {text.after}
            </p>
            {job.parked ? <ParkForm jobId={job.id} park={false} /> : <StageMoves jobId={job.id} from={job.stage} moves={moves} />}
          </div>
          {hint && <p className={styles.hint}>{hint}</p>}
        </FadeOnChange>
      </HeightTween>
    </Panel>
  );
}
