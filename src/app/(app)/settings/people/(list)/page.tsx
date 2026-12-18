import type { Metadata } from "next";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Highlight } from "@/components/Highlight";
import { PageHead } from "@/components/PageHead";
import { SettingsTabs } from "@/components/SettingsTabs";
import { ClosedLogins } from "@/components/settings/people/ClosedLogins";
import { PeopleTable } from "@/components/settings/people/PeopleTable";
import styles from "@/components/settings/people/people.module.css";
import { agencyToday } from "@/lib/dates";
import { loadPeoplePage, type PeopleSentence } from "@/lib/people";
import { requireOwner } from "@/lib/viewer";

export const metadata: Metadata = { title: "People" };

/**
 * The owner's list of everyone: role, pay, paid leave and who hasn't signed
 * in yet. Owner only: the area's layout already answers staff with "Lost.",
 * and the page checks again before it reads a salary.
 */
export default async function PeoplePage() {
  const viewer = await requireOwner();
  const page = await loadPeoplePage(viewer, agencyToday());

  return (
    <>
      <section className={styles.hero} aria-label="People">
        <PageHead name="People" tag="Settings · only owners">
          <Sentence sentence={page.sentence} />
        </PageHead>
        <div className={styles.heroAction}>
          <ButtonLink href="/settings/people/new" variant="primary" size="large">
            Invite someone
          </ButtonLink>
        </div>
      </section>

      <div className={styles.tabs}>
        <SettingsTabs />
      </div>

      <PeopleTable rows={page.rows} />
      {page.sentence.kind === "just-you" ? (
        <div className={styles.empty}>
          <EmptyState>Add the team, one Google address each. They&apos;ll sign in with Google, no passwords.</EmptyState>
        </div>
      ) : (
        <p className={styles.footnote}>Owners are not on the pay run unless you give them a salary. Click anyone to change their role, pay or leave.</p>
      )}

      <ClosedLogins lines={page.closed} />
    </>
  );
}

/** Pink only on the part that needs the owner, and only when someone invited hasn't come in yet. */
function Sentence({ sentence }: { sentence: PeopleSentence }) {
  if (sentence.kind === "just-you") return "Just you so far.";
  if (!sentence.waiting) return `${sentence.count} Everyone has signed in.`;
  return (
    <>
      {sentence.count} {sentence.waiting.who} {sentence.waiting.verb}{" "}
      <Highlight dot draw>
        signed in yet
      </Highlight>
      .
    </>
  );
}
