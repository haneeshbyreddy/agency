import styles from "./Divider.module.css";

/**
 * A line across the page between its parts: under the title, and between
 * titled sections. With the header's line it gives every page the same frame,
 * so the parts sit in rows instead of floating on the grid.
 */
export function Divider() {
  return <hr className={styles.rule} />;
}
