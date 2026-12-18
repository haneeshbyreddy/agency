import { LoadingPanel, PageLoading } from "@/components/PageLoading";
import styles from "@/components/settings/people/people.module.css";

/** "← People", a still headline and the form's panel. Its own, so People's rows don't stand in for it. */
export default function Loading() {
  return (
    <PageLoading head="headline" back label="Loading Add someone…">
      <div className={styles.inviteGrid}>
        <LoadingPanel height={520} />
      </div>
    </PageLoading>
  );
}
