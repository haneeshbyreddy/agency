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

/** What went wrong, said plainly, next to the thing it is about. Ink and bold, never red. */
export function FormError({ children, id }: { children: ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} className={styles.error} role="alert">
      {children}
    </p>
  );
}

export const fieldStyles = styles;
