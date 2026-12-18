import { Avatar } from "@/components/Avatar";
import type { ClosedLine } from "@/lib/people";
import { ReopenButton } from "./ReopenButton";
import styles from "./people.module.css";

/**
 * Logins an owner closed, folded away at the bottom like Parked on Home.
 * Nobody is deleted: their work and pay history stay, and Reopen login lets
 * them back in.
 */
export function ClosedLogins({ lines }: { lines: ClosedLine[] }) {
  if (lines.length === 0) return null;
  return (
    <details className={styles.drawer}>
      <summary className={styles.summary}>
        Closed logins ({lines.length})<span className={styles.summaryHint}>their work and pay history stay</span>
      </summary>
      <ul className={styles.closedList}>
        {lines.map((line) => (
          <li key={line.id} className={styles.closedLine}>
            <span className={styles.closedWho}>
              <Avatar initials={line.initials} helper />
              <span>
                <span className={styles.closedName}>{line.name}</span> <span className={styles.soft}>· {line.detail}</span>
              </span>
            </span>
            <ReopenButton personId={line.id} name={line.name} />
          </li>
        ))}
      </ul>
    </details>
  );
}
