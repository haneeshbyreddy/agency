"use client";

import { useState } from "react";
import styles from "./ChangingFigure.module.css";

/**
 * A figure that shows which way it changed: the old value slides up and out
 * as the new one slides in (Motion board, "a number changes"). Never on page
 * load: a count-up there would be decoration. Style the type on the parent.
 */
export function ChangingFigure({ value, className }: { value: string; className?: string }) {
  // Adjust state while rendering when the prop changes (React's own pattern), so only a change moves.
  const [shown, setShown] = useState<{ value: string; was: string | null }>({ value, was: null });
  if (shown.value !== value) setShown({ value, was: shown.value });

  return (
    <span className={[styles.figure, className].filter(Boolean).join(" ")} aria-live="polite">
      {shown.was !== null && (
        <span key={`was-${shown.was}`} aria-hidden="true" className={styles.leave} onAnimationEnd={() => setShown((s) => ({ ...s, was: null }))}>
          {shown.was}
        </span>
      )}
      <span key={shown.value} className={shown.was !== null ? styles.arrive : undefined}>
        {value}
      </span>
    </span>
  );
}
