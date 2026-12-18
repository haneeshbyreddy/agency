import type { CSSProperties, ReactNode } from "react";
import type { StageTone } from "@/lib/stages";
import { Bubble } from "./Bubble";
import styles from "./PageTitle.module.css";

type PageTitleProps = {
  /** "Today." (one word, 150px) or a long name (104px). */
  title: string;
  long?: boolean;
  /** The tilted white bubble: the date, or a count. */
  tag: string;
  /** On a job's own page the tag is its current stage, in that stage's pastel. */
  tagStage?: StageTone;
  /**
   * Where the bubble sits, as a fraction of the title's font size from the
   * left. Placed by hand per page, near the end of the title; scales with it.
   */
  tagAt: number;
  /** On a phone, hang the tag from the title's right edge instead: for a tag too long to sit at `tagAt`. */
  tagEndOnPhone?: boolean;
  /** Stands in for the title while it is edited in place (a job's name). Style it with `titleFieldClass`. */
  heading?: ReactNode;
  /** One sticker. Position it with `titleOffset()` so it scales with the title. */
  sticker?: ReactNode;
  /** The one sentence under the title. May hold at most one Highlight. */
  children: ReactNode;
  /** The sentence changes while you watch (Home's "marked in"): announce it. */
  live?: boolean;
  sentenceClassName?: string;
  className?: string;
};

export function PageTitle({ title, long, tag, tagStage, tagAt, tagEndOnPhone, heading, sticker, children, live, sentenceClassName, className }: PageTitleProps) {
  return (
    <div className={[styles.wrap, long && styles.long, className].filter(Boolean).join(" ")}>
      <Bubble
        size="small"
        stage={tagStage}
        className={[styles.tag, tagEndOnPhone && styles.tagEnd].filter(Boolean).join(" ")}
        style={{ ["--tag-at" as string]: tagAt }}
      >
        {tag}
      </Bubble>
      {sticker}
      {heading ?? <h1 className={styles.title}>{title}</h1>}
      <p className={[styles.sentence, sentenceClassName].filter(Boolean).join(" ")} aria-live={live ? "polite" : undefined}>
        {children}
      </p>
    </div>
  );
}

/** For a field standing in for the title: the same type, size and place. */
export const titleFieldClass = styles.field;

/** Position inside a PageTitle, in fractions of the title's font size, so it keeps its place when the title scales down. */
export function titleOffset(left: number, top?: number): CSSProperties {
  return {
    left: `calc(var(--title-size) * ${left})`,
    ...(top !== undefined && { top: `calc(var(--title-top) + var(--title-size) * ${top})` }),
  };
}
