import { LoadingPanel, LoadingShape, PageLoading } from "@/components/PageLoading";
import styles from "@/components/files/files.module.css";

/** A still headline, the search box and its filters, then the results' panel. */
export default function Loading() {
  return (
    <PageLoading head="headline" label="Loading Files…">
      <div className={styles.searchArea}>
        <LoadingShape kind="search" />
        <LoadingShape kind="pills" count={7} className={styles.filters} />
      </div>
      <LoadingPanel height={560} className={styles.results} />
    </PageLoading>
  );
}
