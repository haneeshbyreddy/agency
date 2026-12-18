import type { ReactNode } from "react";
import styles from "./Highlight.module.css";

type HighlightProps = {
  children: ReactNode;
  /** Adds the pink dot: the thing is waiting on the person looking. */
  dot?: boolean;
  /** Draw the swipe on arrival (page titles). */
  draw?: boolean;
  /** Erase it, right to left, when the ask is done. */
  erased?: boolean;
};

/**
 * The pink swipe behind words that need the viewer. With DueDot, the only way
 * pink gets on screen. If nothing needs the viewer, don't render one.
 */
export function Highlight({ children, dot, draw, erased }: HighlightProps) {
  const cls = [styles.hl, dot && styles.dot, draw && styles.draw, erased && styles.erased].filter(Boolean).join(" ");
  return <mark className={cls}>{children}</mark>;
}

/** Small pink dot before an overdue amount or a waiting item. */
export function DueDot({ label }: { label?: string }) {
  return <span className={styles.dueDot} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
