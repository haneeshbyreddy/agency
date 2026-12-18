import Link from "next/link";
import { DataTable, tableStyles } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { DueDot } from "@/components/Highlight";
import { PanelLabel, panelClass } from "@/components/Panel";
import { RiseOnce } from "@/components/RiseOnce";
import { riseClass, riseStyle } from "@/components/rise";
import { Sticker } from "@/components/Sticker";
import { plural } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import type { OfficeData } from "@/lib/office";
import styles from "./office.module.css";

const soft = `${tableStyles.num} ${tableStyles.soft}`;

/**
 * Money due from clients, by age: the same totals as Home and Clients (one
 * rule, in derive.ts), most overdue first. The pink dot only where money is
 * overdue: that is what needs the owner.
 */
export function MoneyDuePanel({ money }: { money: OfficeData["money"] }) {
  const { due, overdue, rows } = money;
  return (
    <section id="money" aria-labelledby="money-title" className={`${panelClass} ${styles.padded}`}>
      <Sticker name="money" tilt={8} className={styles.corner} style={{ right: -14, top: -26 }} />
      <PanelLabel id="money-title">Money due from clients</PanelLabel>

      <div className={styles.moneyHead}>
        <span className={styles.figure}>{formatRupees(due)}</span>
        {overdue > 0 ? (
          <span className={styles.overdue}>
            <DueDot />
            {formatRupees(overdue)} overdue
          </span>
        ) : (
          due > 0 && <span className={styles.calm}>Nothing overdue</span>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState bare>Nothing is due from clients. Every job is paid up.</EmptyState>
      ) : (
        <div className={styles.moneyTable}>
          <DataTable minWidth={500} label="Money due, by client">
            <thead>
              <tr>
                <th scope="col">Client</th>
                <th scope="col" className={tableStyles.num}>
                  Due
                </th>
                <th scope="col" className={tableStyles.num}>
                  Overdue
                </th>
                <th scope="col" className={tableStyles.num}>
                  Oldest
                </th>
                <th scope="col">Last paid</th>
              </tr>
            </thead>
            {/* The one list on Office that rises: it's the one in view when the page opens. Lists sharing a name would snap each other mid-rise. */}
            <RiseOnce as="tbody" name="office">
              {rows.map((r, i) => (
                <tr key={r.clientId} className={riseClass} style={riseStyle(i)}>
                  <th scope="row">
                    <Link href={`/clients/${r.clientId}`} className={`${tableStyles.link} ${styles.clientLink}`}>
                      {r.name}
                    </Link>
                  </th>
                  <td className={tableStyles.num}>{formatRupees(r.due)}</td>
                  {r.overdue > 0 ? (
                    <td className={`${tableStyles.num} ${tableStyles.strong}`}>
                      <DueDot />
                      {formatRupees(r.overdue)}
                    </td>
                  ) : (
                    <td className={soft}>—</td>
                  )}
                  <td className={r.oldestDays !== null ? tableStyles.num : soft}>
                    {r.oldestDays !== null ? plural(r.oldestDays, "day") : "—"}
                  </td>
                  <td className={r.lastPaid ? styles.nowrap : `${tableStyles.soft} ${styles.nowrap}`}>{r.lastPaid ?? "Never"}</td>
                </tr>
              ))}
            </RiseOnce>
          </DataTable>
        </div>
      )}
    </section>
  );
}
