"use client";

import { Button } from "@/components/Button";
import { agoWords } from "@/lib/dates";
import styles from "./form.module.css";

type Props = {
  /** Who saved first: "Haneesh". "You" when it was the same person in another tab. */
  by: string;
  /** What they changed, as the sentence needs it: "Anjali's salary", "the pay rules". */
  what: string;
  /** When they saved it (ISO). */
  at: string;
  /** Reload the latest values into the form. */
  onShowLatest: () => void;
};

/**
 * Two people changed the same thing. The second save is refused, so nothing is
 * written over: this says who got there first and when, and offers theirs.
 */
export function ConflictNote({ by, what, at, onShowLatest }: Props) {
  return (
    <div className={styles.conflict} role="alert">
      <p className={styles.conflictText}>
        <b>
          {by} changed {what} {agoWords(new Date(at))}.
        </b>{" "}
        Yours wasn&apos;t saved, so nothing was overwritten.
      </p>
      <Button variant="primary" size="small" onClick={onShowLatest}>
        Show the latest
      </Button>
    </div>
  );
}
