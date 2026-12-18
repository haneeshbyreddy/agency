import { LoadingPanel, PageLoading } from "@/components/PageLoading";
import styles from "@/components/job/job.module.css";

/**
 * While a job's page loads: the crumbs, a bar for the name (it isn't known
 * yet) and its side, then Files and Stage in the main column, People in the
 * side one, in the page's own columns.
 */
export default function Loading() {
  return (
    <PageLoading head="name" side={[15, 44]} label="Loading the job…">
      <div className={styles.columns}>
        <div className={styles.main}>
          <LoadingPanel height={300} />
          <LoadingPanel height={240} />
        </div>
        <div className={styles.side}>
          <LoadingPanel height={210} />
        </div>
      </div>
    </PageLoading>
  );
}
