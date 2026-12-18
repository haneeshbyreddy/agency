import Link from "next/link";
import type { StageTone } from "@/lib/stages";
import { STAGE_LABEL } from "@/lib/stages";
import { Bubble, StagePill } from "./Bubble";
import styles from "./JobChip.module.css";

export type PeekData = {
  stage: StageTone;
  title: string;
  client: string;
  /** Short lines under the divider: when, and who. */
  lines: string[];
};

export type JobChipData = {
  jobId: string;
  /** lead = solid black, help = dashed, wait = with the client, parked = in the drawer. */
  variant: "lead" | "help" | "wait" | "parked";
  title: string;
  /** The small pill: the stage, or for a waiting job, how long it has waited. */
  tag?: { label: string; stage: StageTone };
  sub: string;
  peek?: PeekData;
};

export function JobChip({ jobId, variant, title, tag, sub, peek }: JobChipData) {
  const label = [title, tag?.label, sub].filter(Boolean).join(", ");
  return (
    <Link href={`/jobs/${jobId}`} className={`${styles.chip} ${styles[variant]}`} aria-label={label}>
      <span className={styles.top}>
        <span className={styles.title}>{title}</span>
        {tag && <StagePill stage={tag.stage}>{tag.label}</StagePill>}
      </span>
      <span className={styles.sub}>{sub}</span>
      {peek && <PeekCard {...peek} />}
    </Link>
  );
}

/** Shown under a chip on hover or keyboard focus. Visual only: the chip's label carries the facts. */
export function PeekCard({ stage, title, client, lines }: PeekData) {
  return (
    <span className={styles.peek} aria-hidden="true">
      <Bubble stage={stage}>{STAGE_LABEL[stage]}</Bubble>
      <span className={styles.peekName}>{title}</span>
      <span className={styles.peekClient}>{client}</span>
      <span className={styles.peekLines}>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
      <span className={styles.peekCta}>Click to open the job</span>
    </span>
  );
}
