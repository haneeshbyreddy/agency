"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { setAttendance } from "@/app/(app)/office/actions";
import { AttendanceGrid, cellKey } from "@/components/AttendanceGrid";
import { FormError } from "@/components/Field";
import { useJobForm } from "@/components/job/useJobForm";
import { dayName, type CellKind, type GridCell, type GridDay, type GridRow } from "@/lib/attendance";
import styles from "./office.module.css";

type Choice = { value: CellKind | "clear"; label: string };

const CHOICES: Choice[] = [
  { value: "in", label: "In" },
  { value: "half", label: "Half day" },
  { value: "leave", label: "Paid leave" },
  { value: "absent", label: "Absent, unpaid" },
  { value: "clear", label: "Clear" },
];

const GLYPH: Partial<Record<CellKind, string>> = { half: "½", leave: "L", absent: "A" };

type Pick = { row: GridRow; cell: GridCell };

/** Next to the day, below it if there's room, above it if not; never off the screen. */
function place(menu: HTMLElement, anchor: HTMLElement) {
  const a = anchor.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const gap = 8;
  let top = a.bottom + gap;
  if (top + m.height > window.innerHeight - gap && a.top - gap - m.height > gap) top = a.top - gap - m.height;
  const left = Math.min(Math.max(gap, a.left + a.width / 2 - m.width / 2), window.innerWidth - m.width - gap);
  menu.style.top = `${Math.round(top)}px`;
  menu.style.left = `${Math.round(left)}px`;
}

/** The menu's choices for one day. A new day gets a fresh form, so an old error never shows on it. */
function DayMenu({ pick, onDone }: { pick: Pick; onDone: () => void }) {
  const { onSubmit, pending, error, label } = useJobForm(setAttendance, onDone, "press");
  const hintId = useId();
  const { row, cell } = pick;
  // A day filled from approved leave has no mark of its own yet.
  const marked = (cell.kind === "in" || cell.kind === "half" || cell.kind === "leave" || cell.kind === "absent") && !cell.fromRequest;

  return (
    <form onSubmit={onSubmit} aria-busy={pending}>
      <input type="hidden" name="personId" value={row.personId} />
      <input type="hidden" name="date" value={cell.date} />
      {/* The box's name says this already; the title is for the eye. */}
      <p className={styles.menuTitle} aria-hidden="true">
        {row.name} · {dayName(new Date(`${cell.date}T00:00:00Z`))}
      </p>
      {cell.fromRequest && (
        <p id={hintId} className={styles.menuHint}>
          Approved leave. A mark here replaces it for this day.
        </p>
      )}
      <div className={styles.menuChoices} role="group" aria-label="Mark it" aria-describedby={cell.fromRequest ? hintId : undefined}>
        {CHOICES.map((c) => {
          const current = marked && c.value === cell.kind;
          return (
            // The mark it has now reads as pressed. While one is saving the others wait, keeping the keyboard (aria-disabled).
            <button
              key={c.value}
              type="submit"
              name="status"
              value={c.value}
              aria-pressed={current}
              aria-disabled={pending || undefined}
              disabled={c.value === "clear" && !marked}
              className={[styles.choice, current && styles.choiceOn].filter(Boolean).join(" ")}
            >
              {c.value !== "clear" && (
                <span aria-hidden="true" className={`${styles.swatch} ${styles[`sw_${c.value}`]}`}>
                  {GLYPH[c.value]}
                </span>
              )}
              {label(c.label, c.value)}
            </button>
          );
        })}
      </div>
      <FormError>{error}</FormError>
    </form>
  );
}

/**
 * The grid, plus a small menu that opens in place when a day is pressed, to
 * correct it. Escape, a click elsewhere, or a saved change closes it and puts
 * the keyboard back on that day. A locked month has no menu at all.
 */
export function AttendanceEditor({ caption, days, rows, locked }: { caption: string; days: GridDay[]; rows: GridRow[]; locked: boolean }) {
  const [pick, setPick] = useState<Pick | null>(null);
  const anchor = useRef<HTMLButtonElement | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const picked = pick ? cellKey(pick.row, pick.cell) : null;

  function onPick(row: GridRow, cell: GridCell, button: HTMLButtonElement) {
    if (picked === cellKey(row, cell)) {
      menu.current?.hidePopover();
      return;
    }
    anchor.current = button;
    setPick({ row, cell });
  }

  // Open the menu by the picked day and put the keyboard on its current choice.
  useLayoutEffect(() => {
    const el = menu.current;
    if (!picked || !el || !anchor.current) return;
    if (!el.matches(":popover-open")) el.showPopover();
    place(el, anchor.current);
    const first = el.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ?? el.querySelector<HTMLButtonElement>("button:not(:disabled)");
    first?.focus({ preventScroll: true });
  }, [picked]);

  // However it closed, forget the pick; give the keyboard back to the day unless it went somewhere else.
  useEffect(() => {
    const el = menu.current;
    if (!el) return;
    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState !== "closed") return;
      setPick(null);
      const focus = document.activeElement;
      if (anchor.current?.isConnected && (!focus || focus === document.body || el.contains(focus))) {
        anchor.current.focus({ preventScroll: true });
      }
    };
    el.addEventListener("toggle", onToggle);
    return () => el.removeEventListener("toggle", onToggle);
  }, []);

  // The page or the grid scrolled, or the window changed size: the menu follows its day.
  useEffect(() => {
    if (!picked) return;
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (menu.current && anchor.current?.isConnected) place(menu.current, anchor.current);
      });
    };
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [picked]);

  // Arrow keys move through the choices; Tab or Escape leaves the box, back to the day.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...(menu.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const go = (i: number) => {
      event.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (event.key === "ArrowDown") go(at + 1);
    else if (event.key === "ArrowUp") go(at - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(items.length - 1);
    else if (event.key === "Tab") {
      event.preventDefault();
      menu.current?.hidePopover();
    }
  }

  return (
    <>
      <AttendanceGrid caption={caption} days={days} rows={rows} onPick={locked ? undefined : onPick} picked={picked} />
      {/* Rendered even once the month locks, so a menu that was open when the pay was confirmed can say why its change was refused. */}
      <div
        ref={menu}
        popover="auto"
        role="dialog"
        aria-label={pick ? `${pick.row.name}, ${dayName(new Date(`${pick.cell.date}T00:00:00Z`))}` : "Correct a day"}
        className={styles.menu}
        onKeyDown={onKeyDown}
      >
        {pick && <DayMenu key={picked} pick={pick} onDone={() => menu.current?.hidePopover()} />}
      </div>
    </>
  );
}
