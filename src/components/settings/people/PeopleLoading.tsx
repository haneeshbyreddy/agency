"use client";

import { useEffect, useState } from "react";
import { durationToken } from "@/lib/motion";
import styles from "./people.module.css";

/** Bars of different lengths, so the rows read as names and figures, not a pattern. */
const ROWS = [
  [40, 14],
  [32, 12],
  [45, 16],
  [36, 12],
  [42, 14],
];

/**
 * People while it loads: a still bar for the headline, the tabs, and still
 * rows (an avatar circle and two bars). Shown only if the page takes longer
 * than --dur-slow, as PageLoading does; nothing loops or shimmers.
 */
export function PeopleLoading() {
  // A timer, not an animation delay, so it doesn't flash with Reduce Motion on either.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), durationToken("--dur-slow"));
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={styles.loading} role="status" hidden={!shown}>
      <span className="visually-hidden">Loading People…</span>
      <div aria-hidden="true">
        <div className={styles.loadTag} />
        <div className={styles.loadHeadline} />
        <div className={styles.loadTabs} />
        <div className={styles.loadPanel}>
          {ROWS.map(([name, figure], i) => (
            <div key={i} className={styles.loadRow}>
              <span className={styles.loadAvatar} />
              <span className={styles.loadBar} style={{ width: `${name}%` }} />
              <span className={`${styles.loadBar} ${styles.loadBarEnd}`} style={{ width: `${figure}%` }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
