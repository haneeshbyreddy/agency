"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { askForLeave } from "@/app/(app)/actions";
import { Button } from "@/components/Button";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { Panel, PanelLabel } from "@/components/Panel";
import { useJobForm } from "@/components/job/useJobForm";
import { REASON_MAX } from "@/lib/leave";
import styles from "./TodayHero.module.css";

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
  const { onSubmit, pending, error } = useJobForm(askForLeave, onClose);
  const [from, setFrom] = useState("");
  const reasonId = useId();
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <Panel as="section" padded id={id} aria-labelledby={`${id}-title`} className={`${fieldStyles.reveal} ${styles.leaveForm}`}>
      <PanelLabel id={`${id}-title`}>Ask for leave</PanelLabel>
      <form onSubmit={onSubmit} onKeyDown={onKeyDown} className={styles.leaveFields}>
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
            />
          </Field>
          <Field label="Last day, if more than one">
            <input type="date" name="to" min={from || today} className={fieldStyles.input} />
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
            Send to {ownerName}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <span id={reasonId} className={styles.leaveHint}>
            {ownerName} answers on Office. The answer shows here.
          </span>
        </div>
        <FormError>{error}</FormError>
      </form>
    </Panel>
  );
}
