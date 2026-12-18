import Link from "next/link";
import { redirect } from "next/navigation";
import { devLoginEnabled } from "@/auth";
import { Button } from "@/components/Button";
import { PageTitle } from "@/components/PageTitle";
import { CopyNote } from "@/components/signin/CopyNote";
import { Door } from "@/components/signin/Door";
import { NameTag } from "@/components/signin/NameTag";
import { closedOnWords, doorStateFrom, noteForOwner, oneParam, type DoorState } from "@/components/signin/doorWords";
import { openNote } from "@/lib/auth/note";
import { agencyToday, formatLongDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { findViewer } from "@/lib/viewer";
import { continueWithGoogle } from "./actions";
import styles from "./signin.module.css";

// The door. One page, five states, read from the address:
//   /signin                      Come on in.
//   /signin?state=signed-out     Come on in, "Signed out. See you soon."
//   /signin?state=not-listed&note=…   Not on the list yet. (the address they tried)
//   /signin?state=closed&note=…       This login is closed. (whose it was)
//   /signin?state=stuck, or any ?error= from Auth.js: Stuck.
// The note is the address, sealed (src/lib/auth/note.ts): it opens for ten
// minutes, and a missing, damaged or old one shows the state without it.

export const metadata = { title: "Sign in" };

/** The bubble sits over the first letters of the title, as on the board. */
const TAG_AT = 0.04;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const state = doorStateFrom(params);
  // Already in: the door has nothing to say, so straight to Home.
  if ((state === "come-in" || state === "signed-out") && (await findViewer())) redirect("/");

  const now = new Date();
  const today = formatLongDay(agencyToday(now));
  const email = state === "not-listed" || state === "closed" ? openNote(oneParam(params.note)) : null;

  if (state === "not-listed") return <NotListed email={email} today={today} />;
  if (state === "closed") {
    const person = email
      ? await db.person.findUnique({ where: { email }, select: { name: true, status: true, closedAt: true } })
      : null;
    // Only a login that is still closed: one reopened since says nothing here.
    const closed = person?.status === "closed" ? person : null;
    return <Closed name={closed?.name ?? null} tag={closed?.closedAt ? closedOnWords(closed.closedAt, now) : today} />;
  }
  if (state === "stuck") return <Stuck />;
  return <ComeIn tag={state === "signed-out" ? "Signed out. See you soon." : today} state={state} />;
}

export const dynamic = "force-dynamic";

function ComeIn({ tag, state }: { tag: string; state: DoorState }) {
  return (
    <Door label={state === "signed-out" ? "Signed out" : "Sign in"} tag={<NameTag />}>
      <PageTitle title="Come on in." long tag={tag} tagAt={TAG_AT}>
        Use the Google account the owner added for you. There&apos;s no password to remember here.
      </PageTitle>
      <form action={continueWithGoogle} className={styles.actions}>
        <Button type="submit" variant="primary" size="large">
          <span aria-hidden="true" className={styles.g}>
            G
          </span>
          Continue with Google
        </Button>
        <span className={styles.hint}>First time? Use the address in the owner&apos;s WhatsApp message.</span>
      </form>
      <DevSignIn />
    </Door>
  );
}

function NotListed({ email, today }: { email: string | null; today: string }) {
  return (
    <Door label="Not on the list" tag={<NameTag unknown />}>
      <PageTitle title="Not on the list yet." long tag={email ?? today} tagAt={TAG_AT}>
        This Google account isn&apos;t one the owner has added. Ask them to add this exact address in People, or try the account they added.
      </PageTitle>
      <div className={styles.actions}>
        {/* Google is asked to let them pick an account (prompt: select_account, src/auth.ts). */}
        <form action={continueWithGoogle}>
          <Button type="submit" variant="primary" size="large">
            Try another Google account
          </Button>
        </form>
        {email && <CopyNote note={noteForOwner(email)} noteId="note-for-owner" />}
      </div>
      {email && (
        <p className={`${styles.hint} ${styles.under}`}>
          The note reads: “<span id="note-for-owner">{noteForOwner(email)}</span>”
        </p>
      )}
      <DevSignIn />
    </Door>
  );
}

function Closed({ name, tag }: { name: string | null; tag: string }) {
  return (
    <Door label="Login closed" tag={<NameTag name={name} closed />}>
      <PageTitle title="This login is closed." long tag={tag} tagAt={TAG_AT}>
        The owner closed this login. Everything you made stays safe with the agency. If this is a mistake, ask them to reopen it.
      </PageTitle>
      <form action={continueWithGoogle} className={styles.actions}>
        <Button type="submit" size="large">
          Use another Google account
        </Button>
      </form>
      <DevSignIn />
    </Door>
  );
}

function Stuck() {
  return (
    <Door label="Google didn't answer" tag={<NameTag />}>
      <PageTitle title="Stuck." tag="Nothing was changed" tagAt={TAG_AT}>
        Google didn&apos;t answer, or the sign-in was cancelled. Try once more.
      </PageTitle>
      <form action={continueWithGoogle} className={styles.actions}>
        <Button type="submit" variant="primary" size="large">
          Try again
        </Button>
      </form>
      <DevSignIn />
    </Door>
  );
}

/** Development only (AUTH_DEV_LOGIN=1, never in production): one quiet way to the "sign in as" picker. */
function DevSignIn() {
  if (!devLoginEnabled) return null;
  return (
    <p className={styles.dev}>
      <Link href="/signin/dev" className={styles.devLink}>
        Development sign-in
      </Link>
    </p>
  );
}
