import styles from "./PageLoading.module.css";

type PageLoadingProps = {
  /** The page's own title ("Clients."), so you know where you're going while it loads. Leave out when it isn't known yet (a job's name): a quiet bar stands in. */
  title?: string;
  /** For screen readers: "Loading the job…". Defaults to the title. */
  label?: string;
  long?: boolean;
  /** Heights of the quiet placeholder panels under the title, in px. */
  blocks?: number[];
};

/**
 * A designed loading state. It appears only if loading takes a moment, so a
 * fast page never flashes it. Nothing loops or shimmers: the placeholders are
 * simply still until the page arrives.
 */
export function PageLoading({ title, label, long, blocks = [160, 320] }: PageLoadingProps) {
  return (
    <div className={styles.loading} role="status">
      <span className="visually-hidden">{label ?? `Loading ${title?.replace(/\.$/, "") ?? "the page"}…`}</span>
      <div aria-hidden="true">
        {title ? (
          <div className={[styles.title, long && styles.long].filter(Boolean).join(" ")}>{title}</div>
        ) : (
          <div className={[styles.titleBar, long && styles.long].filter(Boolean).join(" ")} />
        )}
        <div className={styles.sentence} />
        {blocks.map((h, i) => (
          <div key={i} className={styles.block} style={{ height: h }} />
        ))}
      </div>
    </div>
  );
}
