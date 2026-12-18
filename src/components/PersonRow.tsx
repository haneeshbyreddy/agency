import { Avatar } from "./Avatar";
import { Bubble } from "./Bubble";
import { JobChip, type JobChipData } from "./JobChip";
import styles from "./PersonRow.module.css";

export type PersonRowData = {
  id: string;
  name: string;
  title: string;
  initials: string;
  isYou: boolean;
  onLeave: boolean;
  /** Jobs they lead, then jobs they help on, then anything waiting on a client. */
  chips: JobChipData[];
};

/** One row per person on Home. */
export function PersonRow({ person, index }: { person: PersonRowData; index: number }) {
  const { name, title, initials, isYou, onLeave, chips } = person;
  return (
    // Only the first 10 rows stagger, so the list is whole in under a second.
    <li className={styles.row} style={{ ["--i" as string]: Math.min(index, 9) }}>
      <div className={styles.who}>
        <Avatar initials={initials} you={isYou} />
        <div className={styles.names}>
          <div className={styles.name}>{isYou ? `${name} (you)` : name}</div>
          <div className={styles.role}>{title}</div>
        </div>
      </div>
      {chips.length === 0 && !onLeave ? (
        <div className={styles.empty}>Nothing on right now</div>
      ) : (
        <ul className={[styles.jobs, onLeave && styles.away].filter(Boolean).join(" ")} aria-label={`${name}'s jobs`}>
          {onLeave && (
            <li>
              <Bubble className={styles.leaveTag}>On leave today</Bubble>
            </li>
          )}
          {chips.map((chip) => (
            <li key={`${chip.variant}-${chip.jobId}`}>
              <JobChip {...chip} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
