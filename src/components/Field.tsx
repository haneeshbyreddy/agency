import type { ReactNode } from "react";
import styles from "./Field.module.css";

/** A label over one control. */
export function Field({ label, children, grow }: { label: string; children: ReactNode; grow?: boolean }) {
  return (
    <label className={[styles.field, grow && styles.grow].filter(Boolean).join(" ")}>
      <span className={styles.label}>{label}</span>
      {children}
    </label>
  );
}

/** What went wrong, said plainly, next to the thing it is about. */
export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p className={styles.error} role="alert">
      {children}
    </p>
  );
}

export const fieldStyles = styles;
