"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { FormError, fieldStyles } from "@/components/Field";

type Props = {
  label: string;
  /** A quiet line under the field: what it is for. */
  hint?: ReactNode;
  /** Something to know before saving, in ink: "the old address stops working". */
  note?: ReactNode;
  /** The server's refusal for this field, in ink and bold. Its edge goes to ink too. */
  problem?: string | null;
  /** Takes a whole row of a field grid (`fieldStyles.grid`). */
  wide?: boolean;
  className?: string;
} & Omit<ComponentProps<"input">, "className">;

/**
 * A label, one input, and what is said about it, tied together for screen
 * readers. Every settings form builds its fields from this, so a hint, a
 * note and a refusal read the same everywhere.
 */
export function TextField({ label, hint, note, problem, wide, className, ...input }: Props) {
  const id = useId();
  const described = [hint && `${id}-hint`, note && `${id}-note`, problem && `${id}-problem`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={[fieldStyles.field, wide && fieldStyles.wide, className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className={fieldStyles.label}>
        {label}
      </label>
      <input id={id} className={fieldStyles.input} aria-describedby={described} aria-invalid={problem ? true : undefined} {...input} />
      {hint && (
        <span id={`${id}-hint`} className={fieldStyles.hint}>
          {hint}
        </span>
      )}
      {note && (
        <span id={`${id}-note`} className={fieldStyles.note}>
          {note}
        </span>
      )}
      <FormError id={`${id}-problem`}>{problem}</FormError>
    </div>
  );
}
