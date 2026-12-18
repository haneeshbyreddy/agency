"use client";

import { useEffect, useRef, useState } from "react";
import { Button, LinkButton } from "@/components/Button";
import { DataTable, tableStyles } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { Field, fieldStyles, FormError } from "@/components/Field";
import { fieldProblem, Segmented, useSave } from "@/components/form";
import { Flip } from "@/components/Flip";
import { HeightTween } from "@/components/HeightTween";
import { STUCK_WORDS } from "@/components/job/useJobForm";
import { Panel, PanelLabel } from "@/components/Panel";
import { addHoliday, removeHoliday } from "@/app/(app)/settings/agency/actions";
import styles from "./agency.module.css";

export type HolidayRow = {
  id: string;
  /** "2027-01-26" */
  date: string;
  /** "26 Jan" */
  day: string;
  name: string;
  /** Its month's pay is confirmed: it can't be taken off. */
  settled: boolean;
};

type Props = {
  /** This year and next, each with its holidays in date order. */
  years: { year: number; holidays: HolidayRow[] }[];
  /** The year it opens on. */
  year: number;
};

/**
 * Days off for everyone, a year at a time. Adding or removing one is logged
 * with who did it; a holiday in a month whose pay is settled stays put. A new
 * holiday fades in where it lands, and one taken off closes its gap.
 */
export function HolidaysPanel({ years, year: startYear }: Props) {
  const [year, setYear] = useState(startYear);
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const adding = useSave();
  const taking = useSave();
  const dateRef = useRef<HTMLInputElement>(null);
  const shown = years.find((y) => y.year === year) ?? years[0];

  function add() {
    const sent = { date, name };
    adding.run(
      () => addHoliday(sent),
      () => {
        setDate("");
        setName("");
        dateRef.current?.focus();
      },
    );
  }

  // A holiday taken off takes its Remove with it: the keyboard goes to the next one (or the last), else to the date field.
  const refocus = useRef<{ id: string; index: number } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const was = refocus.current;
    if (!was || shown.holidays.some((h) => h.id === was.id)) return;
    refocus.current = null;
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>("button") ?? [];
    (buttons[Math.min(was.index, buttons.length - 1)] ?? dateRef.current)?.focus({ preventScroll: true });
  }, [shown.holidays]);

  function remove(row: HolidayRow, button: HTMLButtonElement) {
    if (document.activeElement === button) {
      const index = [...(list.current?.querySelectorAll("button") ?? [])].indexOf(button);
      refocus.current = { id: row.id, index: Math.max(0, index) };
    }
    setRemoving(row.id);
    taking.run(
      () => removeHoliday({ id: row.id }),
      () => setRemoving(null),
    );
  }

  const busy = adding.state.kind === "saving";
  const removeProblem = taking.state.kind === "refused" ? taking.state.problem : taking.state.kind === "stuck" ? STUCK_WORDS.press : null;
  const addProblem = adding.state.kind === "refused" && !adding.state.field ? adding.state.problem : adding.state.kind === "stuck" ? STUCK_WORDS.typed : null;

  return (
    <Panel as="section" padded aria-labelledby="agency-holidays">
      <div className={styles.holidayHead}>
        <PanelLabel id="agency-holidays">Holidays in {shown.year}</PanelLabel>
        <Segmented
          name="holidayYear"
          legend="Which year"
          options={years.map((y) => ({ value: String(y.year), label: String(y.year) }))}
          value={String(shown.year)}
          onChange={(v) => {
            setYear(Number(v));
            setDate("");
          }}
        />
      </div>

      {/* A holiday added or taken away: the rows slide to make room and the table eases to its new height, so the form under it moves with it. */}
      <HeightTween value={`${shown.year}:${shown.holidays.map((h) => h.id).join(" ")}`}>
        <div ref={list}>
          {shown.holidays.length === 0 ? (
            <EmptyState inline>No holidays in {shown.year} yet.</EmptyState>
          ) : (
            <DataTable label={`Holidays in ${shown.year}`} className={styles.holidays}>
              <Flip as="tbody" key={shown.year}>
                {shown.holidays.map((h) => (
                  <tr key={h.id} data-flip={h.id}>
                    {/* The day names the row: the holiday and its Remove are read under it. */}
                    <th scope="row" className={`${tableStyles.strong} ${styles.holidayDay}`}>
                      <time dateTime={h.date}>{h.day}</time>
                    </th>
                    <td>{h.name}</td>
                    <td className={styles.holidayAction}>
                      {h.settled ? (
                        <span className={styles.settled}>Pay settled</span>
                      ) : (
                        <LinkButton
                          onClick={(e) => remove(h, e.currentTarget)}
                          pending={removing === h.id && taking.state.kind === "saving"}
                          // Starts with its words, then says which; while it saves, only what it shows.
                          aria-label={removing === h.id && taking.state.kind === "saving" ? undefined : `Remove ${h.name}, ${h.day}`}
                        >
                          {removing === h.id && taking.state.kind === "saving" ? "Saving…" : "Remove"}
                        </LinkButton>
                      )}
                    </td>
                  </tr>
                ))}
              </Flip>
            </DataTable>
          )}
        </div>
      </HeightTween>
      <FormError>{removeProblem}</FormError>

      <form
        noValidate
        className={styles.addRow}
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) add();
        }}
      >
        <div className={styles.addDate}>
          <Field label="Date">
            <input
              ref={dateRef}
              type="date"
              className={fieldStyles.input}
              name="date"
              min={`${shown.year}-01-01`}
              max={`${shown.year}-12-31`}
              value={date}
              onChange={(e) => setDate(e.currentTarget.value)}
            />
          </Field>
        </div>
        <Field label="Holiday">
          <input className={fieldStyles.input} name="name" placeholder="Sankranti" maxLength={50} value={name} onChange={(e) => setName(e.currentTarget.value)} />
        </Field>
        <Button type="submit" pending={busy}>
          {busy ? "Saving…" : adding.state.kind === "stuck" ? "Try again" : "Add"}
        </Button>
      </form>
      <FormError>{fieldProblem(adding.state, "date") ?? fieldProblem(adding.state, "name") ?? addProblem}</FormError>
      <p className={`${fieldStyles.hint} ${styles.below}`}>Festival dates move each year, so add them yourself.</p>
    </Panel>
  );
}
