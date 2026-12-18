import type { ComponentPropsWithoutRef, ElementType } from "react";
import styles from "./Panel.module.css";

type PanelProps<T extends ElementType> = { as?: T; padded?: boolean } & ComponentPropsWithoutRef<T>;

/** Layer 1: a white panel with a 1 px line. No shadow. */
export function Panel<T extends ElementType = "div">({ as, padded, className, ...rest }: PanelProps<T>) {
  const Tag = (as ?? "div") as ElementType;
  return <Tag className={[styles.panel, padded && styles.padded, className].filter(Boolean).join(" ")} {...rest} />;
}

/**
 * A panel's small uppercase label: "FILES", "STAGE". The same label heads a
 * part inside a panel ("HISTORY" under Pay), as an h3.
 */
type PanelLabelProps = {
  id?: string;
  as?: "h2" | "h3";
  className?: string;
  /** -1 where the page moves the keyboard to it (a part that has just changed). */
  tabIndex?: number;
  ref?: React.Ref<HTMLHeadingElement>;
  children: React.ReactNode;
};

export function PanelLabel({ id, as: Tag = "h2", className, tabIndex, ref, children }: PanelLabelProps) {
  return (
    <Tag id={id} ref={ref} tabIndex={tabIndex} className={[styles.label, className].filter(Boolean).join(" ")}>
      {children}
    </Tag>
  );
}

export const panelClass = styles.panel;
