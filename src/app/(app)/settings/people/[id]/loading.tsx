import { LoadingPanel, PageLoading } from "@/components/PageLoading";
import styles from "@/components/settings/person/person.module.css";

/** While a person's page loads: "← People", a bar for their name and the line beside it, then their panels in the page's two columns. */
export default function Loading() {
  return (
    <PageLoading head="name" short side={[15]} label="Loading their page…">
      <div className={styles.grid}>
        <div className={styles.column}>
          <LoadingPanel height={440} />
        </div>
        <div className={styles.column}>
          <LoadingPanel height={300} />
        </div>
      </div>
    </PageLoading>
  );
}
