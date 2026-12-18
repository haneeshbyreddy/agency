import styles from "./layout.module.css";

/**
 * Page to page, the content fades in (Motion board: pages are places, not
 * cards to swipe). Then each page's title makes its own entrance. Searching
 * (a change of search params) doesn't remount this, so results never blink.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className={styles.enter}>{children}</div>;
}
