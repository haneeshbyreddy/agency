"use client";

import { useEffect, useState } from "react";
import { HeightTween } from "@/components/HeightTween";
import { Highlight } from "@/components/Highlight";
import { durationToken, prefersReducedMotion } from "@/lib/motion";
import styles from "./client.module.css";

type Overdue = { amount: string; on: string } | null;

const same = (a: Overdue, b: Overdue) => a?.amount === b?.amount && a?.on === b?.on;

/**
 * The balance card's one ask: "₹5,000 overdue on Wedding collection shoot".
 * When a payment clears it, the pink erases right to left and the quiet words
 * fade in after (Motion board, "the ask goes away"). No toast. With Reduce
 * Motion the words simply change.
 */
export function OverdueNote({ overdue, settled }: { overdue: Overdue; settled: string }) {
  const [was, setWas] = useState(overdue);
  // The ask that was just cleared, while its pink erases.
  const [erasing, setErasing] = useState<Overdue>(null);
  const [cleared, setCleared] = useState(false);

  // Adjust while rendering when the figure changes (React's own pattern), so only a change moves.
  if (!same(was, overdue)) {
    setWas(overdue);
    const clearedNow = !!was && !overdue;
    setErasing(clearedNow && !prefersReducedMotion() ? was : null);
    setCleared(clearedNow);
  }

  useEffect(() => {
    if (!erasing) return;
    const done = setTimeout(() => setErasing(null), durationToken("--dur-base"));
    return () => clearTimeout(done);
  }, [erasing]);

  const ask = erasing ?? overdue;
  // The quiet words are often a line shorter than the ask: the card eases to its new height rather than the page under it jumping.
  return (
    <HeightTween value={ask ? "ask" : "settled"}>
      {ask ? (
        // Same elements while it erases, so the swipe's width transitions to nothing.
        <>
          <Highlight draw erased={!!erasing}>
            {ask.amount} overdue
          </Highlight>{" "}
          on {ask.on}
        </>
      ) : (
        <span className={cleared ? styles.settledIn : undefined}>{settled}</span>
      )}
    </HeightTween>
  );
}
