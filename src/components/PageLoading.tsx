"use client";

import { useEffect, useState } from "react";
import { durationToken } from "@/lib/motion";
import styles from "./PageLoading.module.css";

type PageLoadingProps = {
  /** The page's own title ("Lost."), so you know where you're going while it loads. Leave out when it isn't known yet (a job's name): a quiet bar stands in. */
  title?: string;
  /** For screen readers: "Loading the job…". Defaults to the title. */
  label?: string;
  long?: boolean;
  /** A page the nav names (Home, Clients, Files, Office): the nav's pill already says where you're going, so a still bar stands in for its headline. */
  headline?: boolean;
  /** Heights of the quiet placeholder panels under the title, in px. */
  blocks?: number[];
};

/**
 * A designed loading state. It appears only if loading takes a moment, so a
 * fast page never flashes it. Nothing loops or shimmers: the placeholders are
 * simply still until the page arrives.
 */
export function PageLoading({ title, label, long, headline, blocks = [160, 320] }: PageLoadingProps) {
  // Held back a beat by a timer, not only an animation delay, so it doesn't
  // flash with Reduce Motion on either (that switches animations off).
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), durationToken("--dur-slow"));
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={[styles.loading, headline && styles.headlineMode].filter(Boolean).join(" ")} role="status" hidden={!shown}>
      <span className="visually-hidden">{label ?? `Loading ${title?.replace(/\.$/, "") ?? "the page"}…`}</span>
      <div aria-hidden="true">
        {headline ? (
          <>
            <div className={styles.tagBar} />
            <div className={styles.headlineBar} />
          </>
        ) : title ? (
          <div className={[styles.title, long && styles.long].filter(Boolean).join(" ")}>{title}</div>
        ) : (
          <div className={[styles.titleBar, long && styles.long].filter(Boolean).join(" ")} />
        )}
        {!headline && <div className={styles.sentence} />}
        {blocks.map((h, i) => (
          <div key={i} className={styles.block} style={{ height: h }} />
        ))}
      </div>
    </div>
  );
}
