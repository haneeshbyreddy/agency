import { auth, devLoginEnabled, signIn } from "@/auth";
import { Avatar } from "@/components/Avatar";
import { PageTitle } from "@/components/PageTitle";
import { db } from "@/lib/db";
import styles from "./signin.module.css";

export const metadata = { title: "Sign in" };

async function signInAs(formData: FormData) {
  "use server";
  await signIn("dev", { personId: String(formData.get("personId") ?? ""), redirectTo: "/" });
}

export default async function SignInPage() {
  const session = await auth();
  const people = devLoginEnabled
    ? await db.person.findMany({
        where: { active: true },
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, initials: true, title: true },
      })
    : [];

  return (
    <main className={styles.main}>
      <PageTitle title="Hello." tag="Development sign-in" tagAt={1.53}>
        {devLoginEnabled ? "Who's this?" : "Sign-in isn't set up yet."}
      </PageTitle>
      {session?.user && <p className={styles.note}>You&apos;re signed in. Pick someone to switch.</p>}
      {people.length > 0 && (
        <ul className={styles.people}>
          {people.map((p) => (
            <li key={p.id}>
              <form action={signInAs}>
                <input type="hidden" name="personId" value={p.id} />
                <button type="submit" className={styles.person} aria-label={`${p.name}, ${p.title}`}>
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
