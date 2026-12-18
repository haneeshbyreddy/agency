import { Bubble } from "@/components/Bubble";
import { ChangingFigure } from "@/components/ChangingFigure";
import { EmptyState } from "@/components/EmptyState";
import { panelClass } from "@/components/Panel";
import { PayRunTable } from "@/components/PayRunTable";
import { halves } from "@/lib/attendance";
import { plural } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import type { OfficeData } from "@/lib/office";
import { PAY_STEPS, stepState } from "@/lib/payrun";
import { PayAction } from "./PayAction";
import styles from "./office.module.css";

/** "3½ unpaid days", "half an unpaid day", "no unpaid days". */
function unpaidWords(n: number): string {
  if (n === 0) return "no unpaid days";
  if (n === 0.5) return "half an unpaid day";
  if (n === 1) return "1 unpaid day";
  return `${halves(n)} unpaid days`;
}

/** Review → Confirm → Mark paid. The step you're on is the black bubble; done steps go quiet. */
function PaySteps({ step }: { step: OfficeData["pay"]["step"] }) {
  return (
    <ol aria-label="Pay run steps" className={styles.steps}>
      {PAY_STEPS.map((s, i) => {
        const state = stepState(step, s.step);
        const label = `${i + 1} ${s.label}`;
        return (
          <li key={s.step} className={styles.stepItem} aria-current={state === "current" ? "step" : undefined}>
            {i > 0 && (
              <span aria-hidden="true" className={styles.stepArrow}>
                →
              </span>
            )}
            {state === "current" ? (
              <Bubble size="small" className={styles.stepNow}>
                {label}
              </Bubble>
            ) : (
              <span className={[styles.step, state === "done" && styles.stepDone].filter(Boolean).join(" ")}>
                {label}
                {state === "done" && <span className="visually-hidden"> (done)</span>}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** What the figures mean and what confirming does, said plainly. */
function explain(month: OfficeData["month"], pay: OfficeData["pay"]): string {
  const tax = "PF, ESI and TDS stay with the accountant.";
  if (pay.step === "paid") return `Confirmed ${pay.confirmedOn}, paid ${pay.paidOn}. ${tax}`;
  if (pay.step === "pay") {
    return `Confirmed ${pay.confirmedOn}: these amounts and ${month.name}'s attendance are locked. Mark it paid once the salaries have gone out. ${tax}`;
  }
  const unmarked =
    pay.unmarked > 0
      ? `${plural(pay.unmarked, "past weekday")} ${pay.unmarked === 1 ? "has" : "have"} no mark and ${pay.unmarked === 1 ? "counts" : "count"} as paid. `
      : "";
  return `${unmarked}An unpaid day is the monthly salary ÷ ${month.days}; a half day is half of one. Approved leave is paid. Confirming locks these amounts and ${month.name}'s attendance. ${tax}`;
}

/**
 * A month's pay: the table, the total to pay, and the one next step. Before
 * it's confirmed the lines are worked out from attendance; after, they are
 * the stored PayLines, so a later correction can't change them.
 */
export function PayRunSection({ month, pay }: { month: OfficeData["month"]; pay: OfficeData["pay"] }) {
  const title = `${month.name} pay`;
  return (
    <section id="payrun" aria-labelledby="pay-title" className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 id="pay-title" className={styles.sectionTitle}>
          {title}
        </h2>
        <PaySteps step={pay.step} />
      </div>

      {pay.lines.length === 0 ? (
        <div className={styles.sectionBody}>
          <EmptyState>Nobody on the team has a monthly salary set yet, so there is nothing to pay.</EmptyState>
        </div>
      ) : (
        <div className={`${panelClass} ${styles.payPanel}`}>
          {/* Below the fold: in place by the time anyone scrolls to it. Only the money rows rise (see MoneyDuePanel). */}
          <PayRunTable lines={pay.lines} totals={pay.totals} label={title} />
          <div className={styles.payFoot}>
            <span className={styles.payTotal}>
              <span className={styles.figure}>
                <ChangingFigure value={formatRupees(pay.totals.toPay)} />
              </span>
              <span className={styles.payCaption}>
                {pay.step === "paid" ? "paid" : "to pay"} for {month.name}, {unpaidWords(pay.totals.unpaidDays)}
              </span>
            </span>
            <p className={styles.payExplain}>{explain(month, pay)}</p>
            <PayAction monthKey={month.key} monthName={month.name} step={pay.step} paidOn={pay.paidOn} opensOn={pay.opensOn} />
          </div>
        </div>
      )}
    </section>
  );
}
