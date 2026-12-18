import "server-only";
import type { ClientMoneyView } from "@/app/(app)/clients/[id]/load";
import { Bubble } from "@/components/Bubble";
import { SummaryCard } from "@/components/SummaryCard";
import { plural } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { OverdueNote } from "./OverdueNote";
import { PaymentRecorder } from "./PaymentRecorder";
import styles from "./client.module.css";

/**
 * Owner only: render it inside OwnerOnly, with money the loader built only
 * for the owner. Billed, received, balance; pink only on what is overdue.
 */
export function MoneyStrip({ money }: { money: ClientMoneyView }) {
  const { billed, received, due, counted, parked, lastPaid, overdue, choices, today } = money;
  return (
    <section aria-label="Money, only you see this" className={styles.money}>
      <Bubble>Only you see this</Bubble>
      <PaymentRecorder
        choices={choices}
        today={today}
        cards={
          <>
            <SummaryCard
              tilt={-0.6}
              figure={formatRupees(billed)}
              caption={`billed, agreed across ${plural(counted, "job")}`}
              note={parked > 0 ? <span className={styles.quietNote}>{plural(parked, "parked job")} not counted</span> : undefined}
            />
            <SummaryCard tilt={0.4} figure={formatRupees(received)} caption={lastPaid ? `received, last on ${lastPaid}` : "received"} />
            <SummaryCard
              tilt={-0.4}
              figure={formatRupees(due)}
              caption="balance"
              note={
                <OverdueNote
                  overdue={overdue && { amount: formatRupees(overdue.amount), on: overdue.on }}
                  settled={due > 0 ? "Nothing overdue" : "All paid up"}
                />
              }
              sticker={{ name: "money", at: { right: -14, top: -24 } }}
            />
          </>
        }
      />
    </section>
  );
}
