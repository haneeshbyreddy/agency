import { ChangingFigure } from "./ChangingFigure";
import styles from "./MoneyFigure.module.css";

type MoneyFigureProps = {
  /** The big number: "₹15,000". */
  figure: string;
  /** "still due of ₹90,000 agreed" */
  caption: string;
  /** How much of the agreed amount is in, 0–100. */
  percent: number;
  /** Under the bar, left and right: "₹75,000 received", "83%". With no agreed amount there is nothing to fill, so no bar. */
  foot?: [string, string];
};

/**
 * How full something is, 0–100: money in of what was agreed, paid leave left
 * of the year's days. When it changes it catches up after the figure has moved.
 */
export function Bar({ percent, className }: { percent: number; className?: string }) {
  return (
    <div className={[styles.bar, className].filter(Boolean).join(" ")} aria-hidden="true">
      <div className={styles.fill} style={{ width: `${percent}%` }} />
    </div>
  );
}

/**
 * A big figure, what it is out of, and a bar. When the figure changes (a
 * payment is recorded) the new one rises into place and the bar catches up.
 * Never on page load: that would be decoration.
 */
export function MoneyFigure({ figure, caption, percent, foot }: MoneyFigureProps) {
  return (
    <div>
      <div className={styles.figure}>
        <ChangingFigure value={figure} />
      </div>
      <div className={styles.caption}>{caption}</div>
      {foot && (
        <>
          <Bar percent={percent} className={styles.barSpace} />
          <div className={styles.foot}>
            <span>{foot[0]}</span>
            <span>{foot[1]}</span>
          </div>
        </>
      )}
    </div>
  );
}
