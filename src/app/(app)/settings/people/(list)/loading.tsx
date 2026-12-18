import { LoadingPanel, PageLoading } from "@/components/PageLoading";
import { SettingsTabs } from "@/components/SettingsTabs";
import styles from "@/components/settings/people/people.module.css";

/** A still headline, the settings tabs, then the panel where everyone's rows will be. */
export default function Loading() {
  return (
    <PageLoading head="headline" side={[56]} label="Loading People…">
      <SettingsTabs />
      <LoadingPanel rows={8} className={styles.table} />
    </PageLoading>
  );
}
