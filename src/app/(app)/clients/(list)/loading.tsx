import { LoadingPanel, LoadingShape, PageLoading } from "@/components/PageLoading";
import styles from "@/components/clients/clients.module.css";

/** A still headline, the sort pills, then two rows of still cards where the clients will be. */
export default function Loading() {
  return (
    <PageLoading head="headline" lines={[2, 3]} side={[56, 15]} label="Loading Clients…">
      <LoadingShape kind="pills" count={4} className={styles.sort} />
      <div className={styles.grid}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <LoadingPanel key={i} height={180} />
        ))}
      </div>
    </PageLoading>
  );
}
