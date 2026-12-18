import "server-only";
import { Bubble } from "@/components/Bubble";
import { DueDot } from "@/components/Highlight";
import { MoneyFigure } from "@/components/MoneyFigure";
import { Panel, PanelLabel } from "@/components/Panel";
import { Sticker } from "@/components/Sticker";
import { agencyToday, plural } from "@/lib/dates";
import type { JobMoney } from "@/lib/job";
import { formatRupees } from "@/lib/money";
import { AgreedAmount } from "./AgreedAmount";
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
    <Panel as="section" padded aria-labelledby="money-title" className={styles.money}>
      <Bubble className={styles.onlyYou}>Only you see this</Bubble>
      <Sticker name="money" className={styles.corner} style={{ right: -14, top: -26 }} />
      <PanelLabel id="money-title">Money</PanelLabel>

      <div className={styles.moneyBody}>
        <MoneyFigure {...figure} percent={percent} foot={[`${formatRupees(received)} received`, `${percent}%`]} />
      </div>
      <AgreedAmount jobId={jobId} agreed={agreed} />

      {overdueDays !== null && (
        <p className={styles.overdue}>
          <DueDot />
          Overdue: marked Done {plural(overdueDays, "day")} ago
        </p>
      )}

      {payments.length > 0 && (
        <ul className={styles.payments} aria-label="Payments">
          {payments.map((p) => (
            <li key={p.id}>
              <span>
                {p.on} · {p.method}
                {p.note && <span className={styles.paymentNote}> · {p.note}</span>}
              </span>
              <span className={styles.num}>{formatRupees(p.amount)}</span>
            </li>
          ))}
        </ul>
      )}

      <RecordPayment jobId={jobId} today={agencyToday().toISOString().slice(0, 10)} />
    </Panel>
  );
}
