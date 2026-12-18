"use client";

import { LinkButton } from "@/components/Button";
import { fieldStyles } from "@/components/Field";
import styles from "./agency.module.css";

type Props = {
  /** "From January 2027. Until then, Monday to Saturday." */
  words: string;
  /** The first open month: "December 2026". */
  first: string;
  /** Start the setting from the first open month instead. */
  onApply: () => void;
  busy?: boolean;
};

/**
 * Beside a setting that only starts in a later month: when it starts, what
 * applies until then, and a quiet way to start it from the first open month.
 */
export function PlannedNote({ words, first, onApply, busy }: Props) {
  return (
    <p className={`${fieldStyles.note} ${styles.planned}`}>
      {words}{" "}
      <LinkButton onClick={onApply} disabled={busy}>
        Apply it from {first} instead
      </LinkButton>
    </p>
  );
}
