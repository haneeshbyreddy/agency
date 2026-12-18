"use client";

import { useState, type KeyboardEvent } from "react";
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
  // One stop for Tab in the whole grid (today's day for the first person, or their first day that can be corrected); arrow keys go from day to day.
  const [held, setHeld] = useState<string | null>(null);
  const editable = (row: GridRow, cell: GridCell) => !!onPick && cell.editable;
  const start =
    rows.flatMap((row) => row.cells.filter((cell) => editable(row, cell) && cell.today).map((cell) => cellKey(row, cell)))[0] ??
    rows.flatMap((row) => row.cells.filter((cell) => editable(row, cell)).map((cell) => cellKey(row, cell)))[0];
  const stop = held && rows.some((row) => row.cells.some((cell) => editable(row, cell) && cellKey(row, cell) === held)) ? held : start;

  function onKeyDown(event: KeyboardEvent<HTMLTableElement>) {
    const at = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-r]");
    if (!at) return;
    const r = Number(at.dataset.r);
    const c = Number(at.dataset.c);
    const day = (row: number, col: number) => event.currentTarget.querySelector<HTMLButtonElement>(`button[data-r="${row}"][data-c="${col}"]`);
    const along = (row: number, from: number, step: number) => {
      for (let col = from; col >= 0 && col < days.length; col += step) {
        const found = day(row, col);
        if (found) return found;
      }
      return null;
    };
    const across = (step: number) => {
      for (let row = r + step; row >= 0 && row < rows.length; row += step) {
        const found = day(row, c) ?? along(row, c, step > 0 ? -1 : 1);
        if (found) return found;
      }
      return null;
    };
    const next =
      event.key === "ArrowRight" ? along(r, c + 1, 1)
      : event.key === "ArrowLeft" ? along(r, c - 1, -1)
      : event.key === "ArrowDown" ? across(1)
      : event.key === "ArrowUp" ? across(-1)
      : event.key === "Home" ? along(r, 0, 1)
      : event.key === "End" ? along(r, days.length - 1, -1)
      : undefined;
    if (next === undefined) return;
    event.preventDefault();
    next?.focus();
  }

  const body = rows.map((row, i) => (
    <tr key={row.personId} className={rise ? riseClass : undefined} style={rise ? riseStyle(i) : undefined}>
      <th scope="row" className={styles.name}>
        {row.name}
      </th>
      {row.cells.map((cell, col) => {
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
                aria-haspopup="dialog"
                aria-expanded={picked === key}
                data-r={i}
                data-c={col}
                tabIndex={key === stop ? 0 : -1}
                onFocus={() => setHeld(key)}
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
    <table className={styles.grid} onKeyDown={onPick ? onKeyDown : undefined}>
      <caption className="visually-hidden">
        {caption}
        {onPick && ". Arrow keys move from day to day; Enter corrects one."}
      </caption>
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
