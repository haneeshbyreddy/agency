import Link from "next/link";
import { panelClass } from "@/components/Panel";
import type { OfficeData } from "@/lib/office";
import { AttendanceEditor } from "./AttendanceEditor";
import styles from "./office.module.css";

/** How to read the grid: each swatch is a small copy of the day it explains. */
function GridLegend() {
  const keys: [string, string, string?][] = [
    ["in", "In"],
    ["leave", "Paid leave", "L"],
    ["half", "Half day"],
    ["absent", "Absent, unpaid", "A"],
    ["sunday", "Sunday"],
    ["none", "No mark yet"],
  ];
  return (
    <div className={styles.legend} role="note" aria-label="How to read the grid">
      {keys.map(([kind, label, glyph]) => (
        <span key={kind} className={styles.key}>
          <span aria-hidden="true" className={`${styles.swatch} ${styles[`sw_${kind}`]}`}>
            {glyph}
          </span>
          {label}
        </span>
      ))}
    </div>
  );
}

/** Quiet links to the month before and after. The page keeps its place. */
function MonthNav({ month }: { month: OfficeData["month"] }) {
  if (!month.prev && !month.next) return null;
  return (
    <nav aria-label="Other months" className={styles.monthNav}>
      {month.prev && (
        <Link href={`/office?month=${month.prev.key}`} scroll={false} className={styles.monthLink}>
          <span aria-hidden="true">← </span>
          {month.prev.name}
        </Link>
      )}
      {month.next && (
        <Link href={`/office?month=${month.next.key}`} scroll={false} className={styles.monthLink}>
          {month.next.name}
          <span aria-hidden="true"> →</span>
        </Link>
      )}
    </nav>
  );
}

/**
 * Who came in this month: one row per person on the team, one square per day.
 * Approved leave fills the days ahead too, so it is also the leave calendar.
 */
export function AttendanceSection({ month, grid }: { month: OfficeData["month"]; grid: OfficeData["grid"] }) {
  return (
    <section aria-labelledby="who-title" className={styles.section}>
      <div className={styles.sectionHead}>
        <div className={styles.titleGroup}>
          <h2 id="who-title" className={styles.sectionTitle}>
            Who came in
          </h2>
          <MonthNav month={month} />
        </div>
        <GridLegend />
      </div>
      <div className={`${panelClass} ${styles.gridPanel}`}>
        <AttendanceEditor caption={`Who came in, ${month.label}`} days={grid.days} rows={grid.rows} locked={grid.locked} />
      </div>
      <p className={styles.sectionNote}>
        {grid.locked
          ? `${month.name} pay is confirmed, so ${month.name}'s attendance is locked.`
          : `Filled by each person's Mark in. Click a day to correct it. Confirming ${month.name} pay locks the month.`}
      </p>
    </section>
  );
}
