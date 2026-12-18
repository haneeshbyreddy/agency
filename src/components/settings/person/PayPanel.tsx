"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { saveSalary } from "@/app/(app)/settings/people/[id]/actions";
import { Bubble } from "@/components/Bubble";
import { Button, LinkButton } from "@/components/Button";
import { ChangingFigure } from "@/components/ChangingFigure";
import { fieldStyles } from "@/components/Field";
import { Panel, PanelLabel } from "@/components/Panel";
import { Sticker } from "@/components/Sticker";
import { ConflictNote, SaveButton, fieldProblem, useSave } from "@/components/form";
import { startHint, type HistoryLine } from "@/lib/person";
import { HistoryList } from "./HistoryList";
import { TextField } from "./TextField";
import styles from "./person.module.css";

export type Pay = {
  figure: string | null;
  caption: string;
  next: string | null;
  lines: HistoryLine[];
  rows: { monthlyAmount: number; effectiveMonth: string; createdAt: string }[];
  firstOpen: string;
  months: { value: string; label: string }[];
  /** Their newest salary change when the page was drawn: sent back so a stale save is refused. */
  was: string;
};

const monthDate = (key: string) => new Date(`${key}-01T00:00:00Z`);

/**
 * What they are paid and since when, and every change before it. A new
 * salary starts from a month: the first one whose pay run is still open, or
 * a later one. Confirmed months are never offered, so they never change.
 */
export function PayPanel({ personId, name, isYou, pay }: { personId: string; name: string; isYou: boolean; pay: Pay }) {
  const router = useRouter();
  const save = useSave();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const boxId = useId();

  function close() {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  }

  return (
    <Panel as="section" padded aria-labelledby="pay-title">
      <Sticker name="money" className={styles.corner} style={{ right: -14, top: -26 }} />
      <PanelLabel id="pay-title">Pay</PanelLabel>
      <div className={styles.figureRow}>
        {pay.figure ? (
          <>
            <span className={styles.figure}>
              <ChangingFigure value={pay.figure} />
            </span>
            <span className={styles.caption}>{pay.caption}</span>
          </>
        ) : (
          <span className={styles.none}>{pay.caption}</span>
        )}
      </div>
      {pay.next && <p className={styles.hint}>{pay.next}</p>}

      {open ? (
        <SalaryBox
          id={boxId}
          personId={personId}
          name={isYou ? "you" : name}
          possessive={isYou ? "your" : `${name}'s`}
          pay={pay}
          save={save}
          onClose={close}
          onShowLatest={() => {
            router.refresh();
            save.reset();
            close();
          }}
        />
      ) : (
        <div className={styles.links}>
          <LinkButton
            ref={opener}
            aria-expanded={false}
            onClick={() => {
              save.reset();
              setOpen(true);
            }}
          >
            Change the salary
          </LinkButton>
          <span aria-live="polite">{save.state.kind === "saved" && <Bubble className={styles.saved}>Saved</Bubble>}</span>
        </div>
      )}

      <HistoryList label="History" lines={pay.lines} />
    </Panel>
  );
}

type BoxProps = {
  id: string;
  personId: string;
  /** For the hint: "Anjali isn't on the pay run", or "you". */
  name: string;
  possessive: string;
  pay: Pay;
  save: ReturnType<typeof useSave>;
  onClose: () => void;
  onShowLatest: () => void;
};

function SalaryBox({ id, personId, name, possessive, pay, save, onClose, onShowLatest }: BoxProps) {
  const [amount, setAmount] = useState("");
  const [month, setMonth] = useState(pay.firstOpen);
  // What the history said when the box opened: a change by someone else since then refuses the save.
  const [was] = useState(pay.was);
  const selectId = useId();
  const rows = useMemo(
    () => pay.rows.map((r) => ({ monthlyAmount: r.monthlyAmount, effectiveMonth: new Date(r.effectiveMonth), createdAt: new Date(r.createdAt) })),
    [pay.rows],
  );
  const hint = startHint(monthDate(month), monthDate(pay.firstOpen), rows, name);

  function submit(event: FormEvent) {
    event.preventDefault();
    const sent = { amount, month };
    save.run(() => saveSalary(personId, sent, was), onClose);
  }

  const monthProblem = fieldProblem(save.state, "month");

  return (
    <form id={id} className={`${styles.box} ${fieldStyles.reveal}`} onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onClose()} noValidate>
      <p className={styles.boxTitle}>Change {possessive} salary</p>
      <div className={styles.boxFields}>
        <TextField
          label="New monthly salary"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={amount}
          onChange={(e) => {
            setAmount(e.currentTarget.value);
            if (save.state.kind === "refused") save.reset();
          }}
          hint="0 takes them off the pay run."
          problem={fieldProblem(save.state, "amount")}
        />
        <div className={fieldStyles.field}>
          <label htmlFor={selectId} className={fieldStyles.label}>
            Starts from
          </label>
          <select
            id={selectId}
            className={fieldStyles.select}
            value={month}
            onChange={(e) => setMonth(e.currentTarget.value)}
            aria-describedby={`${selectId}-hint`}
            aria-invalid={monthProblem ? true : undefined}
          >
            {pay.months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          {monthProblem && (
            <span className={styles.problem} role="alert">
              {monthProblem}
            </span>
          )}
        </div>
      </div>
      <p id={`${selectId}-hint`} className={`${styles.hint} ${styles.boxHint}`}>
        {hint}
      </p>
      <div className={styles.boxEnd}>
        {save.state.kind === "conflict" ? (
          <ConflictNote by={save.state.by} what={`${possessive} salary`} at={save.state.at} onShowLatest={onShowLatest} />
        ) : (
          <SaveButton
            state={save.state}
            unchanged={!amount.trim() && save.state.kind !== "stuck"}
            onRetry={() => save.retry(onClose)}
            beside={
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
            }
          >
            Save new salary
          </SaveButton>
        )}
      </div>
    </form>
  );
}
