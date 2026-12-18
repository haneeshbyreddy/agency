import "server-only";
import Link from "next/link";
import type { ClientPayment } from "@/app/(app)/clients/[id]/load";
import { Bubble } from "@/components/Bubble";
import { DataTable, tableStyles } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { Flip } from "@/components/Flip";
import { Panel, PanelLabel } from "@/components/Panel";
import { plural } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { FoldedRows } from "./FoldedRows";
import styles from "./client.module.css";

/** How many of the latest payments show before the rest fold away (as "How it moved" on a job). */
const LATEST = 6;

/**
 * Owner only: render it inside OwnerOnly, with payments the loader read only
 * for the owner. Newest first; a payment just recorded fades in at the top
 * while the others make room.
 */
export function PaymentsPanel({ payments }: { payments: ClientPayment[] }) {
  const latest = payments.slice(0, LATEST);
  const older = payments.slice(LATEST);
  return (
    <Panel as="section" padded aria-labelledby="client-payments-title" className={styles.payments}>
      <Bubble className={styles.onlyYou}>Only you see this</Bubble>
      <PanelLabel id="client-payments-title">Payments</PanelLabel>
      {payments.length === 0 ? (
        <EmptyState inline>No payments from them yet. Record one above when it comes in.</EmptyState>
      ) : (
        <div className={styles.paymentsTable}>
          <DataTable label="Payments, newest first">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">For</th>
                <th scope="col">Mode</th>
                <th scope="col" className={tableStyles.num}>
                  Amount
                </th>
              </tr>
            </thead>
            <Flip as="tbody">
              {latest.map((p) => (
                <PaymentRow key={p.id} payment={p} />
              ))}
            </Flip>
            {older.length > 0 && (
              <FoldedRows label={`Show ${plural(older.length, "earlier payment")}`} colSpan={4}>
                {older.map((p) => (
                  <PaymentRow key={p.id} payment={p} />
                ))}
              </FoldedRows>
            )}
          </DataTable>
        </div>
      )}
    </Panel>
  );
}

function PaymentRow({ payment: p }: { payment: ClientPayment }) {
  return (
    <tr data-flip={p.id}>
      <td className={styles.nowrap}>{p.on}</td>
      <td>
        <Link href={`/jobs/${p.jobId}`} className={styles.rowLink}>
          {p.jobTitle}
        </Link>
        {p.note && <span className={tableStyles.soft}> · {p.note}</span>}
      </td>
      <td>{p.method}</td>
      <td className={tableStyles.num}>{formatRupees(p.amount)}</td>
    </tr>
  );
}
