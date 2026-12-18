"use client";

import { useRef, useState } from "react";
import { Button, LinkButton } from "@/components/Button";
import { Field, fieldStyles, FormError } from "@/components/Field";
import { fieldProblem, Segmented, useSave } from "@/components/form";
import { Flip } from "@/components/Flip";
import { Panel } from "@/components/Panel";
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

  function remove(row: HolidayRow) {
    setRemoving(row.id);
    taking.run(
      () => removeHoliday({ id: row.id }),
      () => setRemoving(null),
    );
  }

  const busy = adding.state.kind === "saving";
  const removeProblem = taking.state.kind === "refused" ? taking.state.problem : taking.state.kind === "stuck" ? "Stuck. That holiday is still on the list." : null;
  const addProblem = adding.state.kind === "refused" && !adding.state.field ? adding.state.problem : adding.state.kind === "stuck" ? "Stuck. That didn't save. Your holiday is still here." : null;

  return (
    <Panel as="section" padded aria-labelledby="agency-holidays">
      <div className={styles.holidayHead}>
        <h2 id="agency-holidays" className={styles.label}>
          Holidays in {shown.year}
        </h2>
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

      {shown.holidays.length === 0 ? (
        <p className={styles.quiet}>No holidays in {shown.year} yet.</p>
      ) : (
        <table className={styles.holidays}>
          <caption className="visually-hidden">Holidays in {shown.year}</caption>
          <Flip as="tbody" key={shown.year}>
            {shown.holidays.map((h) => (
              <tr key={h.id} data-flip={h.id}>
                <td className={styles.holidayDay}>
                  <time dateTime={h.date}>{h.day}</time>
                </td>
                <td>{h.name}</td>
                <td className={styles.holidayAction}>
                  {h.settled ? (
                    <span className={styles.settled}>Pay settled</span>
                  ) : (
                    <LinkButton onClick={() => remove(h)} disabled={removing === h.id && taking.state.kind === "saving"} aria-label={`Remove ${h.name}, ${h.day}`}>
                      {removing === h.id && taking.state.kind === "saving" ? "Removing…" : "Remove"}
                    </LinkButton>
                  )}
                </td>
              </tr>
            ))}
          </Flip>
        </table>
      )}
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
        <Button type="submit" disabled={busy}>
          {busy ? "Adding…" : "Add"}
        </Button>
      </form>
      <FormError>{fieldProblem(adding.state, "date") ?? fieldProblem(adding.state, "name") ?? addProblem}</FormError>
      <p className={styles.hint}>Festival dates move each year, so add them yourself.</p>
    </Panel>
  );
}
