import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/PageTitle";
import { LeavePanel } from "@/components/settings/person/LeavePanel";
import { LoginPanel } from "@/components/settings/person/LoginPanel";
import { OwnWrites } from "@/components/settings/person/OwnWrites";
import { PayPanel } from "@/components/settings/person/PayPanel";
import { ProfilePanel } from "@/components/settings/person/ProfilePanel";
import { RolePanel } from "@/components/settings/person/RolePanel";
import styles from "@/components/settings/person/person.module.css";
import { findViewer, requireOwner } from "@/lib/viewer";
import { findPersonName, loadPersonPage } from "./load";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  // Names only for owners; anyone else gets "Lost." from the layout anyway.
  const viewer = await findViewer();
  if (viewer?.role !== "owner") return { title: "Not here" };
  return { title: (await findPersonName(id)) ?? "Not here" };
}

/** "Lost.", "Stuck.": big titles end in a full stop. A person's name does too. */
const withStop = (title: string) => (/[.!?]$/.test(title) ? title : `${title}.`);

/**
 * One person, for owners: who they are, what they can see, what they're paid
 * and since when, their paid leave, and closing (or reopening) their login.
 * Owner only: the people layout answers staff with "Lost.", and the loader
 * and every action check again.
 */
export default async function PersonPage({ params }: Props) {
  const viewer = await requireOwner();
  const { id } = await params;
  const page = await loadPersonPage(viewer, id);
  if (!page) notFound();
  const closed = page.status === "closed";

  return (
    <OwnWrites>
      <Link href="/settings/people" className={`${styles.link} ${styles.back}`}>
        ← People
      </Link>

      <section className={styles.hero} aria-label="This person">
        <PageTitle
          title={withStop(page.fullName)}
          long
          tag={page.tag}
          tagAt={0.04}
          className={styles.heroTitle}
          sentenceClassName={page.sentence ? undefined : styles.noSentence}
        >
          {page.sentence}
        </PageTitle>
        <p className={styles.side}>{page.side}</p>
      </section>

      <div className={styles.grid}>
        <div className={styles.column}>
          <ProfilePanel personId={page.id} name={page.name} isYou={page.isYou} profile={page.profile} />
          <RolePanel personId={page.id} name={page.name} isYou={page.isYou} closed={closed} role={page.role.value} problem={page.role.problem} />
        </div>
        <div className={styles.column}>
          <PayPanel personId={page.id} name={page.name} isYou={page.isYou} pay={page.pay} />
          <LeavePanel personId={page.id} name={page.name} isYou={page.isYou} leave={page.leave} />
        </div>
      </div>

      <LoginPanel personId={page.id} name={page.name} isYou={page.isYou} closed={closed} login={page.login} />
    </OwnWrites>
  );
}
