import type { ComponentPropsWithoutRef, ElementType } from "react";
import styles from "./Panel.module.css";

type PanelProps<T extends ElementType> = { as?: T } & ComponentPropsWithoutRef<T>;

/** Layer 1: a white panel with a 1 px line. No shadow. */
export function Panel<T extends ElementType = "div">({ as, className, ...rest }: PanelProps<T>) {
  const Tag = (as ?? "div") as ElementType;
  return <Tag className={[styles.panel, className].filter(Boolean).join(" ")} {...rest} />;
}

export const panelClass = styles.panel;
