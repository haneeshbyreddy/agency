import { Bubble } from "@/components/Bubble";
import { STAGE_LABEL, type Stage } from "@/lib/stages";
import styles from "./home.module.css";

// Only what can appear in the rows below. Done jobs leave Home, and a job
// with its client is the blue chip, so those two need no bubble here.
const ROW_STAGES: Stage[] = ["brief", "making"];

/** How to read the rows: the three kinds of chip, then the stage colours. */
export function WhoLegend() {
  return (
    <div className={styles.legend} role="note" aria-label="How to read the rows">
      <span className={styles.key}>
        <span className={`${styles.swatch} ${styles.swLead}`} />
        Leads it
      </span>
      <span className={styles.key}>
        <span className={`${styles.swatch} ${styles.swHelp}`} />
        Helping
      </span>
      <span className={styles.key}>
        <span className={`${styles.swatch} ${styles.swWait}`} />
        With the client
      </span>
      <span className={styles.stages}>
        {ROW_STAGES.map((stage) => (
          <Bubble key={stage} stage={stage}>
            {STAGE_LABEL[stage]}
          </Bubble>
        ))}
      </span>
    </div>
  );
}
