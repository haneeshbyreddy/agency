import { Panel, PanelLabel } from "@/components/Panel";
import { StageTrack } from "@/components/StageTrack";
import { Sticker } from "@/components/Sticker";
import type { JobData } from "@/lib/job";
import { ParkForm } from "./ParkForm";
import { StageMoves } from "./StageMoves";
import styles from "./job.module.css";

/** Where the job is, and the one thing to do next. */
export function StagePanel({ job }: { job: JobData }) {
  const { text, moves, hint } = job.next;
  const waiting = job.stage === "with_client" && !job.parked;
  return (
    <Panel as="section" padded aria-labelledby="stage-title">
      {waiting && <Sticker name="hourglass" tilt={12} className={styles.corner} style={{ right: -10, top: -28 }} />}
      <PanelLabel id="stage-title">Stage</PanelLabel>
      <StageTrack steps={job.track.steps} loopBack={job.track.loopBack} />

      <div className={styles.next}>
        <p className={styles.nextText}>
          {text.before}
          {text.strong && <b>{text.strong}</b>}
          {text.after}
        </p>
        {job.parked ? <ParkForm jobId={job.id} park={false} /> : <StageMoves jobId={job.id} from={job.stage} moves={moves} />}
      </div>
      {hint && <p className={styles.hint}>{hint}</p>}
    </Panel>
  );
}
