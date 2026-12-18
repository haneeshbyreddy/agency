import { nameTagSize } from "./doorWords";
import styles from "./NameTag.module.css";

type NameTagProps = {
  /** The short name written on the tag. Leave out for a blank tag. */
  name?: string | null;
  /** "Not on the list": a question mark where the name would be. */
  unknown?: boolean;
  /** "This login is closed": the tag fades back and the name is struck through. */
  closed?: boolean;
  /** The welcome moment: the tag drops in and the name writes itself in. */
  arriving?: boolean;
};

const SIZE = { name: styles.sizeName, headline: styles.sizeHeadline, figure: styles.sizeFigure };

/**
 * The HELLO I'M name tag at the door: blank while you're on your way in, a
 * question mark when the address isn't on the list, your name once you're in.
 * Decoration: the words beside it already say all of this.
 */
export function NameTag({ name, unknown, closed, arriving }: NameTagProps) {
  const cls = [styles.tag, closed && styles.closed, arriving && styles.arriving].filter(Boolean).join(" ");
  return (
    <div className={cls} aria-hidden="true">
      <div className={styles.top}>
        <div className={styles.hello}>HELLO</div>
        <div className={styles.im}>I&apos;M</div>
      </div>
      <div className={styles.body}>
        {name ? (
          <span className={`${styles.name} ${SIZE[nameTagSize(name)]}`}>{name}</span>
        ) : unknown ? (
          <span className={styles.unknown}>?</span>
        ) : (
          <span className={styles.blank} />
        )}
      </div>
    </div>
  );
}
