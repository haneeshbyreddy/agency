import type { ReactNode } from "react";
import type { StageTone } from "@/lib/stages";
import { Bubble } from "./Bubble";
import styles from "./PageTitle.module.css";

type PageTitleProps = {
  /** "Lost." (one word, 150px) or a long name on its own page (104px). Pages the nav names use PageHead instead. */
  title: string;
  long?: boolean;
  /** The tilted white bubble: the date, or a count. */
  tag: string;
  /** On a job's own page the tag is its current stage, in that stage's pastel. */
  tagStage?: StageTone;
  /**
   * Where the bubble sits, as a fraction of the title's font size from the
   * left. Placed by hand per page; scales with the title.
   */
  tagAt: number;
  /** Stands in for the title while it is edited in place (a job's name). Style it with `titleFieldClass`. */
  heading?: ReactNode;
  /** The one sentence under the title. May hold at most one Highlight. */
  children: ReactNode;
  /** The sentence changes while you watch (Home's "marked in"): announce it. */
  live?: boolean;
  sentenceClassName?: string;
  className?: string;
};

export function PageTitle({ title, long, tag, tagStage, tagAt, heading, children, live, sentenceClassName, className }: PageTitleProps) {
  return (
    <div className={[styles.wrap, long && styles.long, className].filter(Boolean).join(" ")}>
      <Bubble
        size="small"
        stage={tagStage}
        className={styles.tag}
        style={{ ["--tag-at" as string]: tagAt }}
      >
        {tag}
      </Bubble>
      {heading ? (
        <>
          {/* The page keeps its heading while a field stands in for it. */}
          <h1 className="visually-hidden">{title}</h1>
          {heading}
        </>
      ) : (
        <h1 className={styles.title}>{title}</h1>
      )}
      <p className={[styles.sentence, sentenceClassName].filter(Boolean).join(" ")} aria-live={live ? "polite" : undefined}>
        {children}
      </p>
    </div>
  );
}

/** For a field standing in for the title: the same type, size and place. */
export const titleFieldClass = styles.field;
