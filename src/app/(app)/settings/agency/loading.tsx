import { LoadingPanel, PageLoading } from "@/components/PageLoading";
import { SettingsTabs } from "@/components/SettingsTabs";
import styles from "@/components/settings/agency/agency.module.css";

/** A still headline, the settings tabs, then the page's two columns: the name, the week and holidays; pay and what changed. */
export default function Loading() {
  return (
    <PageLoading head="headline" lines={[1, 1]} side={[30]} label="Loading how the studio runs…">
      <SettingsTabs />
      <div className={styles.columns}>
        <div className={styles.column}>
          <LoadingPanel height={240} />
          <LoadingPanel height={180} />
        </div>
        <div className={styles.column}>
          <LoadingPanel height={460} />
        </div>
      </div>
    </PageLoading>
  );
}
