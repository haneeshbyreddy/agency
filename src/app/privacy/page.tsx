import { TextLink } from "@/components/Button";
import { PageTitle } from "@/components/PageTitle";
import { Panel, PanelLabel } from "@/components/Panel";
import layout from "../(app)/layout.module.css";
import styles from "./privacy.module.css";

// What the app keeps, in plain words. Google's sign-in screen links here, so
// it opens for anyone, signed in or not (src/proxy.ts lets it through).

export const metadata = { title: "Privacy" };

const PARTS = [
  {
    label: "From Google",
    words:
      "When you sign in, Google gives the app your name, your email address and your profile photo. Nothing else: not your contacts, your mail or your Drive.",
  },
  {
    label: "What is kept",
    words:
      "Your name, your address, your photo if you choose to show it, and the studio’s own work: jobs, clients, links to files, attendance, leave and pay.",
  },
  {
    label: "Who sees it",
    words: "Only the people on the studio’s list. Pay and client money are for the owners alone.",
  },
  {
    label: "What is never done",
    words: "Nothing is sold, shared with anyone else or used for ads, and nothing tracks you.",
  },
  {
    label: "Where it lives",
    words: "In a database in Mumbai (Supabase), with the pages served by Vercel.",
  },
  {
    label: "Leaving",
    words: "Ask the studio’s owner to close your login. Questions about what is kept go to them too.",
  },
];

export default function PrivacyPage() {
  return (
    <div className={layout.page}>
      <main id="main" className={layout.main}>
        <div className={styles.privacy}>
          <PageTitle title="Privacy." tag="What this app keeps" tagAt={1.6}>
            A workspace for one studio. Only people the owner adds can sign in.
          </PageTitle>
          <Panel padded className={styles.panel}>
            {PARTS.map((part) => (
              <section key={part.label} className={styles.part}>
                <PanelLabel>{part.label}</PanelLabel>
                <p className={styles.words}>{part.words}</p>
              </section>
            ))}
          </Panel>
          <TextLink href="/signin" className={styles.back}>
            Go to sign in
          </TextLink>
        </div>
      </main>
    </div>
  );
}
