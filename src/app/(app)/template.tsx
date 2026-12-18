"use client";

import { useState, useSyncExternalStore } from "react";
import styles from "./layout.module.css";

const noChanges = () => () => {};

/**
 * Page to page, the content fades in (Motion board: pages are places, not
 * cards to swipe). Then each page's title makes its own entrance. Searching
 * (a change of search params) doesn't remount this, so results never blink.
 *
 * The first page of a visit (a link from WhatsApp, a reload) has nothing to
 * move from: it arrives as the server drew it, there from the first paint,
 * and only its opening moves. A page drawn here in the browser is a move
 * from another page, and fades in.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  // true on the server and while hydrating what it sent; false for a page the browser draws itself.
  const fromServer = useSyncExternalStore(noChanges, () => false, () => true);
  const [moved] = useState(!fromServer);
  return <div className={moved ? styles.enter : undefined}>{children}</div>;
}
