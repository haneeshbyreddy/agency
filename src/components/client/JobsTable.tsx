import Link from "next/link";
import type { ClientJobRow, ClientMoneyView } from "@/app/(app)/clients/[id]/load";
import { StagePill } from "@/components/Bubble";
import { DataTable, tableStyles } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { DueDot } from "@/components/Highlight";
import { RiseOnce } from "@/components/RiseOnce";
import { riseClass, riseStyle } from "@/components/rise";
import { plural } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { NewJobButton } from "./ClientForms";
import { FoldedRows } from "./FoldedRows";
import styles from "./client.module.css";

type Props = {
  name: string;
  jobs: ClientJobRow[];
  meta: string;
  /** Owner only: the Agreed and Balance columns and the Total. Staff get null, and rows without money. */
  money: Pick<ClientMoneyView, "billed" | "due" | "parked"> | null;
};

/**
 * Every job for this client, in one quiet table: moving work first, then with
 * the client, parked, and done. Staff see it without Agreed, Balance and
 * Total; the loader never read those numbers for them.
 */
export function JobsTable({ name, jobs, meta, money }: Props) {
  const owner = money !== null;
  const columns = owner ? 6 : 4;
  const recent = jobs.filter((j) => !j.earlier);
  const earlier = jobs.filter((j) => j.earlier);

  return (
    <section aria-labelledby="client-jobs-title" className={styles.jobs}>
      <div className={styles.sectionHead}>
        <h2 id="client-jobs-title" className={styles.sectionTitle}>
          Jobs
        </h2>
        {meta && <span className={styles.sectionMeta}>{meta}</span>}
      </div>

      <div className={styles.tableSlot}>
        {jobs.length === 0 ? (
          <EmptyState action={<NewJobButton />}>No jobs for them yet. Start one and it shows up here, and on everyone&apos;s Home.</EmptyState>
        ) : (
          <DataTable panel minWidth={owner ? 760 : 560} label={`Jobs for ${name}`}>
            <thead>
              <tr>
                <th scope="col">Job</th>
                <th scope="col">Stage</th>
                <th scope="col">Lead</th>
                <th scope="col">Deadline</th>
                {owner && (
                  <>
                    <th scope="col" className={tableStyles.num}>
                      Agreed
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      Balance
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <RiseOnce name="client" as="tbody">
              {recent.map((job, i) => (
                <JobRow key={job.id} job={job} owner={owner} rise={i} />
              ))}
            </RiseOnce>
            {earlier.length > 0 && (
              <FoldedRows label={`Show ${plural(earlier.length, "job")} from earlier years`} colSpan={columns}>
                {earlier.map((job) => (
                  <JobRow key={job.id} job={job} owner={owner} />
                ))}
              </FoldedRows>
            )}
            {money && (
              <tfoot>
                <tr>
                  <th scope="row" colSpan={4}>
                    Total
                    {money.parked > 0 && <span className={styles.footNote}> · parked jobs not counted</span>}
                  </th>
                  <td className={tableStyles.num}>{formatRupees(money.billed)}</td>
                  <td className={tableStyles.num}>{formatRupees(money.due)}</td>
                </tr>
              </tfoot>
            )}
          </DataTable>
        )}
      </div>
    </section>
  );
}

/** `rise`: its place in the list, for rows that rise once per visit. */
function JobRow({ job, owner, rise }: { job: ClientJobRow; owner: boolean; rise?: number }) {
  return (
    <tr className={rise !== undefined ? riseClass : undefined} style={rise !== undefined ? riseStyle(rise) : undefined}>
      <th scope="row">
        <Link href={`/jobs/${job.id}`} className={`${tableStyles.link} ${job.done ? styles.doneJob : ""}`}>
          {job.title}
        </Link>
      </th>
      <td className={styles.stageCell}>
        <StagePill stage={job.stage} />
        {job.note && <span className={styles.stageNote}>{job.note}</span>}
      </td>
      <td className={styles.nowrap}>{job.lead}</td>
      <td className={[styles.nowrap, job.deadline.soft && tableStyles.soft].filter(Boolean).join(" ")}>{job.deadline.text}</td>
      {owner && job.money && <MoneyCells {...job.money} />}
    </tr>
  );
}

/** Agreed and Balance. A parked job's money is shown quietly: it isn't counted in the total. */
function MoneyCells({ agreed, balance, overdue, counted }: NonNullable<ClientJobRow["money"]>) {
  const quiet = !counted ? tableStyles.soft : "";
  return (
    <>
      <td className={`${tableStyles.num} ${quiet}`}>{formatRupees(agreed)}</td>
      <td
        className={[tableStyles.num, overdue ? tableStyles.strong : balance <= 0 || !counted ? tableStyles.soft : ""]
          .filter(Boolean)
          .join(" ")}
      >
        {overdue && <DueDot label="Overdue" />}
        {balance < 0 ? `${formatRupees(-balance)} over` : formatRupees(balance)}
      </td>
    </>
  );
}
