import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { DataTable, tableStyles } from "@/components/DataTable";
import { DueDot } from "@/components/Highlight";
import { RiseOnce } from "@/components/RiseOnce";
import { riseClass, riseStyle } from "@/components/rise";
import type { PeopleRow } from "@/lib/people";
import styles from "./people.module.css";

/**
 * Everyone on the list, one row each: who they are, their role, when they
 * joined, this month's salary, paid leave left, and whether they have signed
 * in. Each person opens their own page. Plain rows: no display face, no
 * pastels; pink only on the dot of someone who hasn't come in yet.
 */
export function PeopleTable({ rows }: { rows: PeopleRow[] }) {
  return (
    <div className={styles.table}>
      <DataTable panel minWidth={980} label="Everyone on the list">
        <thead>
          <tr>
            <th scope="col">Person</th>
            <th scope="col">Role</th>
            <th scope="col">Joined</th>
            <th scope="col" className={tableStyles.num}>
              Monthly salary
            </th>
            <th scope="col" className={tableStyles.num}>
              Paid leave left
            </th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <RiseOnce as="tbody" name="people">
          {rows.map((row, i) => (
            <tr key={row.id} className={riseClass} style={riseStyle(i)}>
              <th scope="row">
                <Link href={row.href} className={styles.who}>
                  <Avatar initials={row.initials} you={row.you} image={row.image} />
                  <span className={styles.whoText}>
                    <span className={styles.name}>{row.name}</span>
                    {row.under && <span className={styles.under}>{row.under}</span>}
                  </span>
                </Link>
              </th>
              <td>
                <span className={[styles.role, row.role === "owner" && styles.owner].filter(Boolean).join(" ")}>{row.role === "owner" ? "Owner" : "Staff"}</span>
              </td>
              <td>{row.joined}</td>
              <td className={[tableStyles.num, !row.salary && tableStyles.soft].filter(Boolean).join(" ")}>{row.salary ?? "Not on pay run"}</td>
              <td className={tableStyles.num}>{row.leave ?? "—"}</td>
              <td className={styles.status}>
                {row.invited && <DueDot />}
                {row.status}
              </td>
            </tr>
          ))}
        </RiseOnce>
      </DataTable>
    </div>
  );
}
