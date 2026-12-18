import { LoadingPanel, PageLoading } from "@/components/PageLoading";
import { SettingsTabs } from "@/components/SettingsTabs";
import styles from "@/components/settings/me/me.module.css";
import { findViewer } from "@/lib/viewer";

/**
 * Me while it loads: a still headline, the settings tabs for an owner (staff
 * have none), then the two panels, how the team sees you and your account.
 * The viewer is already read for the header.
 */
export default async function Loading() {
  const owner = (await findViewer())?.role === "owner";
  return (
    <PageLoading head="headline" side={[15]} label="Loading your profile…">
      {owner && <SettingsTabs />}
      <div className={owner ? `${styles.panels} ${styles.afterTabs}` : styles.panels}>
        <LoadingPanel height={440} />
        <LoadingPanel height={340} />
      </div>
    </PageLoading>
  );
}
