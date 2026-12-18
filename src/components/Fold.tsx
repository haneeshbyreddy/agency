import type { ReactNode } from "react";
import { linkClass } from "./Button";
import styles from "./Fold.module.css";

/**
 * Older lines one click away (progressive disclosure): "Show 3 earlier
 * changes", "Show 2 older files". The link is drawn like a LinkButton; once
 * open it gives its place to the lines, which fade in where it was (drawer,
 * quick). Tables fold their rows with FoldedRows instead.
 */
export function Fold({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <details className={[styles.fold, className].filter(Boolean).join(" ")}>
      <summary className={`${linkClass} ${styles.summary}`}>{label}</summary>
      {children}
    </details>
  );
}
