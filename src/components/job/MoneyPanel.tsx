import "server-only";
import { Bubble } from "@/components/Bubble";
import { EmptyState } from "@/components/EmptyState";
import { Flip } from "@/components/Flip";
import { DueDot } from "@/components/Highlight";
import { MoneyFigure } from "@/components/MoneyFigure";
import { Panel, PanelLabel } from "@/components/Panel";
import { Sticker } from "@/components/Sticker";
import { agencyToday, plural } from "@/lib/dates";
import type { JobMoney } from "@/lib/job";
import { formatRupees } from "@/lib/money";
import { AgreedAmount } from "./AgreedAmount";
import { GoesAway } from "./Changing";
import { RecordPayment } from "./RecordPayment";
import styles from "./job.module.css";

/** Owner only: render it inside OwnerOnly, with money the loader gave only to the owner. */
export function MoneyPanel({ jobId, money }: { jobId: string; money: JobMoney }) {
  const { agreed, received, balance, percent, overdueDays, payments } = money;
  const figure =
    agreed === 0
      ? { figure: formatRupees(received), caption: "received; no amount agreed yet" }
      : balance > 0
        ? { figure: formatRupees(balance), caption: `still due of ${formatRupees(agreed)} agreed` }
        : balance === 0
          ? { figure: formatRupees(agreed), caption: "paid in full" }
          : { figure: formatRupees(-balance), caption: `paid over the ${formatRupees(agreed)} agreed` };

  return (
    <Panel as="section" padded aria-labelledby="money-title">
      <Bubble className={styles.onlyYou}>Only you see this</Bubble>
      <Sticker name="money" className={styles.corner} style={{ right: -14, top: -26 }} />
      <PanelLabel id="money-title">Money</PanelLabel>

      <div className={styles.moneyBody}>
        <MoneyFigure {...figure} percent={percent} foot={agreed === 0 ? undefined : [`${formatRupees(received)} received`, `${percent}%`]} />
      </div>
      <AgreedAmount jobId={jobId} agreed={agreed} />

      {/* Paid off: the pink line fades and closes up, and there is no pink left. */}
      <GoesAway className={styles.overdue}>
        {overdueDays !== null && (
          <p className={styles.overdueLine}>
            <DueDot />
            Overdue: marked Done {plural(overdueDays, "day")} ago
          </p>
        )}
      </GoesAway>

      {/* A new payment fades in at its place by date; the others make room. */}
      <Flip as="div" className={styles.paymentsBlock}>
        {payments.length === 0 ? (
          <EmptyState inline className={styles.noPayments}>
            No payments yet. Record one below when it comes in.
          </EmptyState>
        ) : (
          <ul className={styles.payments} aria-label="Payments">
            {payments.map((p) => (
              <li key={p.id} data-flip={p.id}>
                <span>
                  {p.on} · {p.method}
                  {p.note && <span className={styles.paymentNote}> · {p.note}</span>}
                </span>
                <span className={styles.num}>{formatRupees(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Flip>

      <RecordPayment jobId={jobId} today={agencyToday().toISOString().slice(0, 10)} />
    </Panel>
  );
}
