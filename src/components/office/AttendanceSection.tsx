import { TextLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { panelClass } from "@/components/Panel";
import type { OfficeData } from "@/lib/office";
import { AttendanceEditor } from "./AttendanceEditor";
import styles from "./office.module.css";

/** How to read the grid: each swatch is a small copy of the day it explains. A striped day is named for the month's working week. */
function GridLegend({ offLabel }: { offLabel: string }) {
  const keys: [string, string, string?][] = [
    ["in", "In"],
    ["leave", "Paid leave", "L"],
    ["half", "Half day"],
    ["absent", "Absent, unpaid", "A"],
    ["off", offLabel],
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
        <TextLink href={`/office?month=${month.prev.key}`} scroll={false}>
          <span aria-hidden="true">← </span>
          {month.prev.name}
        </TextLink>
      )}
      {month.next && (
        <TextLink href={`/office?month=${month.next.key}`} scroll={false}>
          {month.next.name}
          <span aria-hidden="true"> →</span>
        </TextLink>
      )}
    </nav>
  );
}

/**
 * Who came in this month: one row per person with the agency in it, one
 * square per day. Approved leave fills the days ahead too, so it is also the
 * leave calendar. Days off and holidays come from the month's own rules.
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
        {grid.rows.length > 0 && <GridLegend offLabel={grid.offLabel} />}
      </div>
      {grid.rows.length === 0 ? (
        // Only the owner so far, with no salary: nobody's days to keep. Like Home, the legend waits for rows to explain.
        <div className={styles.sectionBody}>
          <EmptyState action={<TextLink href="/settings/people/new">Add someone</TextLink>}>
            Nobody&apos;s days are kept here yet. Once the team is on the list, each Mark in fills the grid.
          </EmptyState>
        </div>
      ) : (
        <>
          {/* A locked month has nothing to press, so on a phone the panel itself is the keyboard's stop, to scroll the days sideways. */}
          <div
            className={`${panelClass} ${styles.gridPanel}`}
            {...(grid.locked ? { tabIndex: 0, role: "region", "aria-label": `Who came in, ${month.label}` } : {})}
          >
            <AttendanceEditor caption={`Who came in, ${month.label}`} days={grid.days} rows={grid.rows} locked={grid.locked} />
          </div>
          <p className={styles.sectionNote}>
            {grid.locked
              ? `${month.name} pay is confirmed, so ${month.name}'s attendance is locked.`
              : `Filled by each person's Mark in. Click a day to correct it. Confirming ${month.name} pay locks the month.`}
            {grid.anyOut && " Empty days are before someone joined or after their last day."}
          </p>
        </>
      )}
    </section>
  );
}
