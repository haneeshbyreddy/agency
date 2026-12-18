"use client";

import { useEffect, useState } from "react";
import { durationToken } from "@/lib/motion";
import styles from "./MeLoading.module.css";

/**
 * Me while it loads: a still bar for the headline, then the two panels in
 * their shape (the avatar and the fields, the account's rows). Shown only if
 * the page takes longer than --dur-slow, as PageLoading is; nothing shimmers.
 */
export function MeLoading() {
  // A timer, not only an animation delay, so it doesn't flash with Reduce Motion on either.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), durationToken("--dur-slow"));
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={styles.loading} role="status" hidden={!shown}>
      <span className="visually-hidden">Loading your profile…</span>
      <div aria-hidden="true">
        <div className={styles.tagBar} />
        <div className={styles.headlineBar} />
        <div className={styles.panels}>
          <div className={styles.panel}>
            <div className={styles.label} />
            <div className={styles.look}>
              <span className={styles.avatar} />
              <span className={styles.bar} style={{ width: "40%" }} />
            </div>
            <div className={styles.fields}>
              <span className={styles.field} />
              <span className={styles.field} />
              <span className={`${styles.field} ${styles.wide}`} />
            </div>
          </div>
          <div className={styles.panel}>
            <div className={styles.label} />
            {[55, 35, 30, 60].map((w, i) => (
              <div key={i} className={styles.row}>
                <span className={styles.bar} style={{ width: "24%" }} />
                <span className={styles.bar} style={{ width: `${w}%` }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
