import styles from "./PageLoading.module.css";

type PageLoadingProps = {
  /** The page's own title ("Clients."), so you know where you're going while it loads. */
  title: string;
  long?: boolean;
  /** Heights of the quiet placeholder panels under the title, in px. */
  blocks?: number[];
};

/**
 * A designed loading state. It appears only if loading takes a moment, so a
 * fast page never flashes it. Nothing loops or shimmers: the placeholders are
 * simply still until the page arrives.
 */
export function PageLoading({ title, long, blocks = [160, 320] }: PageLoadingProps) {
  return (
    <div className={styles.loading} role="status">
      <span className="visually-hidden">Loading {title.replace(/\.$/, "")}…</span>
      <div aria-hidden="true">
        <div className={[styles.title, long && styles.long].filter(Boolean).join(" ")}>{title}</div>
        <div className={styles.sentence} />
        {blocks.map((h, i) => (
          <div key={i} className={styles.block} style={{ height: h }} />
        ))}
      </div>
    </div>
  );
}
