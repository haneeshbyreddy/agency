import type { Metadata } from "next";
import { Crumbs } from "@/components/Crumbs";
import { PageHead } from "@/components/PageHead";
import { InviteForm } from "@/components/settings/people/InviteForm";
import styles from "@/components/settings/people/people.module.css";
import { agencyToday, isoDay } from "@/lib/dates";
import { requireOwner } from "@/lib/viewer";

export const metadata: Metadata = { title: "Add someone" };

/**
 * Adding someone to the list: who they are, the Google address they'll sign
 * in with, when they join, their pay and their role. Nothing is sent: the
 * owner shares the note that appears once they're added. Owner only.
 */
export default async function InvitePage() {
  await requireOwner();
  return (
    <>
      <Crumbs trail={[{ href: "/settings/people", label: "People" }]} here="Add someone" />
      <section className={styles.inviteHead} aria-label="Add someone">
        <PageHead name="Add someone" tag="Settings · only owners">
          Add someone to the list.
        </PageHead>
      </section>
      <InviteForm today={isoDay(agencyToday())} />
    </>
  );
}
