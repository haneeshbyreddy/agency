import { halves } from "@/lib/numbers";
import { formatRupees } from "@/lib/money";
import type { PayLineView, PayTotals } from "@/lib/payrun";
import { DataTable, tableStyles } from "./DataTable";
import { RiseOnce } from "./RiseOnce";
import { riseClass, riseStyle } from "./rise";
import type { RiseList } from "./Seen";
import styles from "./PayRunTable.module.css";

type PayRunTableProps = {
  lines: PayLineView[];
  totals: PayTotals;
  /** "December pay" */
  label: string;
  /** Rows rise once per tab visit, under this list's name. */
  rise?: RiseList;
};

const soft = `${tableStyles.num} ${tableStyles.soft}`;

/**
 * A month's pay: salary, unpaid days, loss of pay, to pay, and the total.
 * Someone who joined or left during the month says so under their name, which
 * is why they have unpaid days they didn't take. Nothing moves inside a row;
 * when a figure changes, the total under the table says so.
 */
export function PayRunTable({ lines, totals, label, rise }: PayRunTableProps) {
  const rows = lines.map((l, i) => (
    <tr key={l.personId} className={rise ? riseClass : undefined} style={rise ? riseStyle(i) : undefined}>
      <th scope="row" className={styles.person}>
        {l.name}
        {l.note && <span className={styles.note}>{l.note}</span>}
      </th>
      <td className={tableStyles.num}>{formatRupees(l.salary)}</td>
      <td className={l.unpaidDays > 0 ? tableStyles.num : soft}>{halves(l.unpaidDays)}</td>
      <td className={l.lop > 0 ? tableStyles.num : soft}>{l.lop > 0 ? `− ${formatRupees(l.lop)}` : "—"}</td>
      <td className={`${tableStyles.num} ${tableStyles.strong}`}>{formatRupees(l.toPay)}</td>
    </tr>
  ));

  return (
    <DataTable minWidth={640} label={label}>
      <thead>
        <tr>
          <th scope="col">Person</th>
          <th scope="col" className={tableStyles.num}>
            Monthly salary
          </th>
          <th scope="col" className={tableStyles.num}>
            Unpaid days
          </th>
          <th scope="col" className={tableStyles.num}>
            Loss of pay
          </th>
          <th scope="col" className={tableStyles.num}>
            To pay
          </th>
        </tr>
      </thead>
      {rise ? (
        <RiseOnce as="tbody" name={rise}>
          {rows}
        </RiseOnce>
      ) : (
        <tbody>{rows}</tbody>
      )}
      <tfoot>
        <tr>
          <th scope="row">Total</th>
          <td className={tableStyles.num}>{formatRupees(totals.salary)}</td>
          <td className={tableStyles.num}>{halves(totals.unpaidDays)}</td>
          <td className={tableStyles.num}>{totals.lop > 0 ? `− ${formatRupees(totals.lop)}` : "—"}</td>
          <td className={tableStyles.num}>{formatRupees(totals.toPay)}</td>
        </tr>
      </tfoot>
    </DataTable>
  );
}
