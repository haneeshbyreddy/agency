"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { recordPayment } from "@/app/(app)/jobs/[id]/actions";
import { Button } from "@/components/Button";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { HeightTween } from "@/components/HeightTween";
import { Panel, PanelLabel } from "@/components/Panel";
import { useJobForm } from "@/components/job/useJobForm";
import type { PaymentChoice } from "@/lib/client";
import { formatIndian } from "@/lib/money";
import styles from "./client.module.css";

const FORM_ID = "client-payment";

type Props = {
  /** The three summary cards, drawn on the server. "Record payment" sits beside them. */
  cards: ReactNode;
  choices: PaymentChoice[];
  today: string;
};

/**
 * The owner's money strip: the cards, then "Record payment", which opens a
 * form in place under them. It saves with the Job page's own action (which
 * checks the owner again), so the history line and every page refresh the
 * same way; the figures then slide to their new values.
 */
export function PaymentRecorder({ cards, choices, today }: Props) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  };

  return (
    <>
      <div className={styles.cards}>
        {cards}
        <div className={styles.payCell}>
          {choices.length > 0 ? (
            <>
              <Button
                ref={opener}
                variant="primary"
                className={styles.payButton}
                aria-expanded={open}
                aria-controls={FORM_ID}
                onClick={() => (open ? close() : setOpen(true))}
              >
                Record payment
              </Button>
              <span className={styles.payHint}>Amount, date, mode and which job</span>
            </>
          ) : (
            <span className={styles.payHint}>Payments are recorded against a job. Start one first.</span>
          )}
        </div>
      </div>
      {/* What's below makes room as the form opens in place, rather than jumping. */}
      <HeightTween value={open ? "open" : "shut"}>{open && <PaymentForm choices={choices} today={today} onClose={close} />}</HeightTween>
    </>
  );
}

function PaymentForm({ choices, today, onClose }: { choices: PaymentChoice[]; today: string; onClose: () => void }) {
  const { onSubmit, pending, error, label } = useJobForm(recordPayment, onClose);
  // The oldest overdue job comes first, so it is the one already picked.
  const [jobId, setJobId] = useState(choices[0].id);
  const picked = choices.find((c) => c.id === jobId);
  const owing = choices.filter((c) => c.owing);
  const paid = choices.filter((c) => !c.owing);
  const options = (list: PaymentChoice[]) =>
    list.map((c) => (
      <option key={c.id} value={c.id}>
        {c.label}
      </option>
    ));
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <Panel as="section" padded id={FORM_ID} aria-labelledby={`${FORM_ID}-title`} className={`${fieldStyles.reveal} ${styles.payForm}`}>
      <PanelLabel id={`${FORM_ID}-title`}>Record a payment</PanelLabel>
      <form onSubmit={onSubmit} onKeyDown={onKeyDown} className={styles.form}>
        <div className={fieldStyles.row}>
          <Field label="For which job" grow>
            <select name="jobId" value={jobId} onChange={(e) => setJobId(e.target.value)} className={fieldStyles.select}>
              {owing.length > 0 && paid.length > 0 ? (
                <>
                  <optgroup label="Still owing">{options(owing)}</optgroup>
                  <optgroup label="Paid in full">{options(paid)}</optgroup>
                </>
              ) : (
                options(choices)
              )}
            </select>
          </Field>
          <Field label="Amount, in rupees">
            <input
              name="amount"
              inputMode="numeric"
              autoComplete="off"
              required
              autoFocus
              // What is still due on the picked job, as a hint; never filled in for you.
              placeholder={picked && picked.balance > 0 ? formatIndian(picked.balance) : "20,000"}
              className={fieldStyles.input}
            />
          </Field>
        </div>
        <div className={fieldStyles.row}>
          <Field label="Mode">
            <select name="method" defaultValue="upi" className={fieldStyles.select}>
              <option value="upi">UPI</option>
              <option value="bank">Bank transfer</option>
              <option value="cheque">Cheque</option>
              <option value="cash">Cash</option>
            </select>
          </Field>
          <Field label="Date">
            <input type="date" name="date" defaultValue={today} max={today} required className={fieldStyles.input} />
          </Field>
          <Field label="Note, if any" grow>
            <input name="note" maxLength={200} autoComplete="off" placeholder="Advance, second part…" className={fieldStyles.input} />
          </Field>
        </div>
        <div className={fieldStyles.actions}>
          <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
            {label("Save payment")}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <span className={styles.formHint}>No invoice, no GST.</span>
        </div>
        <FormError>{error}</FormError>
      </form>
    </Panel>
  );
}
