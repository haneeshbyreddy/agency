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
          <div className={styles.bar} aria-hidden="true">
            <div className={styles.fill} style={{ width: `${percent}%` }} />
          </div>
          <div className={styles.foot}>
            <span>{foot[0]}</span>
            <span>{foot[1]}</span>
          </div>
        </>
      )}
    </div>
  );
}
