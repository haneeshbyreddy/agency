import { LoadingPanel, LoadingShape, PageLoading } from "@/components/PageLoading";
import styles from "@/components/client/client.module.css";
import { findViewer } from "@/lib/viewer";

/**
 * While a client's page loads: the crumbs and a bar for the name (it isn't
 * known yet), the owner's money strip (owners only), the jobs table, then
 * Files and Payments. The viewer is already read for the header.
 */
export default async function Loading() {
  const owner = (await findViewer())?.role === "owner";
  return (
    <PageLoading head="name" side={[15, 56]} label="Loading the client…">
      {owner && (
        <div className={styles.money}>
          <LoadingShape kind="bubble" />
          <div className={styles.cards}>
            <LoadingPanel height={152} />
            <LoadingPanel height={152} />
            <LoadingPanel height={152} />
          </div>
        </div>
      )}
      <div className={styles.jobs}>
        <LoadingShape kind="section" />
        {/* Staff have no money columns, so their table is a little shorter. */}
        <LoadingPanel height={owner ? 320 : 280} className={styles.tableSlot} />
      </div>
      <div className={styles.bottom}>
        <LoadingPanel height={400} />
        {owner && <LoadingPanel height={400} />}
      </div>
    </PageLoading>
  );
}
