import { JobChip, type JobChipData } from "./JobChip";
import styles from "./ParkedDrawer.module.css";

/** Jobs on hold, out of everyone's rows. Closed by default. */
export function ParkedDrawer({ jobs }: { jobs: JobChipData[] }) {
  if (jobs.length === 0) return null;
  return (
    <details className={styles.drawer}>
      <summary className={styles.summary}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={styles.hint}>
          <path d="M21 11.5 12.6 19.9a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8" />
        </svg>
        Parked ({jobs.length})<span className={styles.hint}>on hold, out of everyone&apos;s rows</span>
      </summary>
      <ul className={styles.chips}>
        {jobs.map((job) => (
          <li key={job.jobId}>
            <JobChip {...job} />
          </li>
        ))}
      </ul>
    </details>
  );
}
