import type { ReactNode } from "react";
import { loadAgencyName } from "@/lib/agency";
import styles from "./Door.module.css";

type DoorProps = {
  /** What this state of the door is, for screen readers: "Sign in", "Not on the list". */
  label: string;
  /** The words: the title, its sentence and the one thing to do. */
  children: ReactNode;
  /** The HELLO I'M name tag beside them (under them on a phone). */
  tag: ReactNode;
};

/**
 * The door: the one playful page (sign-in and the welcome moment). It hangs
 * from the same paper bar as every page inside, with the wordmark and who the
 * workspace is for; the words on the left, the name tag on the right, and the
 * giant wordmark running off the bottom of the page.
 */
export async function Door({ label, children, tag }: DoorProps) {
  // The studio's own name, as set on Agency ("agency." until then).
  const name = await loadAgencyName();
  return (
    <div className={styles.door}>
      <header className={styles.bar}>
        <div className={styles.barIn}>
          <p className={styles.wordmark}>{name}.</p>
          <p className={styles.strap}>The studio&apos;s own workspace · only people the owner adds</p>
        </div>
      </header>
      <main className={styles.main}>
        <section aria-label={label} className={styles.words}>
          {children}
        </section>
        <div className={styles.tagSpot}>{tag}</div>
      </main>
      <div aria-hidden="true" className={styles.mark}>
        {name}.
      </div>
    </div>
  );
}
