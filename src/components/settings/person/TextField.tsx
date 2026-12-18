"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { fieldStyles } from "@/components/Field";
import styles from "./person.module.css";

type Props = {
  label: string;
  /** A quiet line under the field: what it is for. */
  hint?: ReactNode;
  /** Something to know before saving, in ink: "the old address stops working". */
  note?: ReactNode;
  /** The server's refusal for this field, in ink and bold. */
  problem?: string | null;
  wide?: boolean;
  className?: string;
} & Omit<ComponentProps<"input">, "className">;

/** A label, one input, and what is said about it, tied together for screen readers. */
export function TextField({ label, hint, note, problem, wide, className, ...input }: Props) {
  const id = useId();
  const described = [hint && `${id}-hint`, note && `${id}-note`, problem && `${id}-problem`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={[fieldStyles.field, wide && styles.wide, className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className={fieldStyles.label}>
        {label}
      </label>
      <input id={id} className={fieldStyles.input} aria-describedby={described} aria-invalid={problem ? true : undefined} {...input} />
      {hint && (
        <span id={`${id}-hint`} className={styles.hint}>
          {hint}
        </span>
      )}
      {note && (
        <span id={`${id}-note`} className={styles.note}>
          {note}
        </span>
      )}
      {problem && (
        <span id={`${id}-problem`} className={styles.problem} role="alert">
          {problem}
        </span>
      )}
    </div>
  );
}
