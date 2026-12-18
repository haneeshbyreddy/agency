import type { CSSProperties, ReactNode } from "react";
import { Bubble } from "./Bubble";
import styles from "./PageTitle.module.css";

type PageTitleProps = {
  /** "Today." (one word, 150px) or a long name (104px). */
  title: string;
  long?: boolean;
  /** The tilted white bubble: the date, or a count. */
  tag: string;
  /**
   * Where the bubble sits, as a fraction of the title's font size from the
   * left. Placed by hand per page, near the end of the title; scales with it.
   */
  tagAt: number;
  /** One sticker. Position it with `titleOffset()` so it scales with the title. */
  sticker?: ReactNode;
  /** The one sentence under the title. May hold at most one Highlight. */
  children: ReactNode;
  /** The sentence changes while you watch (Home's "marked in"): announce it. */
  live?: boolean;
  sentenceClassName?: string;
};

export function PageTitle({ title, long, tag, tagAt, sticker, children, live, sentenceClassName }: PageTitleProps) {
  return (
    <div className={[styles.wrap, long && styles.long].filter(Boolean).join(" ")}>
      <Bubble size="small" className={styles.tag} style={titleOffset(tagAt)}>
        {tag}
      </Bubble>
      {sticker}
      <h1 className={styles.title}>{title}</h1>
      <p className={[styles.sentence, sentenceClassName].filter(Boolean).join(" ")} aria-live={live ? "polite" : undefined}>
        {children}
      </p>
    </div>
  );
}

/** Position inside a PageTitle, in fractions of the title's font size, so it keeps its place when the title scales down. */
export function titleOffset(left: number, top?: number): CSSProperties {
  return {
    left: `calc(var(--title-size) * ${left})`,
    ...(top !== undefined && { top: `calc(var(--title-top) + var(--title-size) * ${top})` }),
  };
}
