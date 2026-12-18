import type { ReactNode } from "react";
import styles from "./EmptyState.module.css";

type EmptyStateProps = {
  /** One plain sentence: what isn't here, and what to do about it. */
  children: ReactNode;
  /** One way forward, if there is one (a button or a link). */
  action?: ReactNode;
  /** Inside a panel that already has its own edge, or a panel of its own. */
  bare?: boolean;
  /** One quiet line under a panel's label, where its list would be: "No files yet." */
  inline?: boolean;
  /** For an inline line among smaller rows (a job's payments, its helpers): the panel sets its size and place. */
  className?: string;
};

/**
 * A designed empty state: calm, one sentence, one way forward. No pink:
 * nothing here needs anyone. Plain text, not a live region: it is part of the
 * page, read in its place. Where a list empties while you look (Files'
 * search), the page has its own polite count.
 */
export function EmptyState({ children, action, bare, inline, className }: EmptyStateProps) {
  if (inline) {
    return (
      <p className={[styles.inline, className].filter(Boolean).join(" ")}>
        {children}
      </p>
    );
  }
  return (
    <div className={[styles.empty, !bare && styles.panel].filter(Boolean).join(" ")}>
      <p className={styles.text}>{children}</p>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
