import type { ReactNode } from "react";
import styles from "./Drawer.module.css";

type DrawerProps = {
  /** "Parked (2)", "Closed logins (1)" */
  title: ReactNode;
  /** Quiet words after the title: what lives in here. */
  hint: string;
  /** A small drawn icon before the title (Parked's paperclip). */
  icon?: ReactNode;
  /** The drawer's contents; they set their own layout inside the drawer's padding. */
  children: ReactNode;
  className?: string;
};

/**
 * A dashed drawer at the bottom of a page for what is out of everyone's way
 * (parked jobs on Home, closed logins on People). Closed by default; the
 * whole closed drawer is the thing you press. Nothing in it is gone.
 */
export function Drawer({ title, hint, icon, children, className }: DrawerProps) {
  return (
    <details className={styles.drawer}>
      <summary className={styles.summary}>
        {icon}
        {title}
        <span className={styles.hint}>{hint}</span>
      </summary>
      <div className={[styles.body, className].filter(Boolean).join(" ")}>{children}</div>
    </details>
  );
}

export const drawerStyles = styles;
