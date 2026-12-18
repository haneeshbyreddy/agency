import { devLoginEnabled } from "@/auth";
import { Avatar } from "@/components/Avatar";
import { PageTitle } from "@/components/PageTitle";
import { db } from "@/lib/db";
import { findViewer } from "@/lib/viewer";
import { notFound } from "next/navigation";
import { signInAs } from "../actions";
import styles from "./dev.module.css";

// The development-only "sign in as" picker. It exists only when
// AUTH_DEV_LOGIN=1 and NODE_ENV isn't production (src/auth.ts), and the app
// refuses to start in production with it set (src/lib/auth/devGuard.ts).
// Anywhere else this address is "Lost.".

export const metadata = { title: "Sign in as" };

export default async function DevSignInPage() {
  if (!devLoginEnabled) notFound();
  const viewer = await findViewer();
  const people = await db.person.findMany({
    where: { status: { not: "closed" } },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, initials: true, title: true },
  });

  return (
    <main className={styles.main}>
      <PageTitle title="Hello." tag="Development sign-in" tagAt={1.53}>
        Who&apos;s this?
      </PageTitle>
      {viewer && (
        <p className={styles.note}>
          You&apos;re signed in. Pick someone to switch.
        </p>
      )}
      {people.length > 0 && (
        <ul className={styles.people}>
          {people.map((p) => (
            <li key={p.id}>
              <form action={signInAs}>
                <input type="hidden" name="personId" value={p.id} />
                <button
                  type="submit"
                  className={styles.person}
                  aria-label={`${p.name}, ${p.title}`}
                >
                  <Avatar initials={p.initials} />
                  <span className={styles.names}>
                    <span className={styles.name}>{p.name}</span>
                    <span className={styles.role}>{p.title}</span>
                  </span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export const dynamic = "force-dynamic";
