"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Highlight } from "@/components/Highlight";
import { durationToken, prefersReducedMotion } from "@/lib/motion";
import styles from "./home.module.css";

type AskNoteProps = {
  /** The words that need the owner, highlighted; null once nothing does. */
  marked: string | null;
  /** What the note says when nothing needs them: "Nothing to answer". */
  done: string;
  /** Plain words before the highlight: "Longest wait: ". */
  before?: string;
  /** Where the ask is answered (Office). */
  href?: string;
};

type Phase = "erasing" | "fading";

/**
 * A summary card's note. When the ask is answered while Home is open (Home
 * refreshes when you come back to it), the pink erases right to left, then
 * the words fade to the new ones (Motion board: "the ask goes away"), as Mark
 * in does. No toast: no pink left is the good news. With Reduce Motion the new
 * words are simply there.
 */
export function AskNote({ marked, done, before, href }: AskNoteProps) {
  // What was asked a moment ago, kept on screen while it erases. Adjusted while rendering, so only a change moves.
  const [shown, setShown] = useState<{ marked: string | null; leaving: string | null }>({ marked, leaving: null });
  const [phase, setPhase] = useState<Phase>("erasing");
  if (shown.marked !== marked) {
    setShown({ marked, leaving: marked === null && !prefersReducedMotion() ? shown.marked : null });
    setPhase("erasing");
  }

  const leaving = shown.leaving;
  useEffect(() => {
    if (leaving === null) return;
    const fade = setTimeout(() => setPhase("fading"), durationToken("--dur-base"));
    const end = setTimeout(
      () => setShown((s) => ({ ...s, leaving: null })),
      durationToken("--dur-base") + durationToken("--dur-quick"),
    );
    return () => {
      clearTimeout(fade);
      clearTimeout(end);
    };
  }, [leaving]);

  const words = marked ?? leaving;
  if (words === null) return <span className={styles.noteWords}>{done}</span>;

  const mark = <Highlight erased={marked === null}>{words}</Highlight>;
  return (
    <span className={[styles.noteWords, marked === null && phase === "fading" && styles.noteFading].filter(Boolean).join(" ")}>
      {before}
      {href ? (
        <Link href={href} className={styles.noteLink}>
          {mark}
        </Link>
      ) : (
        mark
      )}
    </span>
  );
}
