"use client";

import { useId } from "react";
import { FormError } from "@/components/Field";
import styles from "./agency.module.css";

export type MonthChoice = { value: string; label: string };

type Props = {
  /** The first open month first, then the months after it; never a confirmed one. */
  months: MonthChoice[];
  value: string;
  onChange: (value: string) => void;
  problem?: string | null;
};

/**
 * "Applies from December 2026, the first open month.": the month a rule
 * change starts, beside its save button. Picking a later month leaves the
 * months before it as they are. It wraps like a sentence; the month keeps
 * its comma.
 */
export function AppliesFrom({ months, value, onChange, problem }: Props) {
  const id = useId();
  const first = value === months[0]?.value;
  return (
    <>
      <span className={styles.applies}>
        <label htmlFor={id}>Applies from</label>{" "}
        <span className={styles.keepTogether}>
          <select id={id} name="month" className={styles.monthSelect} value={value} onChange={(e) => onChange(e.currentTarget.value)}>
            {months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          {first ? "," : "."}
        </span>{" "}
        {first ? "the first open month." : "The months before it keep their rules."}
      </span>
      <FormError>{problem}</FormError>
    </>
  );
}
