import type { CSSProperties, ReactNode } from "react";
import { ChangingFigure } from "./ChangingFigure";
import { Sticker, type StickerName } from "./Sticker";
import styles from "./SummaryCard.module.css";

type SummaryCardProps = {
  /** The big figure. When it changes (a payment recorded) the new one slides in. */
  figure: string;
  caption: string;
  /** One line under it. Highlight only the words that need the owner. */
  note?: ReactNode;
  /** Degrees, at most 1. */
  tilt?: number;
  sticker?: { name: StickerName; tilt?: number; at: CSSProperties };
};

export function SummaryCard({ figure, caption, note, tilt = 0, sticker }: SummaryCardProps) {
  return (
    <div className={styles.card} style={{ ["--tilt" as string]: `${tilt}deg` }}>
      {sticker && <Sticker name={sticker.name} tilt={sticker.tilt} className={styles.sticker} style={sticker.at} />}
      <div className={styles.figure}>
        <ChangingFigure value={figure} />
      </div>
      <div className={styles.caption}>{caption}</div>
      {note && <div className={styles.note}>{note}</div>}
    </div>
  );
}
