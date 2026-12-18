"use client";

import { useRef, useState } from "react";
import { changeAgreedAmount } from "@/app/(app)/jobs/[id]/actions";
import { Button, LinkButton } from "@/components/Button";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { HeightTween } from "@/components/HeightTween";
import { formatIndian } from "@/lib/money";
import styles from "./job.module.css";
import { useJobForm, useOpenedWith } from "./useJobForm";

/**
 * The agreed amount, changed in place under the money figure. Owner only:
 * it sits inside the Money panel, and the server checks the role again.
 */
export function AgreedAmount({ jobId, agreed }: { jobId: string; agreed: number }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  };

  return (
    <HeightTween value={open ? "open" : "closed"}>
      {open ? (
        <AmountForm jobId={jobId} agreed={agreed} onClose={close} />
      ) : (
        <LinkButton ref={opener} onClick={() => setOpen(true)} className={styles.after}>
          {agreed ? "Change agreed amount" : "Set the agreed amount"}
        </LinkButton>
      )}
    </HeightTween>
  );
}

function AmountForm({ jobId, agreed, onClose }: { jobId: string; agreed: number; onClose: () => void }) {
  const { onSubmit, pending, error, refused, label } = useJobForm(changeAgreedAmount, onClose);
  const was = useOpenedWith(String(agreed), refused);
  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      }}
      className={`${fieldStyles.reveal} ${styles.stack}`}
    >
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="was" value={was} />
      <Field label="Agreed, in rupees">
        <input
          key={agreed}
          name="amount"
          inputMode="numeric"
          autoComplete="off"
          required
          autoFocus
          defaultValue={agreed ? formatIndian(agreed) : ""}
          placeholder="85,000"
          className={fieldStyles.input}
        />
      </Field>
      <div className={fieldStyles.actions}>
        <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
          {label("Save amount")}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
      <FormError>{error}</FormError>
    </form>
  );
}
