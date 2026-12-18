"use client";

import { useRef, useState } from "react";
import { recordPayment } from "@/app/(app)/jobs/[id]/actions";
import { Button } from "@/components/Button";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { HeightTween } from "@/components/HeightTween";
import styles from "./job.module.css";
import { useJobForm } from "./useJobForm";

/** Amount, date and mode. No invoice, no GST. The server checks it's the owner. */
export function RecordPayment({ jobId, today }: { jobId: string; today: string }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  };
  const { onSubmit, pending, error, label } = useJobForm(recordPayment, close);

  return (
    <HeightTween value={open ? "open" : "closed"}>
      {open ? (
        <form
          onSubmit={onSubmit}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close();
            }
          }}
          className={`${fieldStyles.reveal} ${styles.stack} ${styles.payForm}`}
        >
          <input type="hidden" name="jobId" value={jobId} />
          <Field label="Amount, in rupees">
            <input name="amount" inputMode="numeric" autoComplete="off" required autoFocus placeholder="20,000" className={fieldStyles.input} />
          </Field>
          <div className={fieldStyles.row}>
            <Field label="Mode" grow>
              <select name="method" defaultValue="upi" className={fieldStyles.select}>
                <option value="upi">UPI</option>
                <option value="bank">Bank transfer</option>
                <option value="cheque">Cheque</option>
                <option value="cash">Cash</option>
              </select>
            </Field>
            <Field label="Date" grow>
              <input type="date" name="date" defaultValue={today} max={today} required className={fieldStyles.input} />
            </Field>
          </div>
          <Field label="Note, if any">
            <input name="note" maxLength={200} autoComplete="off" placeholder="Advance, second part…" className={fieldStyles.input} />
          </Field>
          <div className={fieldStyles.actions}>
            <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
              {label("Save payment")}
            </Button>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
          </div>
          <FormError>{error}</FormError>
        </form>
      ) : (
        <>
          <Button ref={opener} variant="secondary" className={styles.wide} onClick={() => setOpen(true)}>
            Record payment
          </Button>
          <p className={styles.hint}>Amount, date and mode. No invoice, no GST.</p>
        </>
      )}
    </HeightTween>
  );
}
