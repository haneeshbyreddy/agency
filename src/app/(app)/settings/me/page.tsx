import { PageHead, pageHeadStyles } from "@/components/PageHead";
import { SettingsTabs } from "@/components/SettingsTabs";
import { AccountPanel } from "@/components/settings/me/AccountPanel";
import { ProfilePanel } from "@/components/settings/me/ProfilePanel";
import styles from "@/components/settings/me/me.module.css";
import { requireUser } from "@/lib/viewer";
import { loadMe } from "./loadMe";

export const metadata = { title: "Your profile" };

/** Who else may change this page, said plainly beside the headline. */
function whoChanges(owner: boolean, otherOwners: number): string {
  if (!owner) return "Only you and the owners can change this page";
  return otherOwners > 0 ? "Only you and the other owners can change this page" : "Only you can change this page";
}

/**
 * Me, from "Your profile" in the avatar menu: everyone's own page. How the
 * team sees you (avatar, names, phone), which you change, and your account
 * (address, role, joining, paid leave), which an owner changes. Owners have
 * People and Agency a tab away; staff have only this, so no tabs.
 */
export default async function MePage() {
  const viewer = await requireUser();
  const owner = viewer.role === "owner";
  const { form, account, otherOwners } = await loadMe(viewer);

  return (
    <>
      <section className={pageHeadStyles.row} aria-label="Your profile">
        <PageHead name="Your profile" tag="Your profile">
          This is how the team sees you.
        </PageHead>
        <div className={pageHeadStyles.side}>
          <p className={pageHeadStyles.note}>{whoChanges(owner, otherOwners)}</p>
        </div>
      </section>

      {owner && <SettingsTabs />}

      <div className={owner ? `${styles.panels} ${styles.afterTabs}` : styles.panels}>
        <ProfilePanel form={form} />
        <AccountPanel {...account} />
      </div>
    </>
  );
}
