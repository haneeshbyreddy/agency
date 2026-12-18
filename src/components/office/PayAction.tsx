"use client";

import { advancePayRun } from "@/app/(app)/office/actions";
import { Bubble } from "@/components/Bubble";
import { Button } from "@/components/Button";
import { FormError } from "@/components/Field";
import { useJobForm } from "@/components/job/useJobForm";
import type { PayStep } from "@/lib/payrun";
import styles from "./office.module.css";

type Props = { monthKey: string; monthName: string; step: PayStep; paidOn: string | null; opensOn: string };

/**
 * The one button for where the pay run is: nothing to press while the month
 * runs, then Confirm, then Mark paid, then a quiet "Paid 1 Jan". The same
 * button changes its words, so the keyboard stays on it.
 */
export function PayAction({ monthKey, monthName, step, paidOn, opensOn }: Props) {
  const { onSubmit, pending, error, label } = useJobForm(advancePayRun, undefined, "press");

  return (
    <div className={styles.payAction} aria-live="polite">
      {step === "paid" ? (
        <Bubble size="small" className={styles.paidTag}>
          Paid {paidOn}
        </Bubble>
      ) : step === "review" ? (
        <p className={styles.payOpens}>
          {/* The date stays on one line. */}
          {monthName} can be confirmed from {opensOn.replace(" ", "\u00a0")}.
        </p>
      ) : (
        <form onSubmit={onSubmit} aria-busy={pending}>
          <input type="hidden" name="month" value={monthKey} />
          {/* Not disabled while it works: a disabled button drops the keyboard. The form ignores a second press. */}
          <Button type="submit" name="step" value={step === "pay" ? "paid" : "confirm"} variant="primary" aria-busy={pending}>
            {label(step === "pay" ? `Mark ${monthName} paid` : `Confirm ${monthName} pay`)}
          </Button>
        </form>
      )}
      <FormError>{error}</FormError>
    </div>
  );
}
