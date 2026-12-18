/* eslint-disable @next/next/no-img-element -- stickers are small fixed SVGs used as they are */
import type { CSSProperties } from "react";
import styles from "./Sticker.module.css";

/**
 * Each sticker means one thing, always:
 *   star = today, hourglass = waiting, envelope = a request, money = money,
 *   folder = files.
 * At most 5 on a screen, and never inside a row.
 */
const STICKERS = {
  star: { width: 58, height: 58 },
  hourglass: { width: 44, height: 60 },
  envelope: { width: 64, height: 48 },
  money: { width: 74, height: 56 },
  folder: { width: 78, height: 64 },
} as const;

export type StickerName = keyof typeof STICKERS;

type StickerProps = {
  name: StickerName;
  /** Degrees. The board tilts stickers 8–14°. */
  tilt?: number;
  /** Where it sits; the parent decides (usually a card corner). */
  style?: CSSProperties;
  className?: string;
};

export function Sticker({ name, tilt = 0, style, className }: StickerProps) {
  const { width, height } = STICKERS[name];
  const cls = [styles.sticker, className].filter(Boolean).join(" ");
  return (
    <img
      src={`/stickers/${name}.svg`}
      width={width}
      height={height}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cls}
      style={{ ...style, ["--tilt" as string]: `${tilt}deg` }}
    />
  );
}
