import type { ComponentPropsWithoutRef, ElementType } from "react";
import styles from "./Panel.module.css";

type PanelProps<T extends ElementType> = { as?: T; padded?: boolean } & ComponentPropsWithoutRef<T>;

/** Layer 1: a white panel with a 1 px line. No shadow. */
export function Panel<T extends ElementType = "div">({ as, padded, className, ...rest }: PanelProps<T>) {
  const Tag = (as ?? "div") as ElementType;
  return <Tag className={[styles.panel, padded && styles.padded, className].filter(Boolean).join(" ")} {...rest} />;
}

/** A panel's small uppercase label: "FILES", "STAGE". */
export function PanelLabel({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className={styles.label}>
      {children}
    </h2>
  );
}

export const panelClass = styles.panel;
