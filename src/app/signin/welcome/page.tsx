import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/Button";
import { PageTitle } from "@/components/PageTitle";
import { Door } from "@/components/signin/Door";
import { NameTag } from "@/components/signin/NameTag";
import { OpenHomeSoon } from "@/components/signin/OpenHomeSoon";
import { greetingAt, isFreshSignIn } from "@/components/signin/doorWords";
import { currentToken } from "@/lib/auth/session";
import { agencyToday, formatLongDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/viewer";
import styles from "../signin.module.css";

// The welcome moment, after a fresh sign-in (Google, or the dev picker with
// welcome=1): the name tag drops in, their name writes itself in, and Home
// opens on its own. Only on a fresh sign-in, a session started in the last two
// minutes; any later visit goes straight Home, with no moment.

export const metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const viewer = await requireUser();
  const token = await currentToken();
  const session = token ? await db.session.findUnique({ where: { sessionToken: token }, select: { createdAt: true } }) : null;
  const now = new Date();
  if (!isFreshSignIn(session?.createdAt, now)) redirect("/");

  return (
    <Door label="Signed in" tag={<NameTag name={viewer.name} arriving />}>
      <PageTitle title={`${greetingAt(now)}, ${viewer.name}.`} long tag={formatLongDay(agencyToday(now))} tagAt={0.04}>
        You&apos;re on the list. Opening your day…
      </PageTitle>
      <div className={styles.later}>
        <ButtonLink href="/" replace variant="primary" size="large">
          Open Home
        </ButtonLink>
      </div>
      <OpenHomeSoon />
    </Door>
  );
}

export const dynamic = "force-dynamic";
