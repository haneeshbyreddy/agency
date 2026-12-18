import type { ReactNode } from "react";
import { Bubble } from "./Bubble";
import styles from "./PageHead.module.css";
import { Sticker, type StickerName } from "./Sticker";

type PageHeadProps = {
  /** The page's name ("Today"). The nav already shows it, so it is said to screen readers only. */
  name: string;
  /** The tilted white bubble: the date, or a count. */
  tag: string;
  /** One sticker, landing just past the bubble. */
  sticker?: StickerName;
  /** The headline: what this page says to you today. May hold at most one Highlight. */
  children: ReactNode;
  /** The headline changes while you watch (Home's "marked in"): announce it. */
  live?: boolean;
  headlineClassName?: string;
};

/**
 * The top of a page the nav names (Home, Clients, Files, Office). The nav's
 * filled pill already says where you are, so there is no big page word: the
 * sentence that says what needs you is the headline, in the display face,
 * with the tag bubble and the sticker riding on it.
 */
export function PageHead({ name, tag, sticker, children, live, headlineClassName }: PageHeadProps) {
  return (
    <div className={styles.head}>
      <h1 className="visually-hidden">{name}</h1>
      <div className={styles.tagRow}>
        <Bubble size="small" className={styles.tag}>
          {tag}
        </Bubble>
        {sticker && <Sticker name={sticker} tilt={10} className={styles.sticker} />}
      </div>
      <p className={[styles.headline, headlineClassName].filter(Boolean).join(" ")} aria-live={live ? "polite" : undefined}>
        {children}
      </p>
    </div>
  );
}

/** The row PageHead sits in (`row`), its side column for the page's one button (`side`), and a quiet line there (`note`). */
export const pageHeadStyles = { row: styles.row, side: styles.side, note: styles.note };
