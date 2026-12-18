import type { ReactNode } from "react";
import { fieldStyles } from "@/components/Field";
import styles from "./form.module.css";

export type Choice<V extends string> = { value: V; label: ReactNode; hint?: ReactNode; disabled?: boolean };

type Props<V extends string> = {
  /** The form field's name: a plain form post sends the chosen value. */
  name: string;
  /** Read by a screen reader as the question ("Role", "One unpaid day costs"). */
  legend: string;
  options: Choice<V>[];
  value?: V;
  defaultValue?: V;
  onChange?: (value: V) => void;
};

/**
 * A question with a few answers that each need a line of explaining: "Staff"
 * or "Owner", "the days in the month" or "its working days". Real radio
 * buttons, so arrow keys move between them; the chosen card takes an ink edge.
 */
export function ChoiceCards<V extends string>({ name, legend, options, value, defaultValue, onChange }: Props<V>) {
  return (
    <div role="radiogroup" aria-label={legend} className={styles.choices}>
      {options.map((o) => (
        <label key={o.value} className={styles.choice} data-disabled={o.disabled || undefined}>
          <input
            type="radio"
            name={name}
            value={o.value}
            disabled={o.disabled}
            {...(value !== undefined ? { checked: value === o.value } : { defaultChecked: defaultValue === o.value })}
            onChange={onChange ? () => onChange(o.value) : undefined}
          />
          <span>
            <span className={styles.choiceLabel}>{o.label}</span>
            {o.hint && <span className={`${fieldStyles.hint} ${styles.choiceHint}`}>{o.hint}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}
