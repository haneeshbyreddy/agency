import { Avatar } from "./Avatar";
import { Bubble } from "./Bubble";
import { JobChip, type JobChipData } from "./JobChip";
import styles from "./PersonRow.module.css";
import { riseClass, riseStyle } from "./rise";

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

/**
 * Who a chip belongs to, for FLIP (Motion board: "Chip moves"). The lead's chip
 * is keyed by the job alone, so when the job gets a new lead it slides from the
 * old lead's row to the new one; a helper's chip is keyed by job and person.
 * A chip that changes stage keeps its key and slides to its new place in the row.
 */
const chipKey = (chip: JobChipData, personId: string) =>
  chip.leads ? `job:${chip.jobId}` : `job:${chip.jobId}:${personId}`;

/** One row per person on Home. */
export function PersonRow({ person, index }: { person: PersonRowData; index: number }) {
  const { id, name, title, initials, isYou, onLeave, chips } = person;
  return (
    // Rises once per visit with every other list (RiseOnce, name "home").
    <li className={`${styles.row} ${riseClass}`} style={riseStyle(index)}>
      {/* The name slides with the chips when a row above grows or shrinks. */}
      <div className={styles.who} data-flip={`who:${id}`}>
        <Avatar initials={initials} you={isYou} />
        <div className={styles.names}>
          <div className={styles.name}>{isYou ? `${name} (you)` : name}</div>
          <div className={styles.role}>{title}</div>
        </div>
      </div>
      {chips.length === 0 && !onLeave ? (
        <div className={styles.empty} data-flip={`free:${id}`}>
          Nothing on right now
        </div>
      ) : (
        <ul className={[styles.jobs, onLeave && styles.away].filter(Boolean).join(" ")} aria-label={`${name}'s jobs`}>
          {onLeave && (
            <li data-flip={`leave:${id}`}>
              <Bubble className={styles.leaveTag}>On leave today</Bubble>
            </li>
          )}
          {chips.map((chip) => {
            const key = chipKey(chip, id);
            return (
              <li key={key} data-flip={key}>
                <JobChip {...chip} away={onLeave} />
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
