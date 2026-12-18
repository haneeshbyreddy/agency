import type { ReactNode } from "react";
import styles from "./DataTable.module.css";

type DataTableProps = {
  children: ReactNode;
  /** Below this width the table scrolls sideways inside its panel, never the page. */
  minWidth?: number;
  /** Sit in its own white panel (a page section), or bare inside one that's already there. */
  panel?: boolean;
  /** Says what the table is, for screen readers. */
  label?: string;
  className?: string;
};

/**
 * A quiet table: a label header, faint row lines, no zebra stripes. Numbers
 * take `tableStyles.num` (tabular figures, right aligned). Never Bacasime.
 */
export function DataTable({ children, minWidth, panel, label, className }: DataTableProps) {
  const table = (
    <table className={[styles.table, className].filter(Boolean).join(" ")} style={minWidth ? { minWidth } : undefined} aria-label={label}>
      {children}
    </table>
  );
  return <div className={panel ? styles.panel : styles.scroll}>{table}</div>;
}

/** Cell classes: `num`, `soft` (quiet text), `strong`, `link` (a name that opens its page). */
export const tableStyles = styles;
