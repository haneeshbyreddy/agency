"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { askForLeave } from "@/app/(app)/actions";
import { Button } from "@/components/Button";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { Panel, PanelLabel } from "@/components/Panel";
import { useJobForm } from "@/components/job/useJobForm";
import { REASON_MAX } from "@/lib/leave";
import styles from "./TodayHero.module.css";
import homeStyles from "./home.module.css";
import { useFieldProblem } from "./useFieldProblem";

type Props = {
  id: string;
  today: string;
  ownerName: string;
  onClose: () => void;
};

/**
 * The quick form under Today: the days, and a few words on why. It goes to
 * the owner, who answers on Office; the answer shows here, under Mark in.
 */
export function AskLeaveForm({ id, today, ownerName, onClose }: Props) {
  const { onSubmit, pending, error: refused, label } = useJobForm(askForLeave, onClose);
  const [from, setFrom] = useState("");
  const reasonId = useId();
  const errorId = useId();
  const { problem, onInvalidCapture, onInput, fieldProps } = useFieldProblem(leaveProblem);
  const error = problem?.reason ?? refused;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <Panel as="section" padded id={id} aria-labelledby={`${id}-title`} className={`${fieldStyles.reveal} ${styles.leaveForm}`}>
      <PanelLabel id={`${id}-title`}>Ask for leave</PanelLabel>
      <form onSubmit={onSubmit} onKeyDown={onKeyDown} onInvalidCapture={onInvalidCapture} onInput={onInput} className={styles.leaveFields}>
        <div className={fieldStyles.row}>
          <Field label="First day">
            <input
              type="date"
              name="from"
              required
              min={today}
              autoFocus
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className={fieldStyles.input}
              {...fieldProps("from", errorId)}
            />
          </Field>
          <Field label="Last day, if more than one">
            <input type="date" name="to" min={from || today} className={fieldStyles.input} {...fieldProps("to", errorId)} />
          </Field>
          <Field label="What it's for" grow>
            <input
              name="reason"
              maxLength={REASON_MAX}
              autoComplete="off"
              placeholder="A few words is plenty"
              aria-describedby={reasonId}
              className={fieldStyles.input}
            />
          </Field>
        </div>
        <div className={fieldStyles.actions}>
          <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
            {label(`Send to ${ownerName}`)}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <span id={reasonId} className={styles.leaveHint}>
            {ownerName} answers on Office. The answer shows here.
          </span>
        </div>
        {/* Keyed by the words, so each new message fades in. */}
        <div key={error} id={errorId} className={homeStyles.formError}>
          <FormError>{error}</FormError>
        </div>
      </form>
    </Panel>
  );
}

/** What a date the browser refused needs, in the words the server would use (lib/leave.ts). */
function leaveProblem(input: HTMLInputElement): string {
  const first = input.name === "from";
  if (input.validity.valueMissing) return "Pick the first day you'll be away.";
  if (input.validity.rangeUnderflow)
    return first ? "Leave starts today or later. For a day that's gone, talk to the owner." : "The last day comes after the first.";
  return first ? "Pick the first day you'll be away." : "Pick the last day you'll be away.";
}
