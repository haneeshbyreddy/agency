import type { CSSProperties, ReactNode } from "react";
import crumbStyles from "./Crumbs.module.css";
import headStyles from "./PageHead.module.css";
import styles from "./PageLoading.module.css";
import titleStyles from "./PageTitle.module.css";

type PageLoadingProps = {
  /** For screen readers: "Loading the job…". */
  label: string;
  /**
   * "headline": a page that opens with a PageHead (the nav's pages and the
   * settings): a still bar for the tag and one for the headline.
   * "name": a page with a name of its own (a job, a client, a person): the
   * line above it, the tag, a bar as tall as the name, and the sentence. The
   * name isn't known yet, so a bar stands in for it.
   */
  head: "headline" | "name";
  /** A headline under a line of its own ("← People" on Invite), not straight under the header. */
  back?: boolean;
  /** How many lines the headline takes on a laptop (1) and on a phone (2): a page whose headline is long says so. */
  lines?: [laptop: number, phone: number];
  /** The head's side, beside the headline or the name (the page's button, a quiet note, the links over it), as heights top to bottom. On a phone it sits under. */
  side?: number[];
  /** A "name" page with a short name (a person's) and no sentence under it: one line, even on a phone. */
  short?: boolean;
  /**
   * The page's parts, built with the page's own layout classes and still
   * panels (LoadingPanel, LoadingShape), so each lands where the real one will.
   */
  children?: ReactNode;
};

/**
 * A designed loading state (CLAUDE.md §4). It waits --dur-slow before it
 * shows, so a page that arrives quickly never flashes it, then fades in like
 * a page. Nothing in it moves, loops or shimmers: the placeholders are simply
 * still until the page arrives. The wait is CSS, not a timer, so it also
 * shows on a page's very first load, while the page is still streaming in.
 */
export function PageLoading({ label, head, back, lines = [1, 2], side, short, children }: PageLoadingProps) {
  const above = (
    <div className={crumbStyles.crumbs}>
      <span className={styles.crumb} />
    </div>
  );
  const sideBars = side && (
    <div className={head === "headline" ? headStyles.side : styles.side}>
      {side.map((height, i) => (
        <span key={i} className={height > 24 ? styles.button : styles.note} style={{ height }} />
      ))}
    </div>
  );
  return (
    <div className={styles.loading} role="status">
      <span className="visually-hidden">{label}</span>
      <div aria-hidden="true">
        {head === "headline" ? (
          <>
            {back && above}
            <div className={back ? undefined : headStyles.row}>
              <div className={headStyles.head}>
                <div className={styles.tag} />
                {Array.from({ length: Math.max(...lines) }, (_, i) => (
                  <div key={i} className={i < lines[0] ? styles.headline : `${styles.headline} ${styles.phoneLine}`} />
                ))}
              </div>
              {sideBars}
            </div>
          </>
        ) : (
          <>
            {above}
            <div className={styles.nameRow}>
              <div className={[titleStyles.wrap, titleStyles.long, styles.nameWrap, short && styles.shortName].filter(Boolean).join(" ")}>
                <span className={`${styles.tag} ${styles.nameTag}`} />
                <div className={styles.name} />
                {!short && (
                  <>
                    <div className={`${styles.name} ${styles.phoneLine}`} />
                    <div className={styles.sentence} />
                    <div className={`${styles.sentence} ${styles.phoneLine}`} />
                  </>
                )}
              </div>
              {sideBars}
            </div>
          </>
        )}
        {children}
      </div>
    </div>
  );
}

/** Bars of different lengths, so still rows read as names and figures, not a pattern. */
const ROW_BARS = [
  [40, 14],
  [32, 12],
  [45, 16],
  [36, 12],
  [42, 14],
];

type LoadingPanelProps = {
  /** How tall it stands, when it holds nothing. */
  height?: number;
  /** Still rows instead (People's list, Home's people): an avatar's circle, a name's bar and a figure's. */
  rows?: number;
  className?: string;
  style?: CSSProperties;
};

/** A still panel where a real one will be: white, with its line, empty or with still rows. */
export function LoadingPanel({ height, rows, className, style }: LoadingPanelProps) {
  const classes = [styles.panel, rows && styles.withRows, className].filter(Boolean).join(" ");
  if (!rows) return <div className={classes} style={{ ...style, height }} />;
  return (
    <div className={classes} style={style}>
      {Array.from({ length: rows }, (_, i) => {
        const [name, figure] = ROW_BARS[i % ROW_BARS.length];
        return (
          <div key={i} className={styles.row}>
            <span className={styles.avatar} />
            <span className={styles.rowBar} style={{ width: `${name}%` }} />
            <span className={`${styles.rowBar} ${styles.rowEnd}`} style={{ width: `${figure}%` }} />
          </div>
        );
      })}
    </div>
  );
}

/**
 * The still shape of something that isn't a panel: a section title ("Who's
 * doing what"), a row of pills (Clients' sort, Files' filters), a search
 * field, or the "Only you see this" bubble over the owner's money.
 */
export function LoadingShape({ kind, count = 3, className }: { kind: "section" | "pills" | "search" | "bubble"; count?: number; className?: string }) {
  if (kind === "pills") {
    // As many as the real row has, so they wrap onto as many lines on a phone.
    return (
      <div className={[styles.pills, className].filter(Boolean).join(" ")}>
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className={styles.pill} />
        ))}
      </div>
    );
  }
  return <div className={[styles[kind], className].filter(Boolean).join(" ")} />;
}
