import type { ReactNode } from "react";
import styles from "./form.module.css";

type Option<V extends string> = { value: V; label: ReactNode; title?: string; disabled?: boolean };

type Common<V extends string> = { name: string; legend: string; options: Option<V>[] };

type One<V extends string> = Common<V> & {
  multiple?: false;
  value?: V;
  defaultValue?: V;
  onChange?: (value: V) => void;
};

type Many<V extends string> = Common<V> & {
  multiple: true;
  value?: V[];
  defaultValue?: V[];
  onChange?: (value: V[]) => void;
};

/**
 * A row of pills where the answer is short: "Initials" or "Google photo", the
 * days of the working week. One answer (radios) or several (checkboxes); the
 * chosen ones fill with ink, like the nav and the sort pills.
 */
export function Segmented<V extends string>(props: One<V> | Many<V>) {
  const { name, legend, options } = props;
  const isOn = (v: V): { checked?: boolean; defaultChecked?: boolean } => {
    if (props.multiple) {
      return props.value !== undefined ? { checked: props.value.includes(v) } : { defaultChecked: props.defaultValue?.includes(v) };
    }
    return props.value !== undefined ? { checked: props.value === v } : { defaultChecked: props.defaultValue === v };
  };
  const change = (v: V, on: boolean) => {
    if (props.multiple) {
      const now = props.value ?? [];
      props.onChange?.(on ? [...now, v] : now.filter((x) => x !== v));
    } else if (on) props.onChange?.(v);
  };
  return (
    <div role={props.multiple ? "group" : "radiogroup"} aria-label={legend} className={styles.segments}>
      {options.map((o) => (
        <label key={o.value} className={styles.segment} title={o.title}>
          <input
            type={props.multiple ? "checkbox" : "radio"}
            name={name}
            value={o.value}
            className={styles.segmentInput}
            disabled={o.disabled}
            {...isOn(o.value)}
            onChange={props.onChange ? (e) => change(o.value, e.currentTarget.checked) : undefined}
          />
          <span className={styles.segmentFace}>{o.label}</span>
        </label>
      ))}
    </div>
  );
}
