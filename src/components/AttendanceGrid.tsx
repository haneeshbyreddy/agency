"use client";

import type { CellKind, GridCell, GridDay, GridRow } from "@/lib/attendance";
import { halves } from "@/lib/numbers";
import { Bubble } from "./Bubble";
import { RiseOnce, riseClass, riseStyle } from "./RiseOnce";
import type { RiseList } from "./Seen";
import styles from "./AttendanceGrid.module.css";

/** What each day shows inside its square. "In" and a day off are read from the fill alone. */
const GLYPH: Record<CellKind, string> = { in: "", half: "½", leave: "L", absent: "A", off: "", holiday: "", out: "", none: "" };

/** A holiday is striped like a day off: both are off for everyone, and neither counts. */
const LOOK: Record<CellKind, string> = { in: "in", half: "half", leave: "leave", absent: "absent", off: "off", holiday: "off", out: "out", none: "none" };

export const cellKey = (row: GridRow, cell: GridCell) => `${row.personId}:${cell.date}`;

type AttendanceGridProps = {
  /** For screen readers: "Who came in, December 2026". */
  caption: string;
  days: GridDay[];
  rows: GridRow[];
  /** Days that can be corrected become buttons and call this. Leave out for a read-only (locked) month. */
  onPick?: (row: GridRow, cell: GridCell, button: HTMLButtonElement) => void;
  /** The day whose menu is open (`cellKey`). */
  picked?: string | null;
  /** Rows rise once per tab visit, under this list's name. */
  rise?: RiseList;
};

/**
 * One row per person, one square per day: in, paid leave, half day, absent
 * (unpaid), a day off or holiday (striped, named in its label), or no mark
 * yet. Days before someone joined or after their last day are left empty.
 * Approved leave fills days ahead too, so this is also the leave calendar.
 * Today's column wears a ring. On a phone the grid scrolls sideways inside
 * its panel, never the page.
 */
export function AttendanceGrid({ caption, days, rows, onPick, picked, rise }: AttendanceGridProps) {
  const body = rows.map((row, i) => (
    <tr key={row.personId} className={rise ? riseClass : undefined} style={rise ? riseStyle(i) : undefined}>
      <th scope="row" className={styles.name}>
        {row.name}
      </th>
      {row.cells.map((cell) => {
        const key = cellKey(row, cell);
        const cls = [styles.cell, styles[LOOK[cell.kind]], cell.today && styles.today, picked === key && styles.picked]
          .filter(Boolean)
          .join(" ");
        return (
          <td key={cell.date} className={styles.day}>
            {onPick && cell.editable ? (
              <button
                type="button"
                className={`${cls} ${styles.pick}`}
                title={cell.label}
                aria-label={`${cell.label}. Change`}
                aria-haspopup="menu"
                aria-expanded={picked === key}
                onClick={(e) => onPick(row, cell, e.currentTarget)}
              >
                <span aria-hidden="true">{GLYPH[cell.kind]}</span>
              </button>
            ) : (
              <span className={cls} title={cell.label}>
                <span aria-hidden="true">{GLYPH[cell.kind]}</span>
                <span className="visually-hidden">{cell.label}</span>
              </span>
            )}
          </td>
        );
      })}
      <td className={styles.sum}>
        <span aria-hidden="true">{row.summaryText}</span>
        <span className="visually-hidden">
          {`In ${halves(row.summary.in)}, leave ${halves(row.summary.leave)}, unpaid ${halves(row.summary.unpaid)}`}
        </span>
      </td>
    </tr>
  ));

  return (
    <table className={styles.grid}>
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <td className={styles.name} />
          {days.map((d) => (
            <th
              key={d.date}
              scope="col"
              title={d.title ?? undefined}
              className={[styles.dayHead, d.today && styles.todayHead].filter(Boolean).join(" ")}
            >
              {d.today && (
                <span className={styles.todayTag}>
                  <Bubble>Today</Bubble>
                </span>
              )}
              {d.day}
            </th>
          ))}
          <th scope="col" className={styles.sumHead}>
            In · leave · unpaid
          </th>
        </tr>
      </thead>
      {rise ? (
        <RiseOnce as="tbody" name={rise}>
          {body}
        </RiseOnce>
      ) : (
        <tbody>{body}</tbody>
      )}
    </table>
  );
}
