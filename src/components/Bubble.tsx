import type { CSSProperties, ReactNode } from "react";
import { STAGE_LABEL, type StageTone } from "@/lib/stages";
import styles from "./Bubble.module.css";

type BubbleProps = {
  children: ReactNode;
  /** A stage's pastel. Leave out for a white bubble (dates, counts, notes). */
  stage?: StageTone;
  size?: "tag" | "small";
  className?: string;
  style?: CSSProperties;
};

/** Speech-bubble tag with a tail. White, or a stage pastel for a stage. */
export function Bubble({ children, stage, size = "tag", className, style }: BubbleProps) {
  const cls = [styles.bubble, stage && styles[stage], size === "small" && styles.small, className]
    .filter(Boolean)
    .join(" ");
  return (
    <span className={cls} style={style}>
      {children}
    </span>
  );
}

/** Flat pill for a stage inside a chip or a list. */
export function StagePill({ stage, children }: { stage: StageTone; children?: ReactNode }) {
  return <span className={`${styles.pill} ${styles[stage]}`}>{children ?? STAGE_LABEL[stage]}</span>;
}
