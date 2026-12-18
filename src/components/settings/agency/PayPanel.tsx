"use client";

import { useState } from "react";
import { Field, fieldStyles, FormError } from "@/components/Field";
import { ChoiceCards, ConflictNote, fieldProblem, SaveButton } from "@/components/form";
import { HeightTween } from "@/components/job/Changing";
import { Panel, PanelLabel } from "@/components/Panel";
import { Sticker } from "@/components/Sticker";
import { AppliesFrom, type MonthChoice } from "./AppliesFrom";
import { PlannedNote } from "./PlannedNote";
import { useRulesForm } from "./useRulesForm";
import styles from "./agency.module.css";

type PayKey = "payDay" | "paidLeaveDaysPerYear" | "lopRule" | "halfDayRule" | "carryOverCap";
type Option = { value: string; label: string };

type Props = {
  /** Each rule as text, as SettingChange writes it. */
  rules: Record<PayKey, string>;
  was: string;
  months: MonthChoice[];
  /** One unpaid day worked out for each month that can be picked, under each rule. */
  examples: Record<string, { calendar_days: string; working_days: string }>;
  /** For each rule whose setting starts later: "From January 2027. Until then, …". */
  planned: Partial<Record<PayKey, string>>;
  payDays: Option[];
  halfDays: Option[];
  lopRules: Option[];
};

/** What "Carries over" starts at when it's picked. */
const CARRY_START = "6";

/**
 * Pay day, paid leave, what an unpaid day and a half day cost, and what
 * happens to unused leave. One save for all of them, applying from a month.
 */
export function PayPanel({ rules, was, months, examples, planned, payDays, halfDays, lopRules }: Props) {
  const form = useRulesForm(rules, was);
  const [month, setMonth] = useState(months[0].value);
  const v = form.values;
  const carries = v.carryOverCap !== "0";
  const example = examples[month] ?? examples[months[0].value];
  const problem = (key: string) => fieldProblem(form.state, key);
  // After a save the next change starts from the first open month again.
  const saved = () => setMonth(months[0].value);
  // A note about a later month only while the field still shows that setting.
  const note = (key: PayKey) =>
    planned[key] && v[key] === rules[key] ? (
      <PlannedNote
        words={planned[key]}
        first={months[0].label}
        busy={form.state.kind === "saving"}
        onApply={() => form.save(months[0].value, { only: key, onSaved: saved })}
      />
    ) : null;

  return (
    <Panel as="section" padded aria-labelledby="agency-pay">
      <Sticker name="money" tilt={8} className={styles.sticker} />
      <PanelLabel id="agency-pay">Pay</PanelLabel>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (form.changed) form.save(month, { onSaved: saved });
        }}
      >
        <HeightTween value={form.state.kind}>
          <div className={styles.pair}>
            <div>
              <Field label="Pay day">
                <select className={fieldStyles.select} name="payDay" value={v.payDay} onChange={(e) => form.set("payDay", e.currentTarget.value)}>
                  {payDays.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <FormError>{problem("payDay")}</FormError>
              {note("payDay")}
            </div>
            <div>
              <Field label="Paid leave a year">
                <span className={styles.unitField}>
                  <input
                    className={fieldStyles.input}
                    name="paidLeaveDaysPerYear"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={2}
                    value={v.paidLeaveDaysPerYear}
                    onChange={(e) => form.set("paidLeaveDaysPerYear", e.currentTarget.value.trim())}
                  />
                  <span className={styles.unit} aria-hidden="true">
                    days
                  </span>
                </span>
              </Field>
              <FormError>{problem("paidLeaveDaysPerYear")}</FormError>
              {note("paidLeaveDaysPerYear")}
            </div>
          </div>

          <div className={styles.question}>
            <p className={styles.questionLabel} aria-hidden="true">
              One unpaid day costs
            </p>
            <ChoiceCards
              name="lopRule"
              legend="One unpaid day costs"
              value={v.lopRule}
              onChange={(value) => form.set("lopRule", value)}
              options={lopRules.map((o) => ({ ...o, hint: example[o.value as keyof typeof example] }))}
            />
            <FormError>{problem("lopRule")}</FormError>
            {note("lopRule")}
          </div>

          <div className={styles.pair}>
            <div>
              <Field label="A half day counts as">
                <select className={fieldStyles.select} name="halfDayRule" value={v.halfDayRule} onChange={(e) => form.set("halfDayRule", e.currentTarget.value)}>
                  {halfDays.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <FormError>{problem("halfDayRule")}</FormError>
              {note("halfDayRule")}
            </div>
            <div>
              <Field label="Unused leave at year end">
                <select
                  className={fieldStyles.select}
                  value={carries ? "carries" : "lapses"}
                  onChange={(e) => form.set("carryOverCap", e.currentTarget.value === "carries" ? (rules.carryOverCap !== "0" ? rules.carryOverCap : CARRY_START) : "0")}
                >
                  <option value="lapses">Lapses</option>
                  <option value="carries">Carries over</option>
                </select>
              </Field>
              {carries && (
                <label className={`${styles.carry} ${fieldStyles.reveal}`}>
                  <span>Up to</span>
                  <input
                    className={`${fieldStyles.input} ${styles.carryInput}`}
                    name="carryOverCap"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={2}
                    aria-label="Days that carry over, at most"
                    value={v.carryOverCap}
                    onChange={(e) => form.set("carryOverCap", e.currentTarget.value.trim())}
                  />
                  <span>days</span>
                </label>
              )}
              <FormError>{problem("carryOverCap")}</FormError>
              {note("carryOverCap")}
            </div>
          </div>

          <div className={styles.saveLine}>
            <SaveButton state={form.state} unchanged={!form.changed} onRetry={form.retry}>
              Save pay rules
            </SaveButton>
            <AppliesFrom months={months} value={month} onChange={setMonth} problem={problem("month")} />
          </div>
          {form.conflict && <ConflictNote by={form.conflict.by} at={form.conflict.at} what="the pay rules" onShowLatest={form.showLatest} />}
        </HeightTween>
      </form>
    </Panel>
  );
}
