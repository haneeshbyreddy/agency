"use client";

import { useState } from "react";
import { fieldStyles, FormError } from "@/components/Field";
import { ConflictNote, fieldProblem, SaveButton, Segmented } from "@/components/form";
import { HeightTween } from "@/components/HeightTween";
import { Panel, PanelLabel } from "@/components/Panel";
import { AppliesFrom, type MonthChoice } from "./AppliesFrom";
import { PlannedNote } from "./PlannedNote";
import { useRulesForm } from "./useRulesForm";
import styles from "./agency.module.css";

type Props = {
  /** "1,2,3,4,5,6": weekday numbers, 0 = Sunday. */
  workingDays: string;
  was: string;
  /** Mon … Sun. */
  days: { value: string; label: string; title: string }[];
  months: MonthChoice[];
  /** "From January 2027. Until then, Monday to Saturday." when the setting starts later. */
  planned?: string;
};

/**
 * The days everyone works. A change applies from a month (the first open one
 * unless another is picked); its save line opens in place once a day changes.
 */
export function WeekPanel({ workingDays, was, days, months, planned }: Props) {
  const form = useRulesForm({ workingDays }, was);
  const [month, setMonth] = useState(months[0].value);
  const open = form.changed || form.state.kind !== "idle";
  const chosen = form.values.workingDays.split(",").filter(Boolean);
  // After a save the next change starts from the first open month again.
  const saved = () => setMonth(months[0].value);

  return (
    <Panel as="section" padded aria-labelledby="agency-week">
      <PanelLabel id="agency-week">Working week</PanelLabel>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (form.changed) form.save(month, { onSaved: saved });
        }}
      >
        <HeightTween value={open ? form.state.kind : "shut"}>
          <div className={styles.body}>
            <Segmented
              multiple
              name="workingDays"
              legend="Working days"
              options={days}
              value={chosen}
              onChange={(v) =>
                form.set(
                  "workingDays",
                  v
                    .map(Number)
                    .sort((a, b) => a - b)
                    .join(","),
                )
              }
            />
          </div>
          <FormError>{fieldProblem(form.state, "workingDays")}</FormError>
          {planned && !form.changed && (
            <PlannedNote
              words={planned}
              first={months[0].label}
              busy={form.state.kind === "saving"}
              onApply={() => form.save(months[0].value, { only: "workingDays", onSaved: saved })}
            />
          )}
          <p className={`${fieldStyles.hint} ${styles.below}`}>Days that are off show as stripes in the attendance grid and never count as absent.</p>
          {open && (
            <div className={`${styles.saveLine} ${fieldStyles.reveal}`}>
              <SaveButton state={form.state} unchanged={!form.changed} onRetry={form.retry}>
                Save working week
              </SaveButton>
              <AppliesFrom months={months} value={month} onChange={setMonth} problem={fieldProblem(form.state, "month")} />
            </div>
          )}
          {form.conflict && <ConflictNote by={form.conflict.by} at={form.conflict.at} what="the working week" onShowLatest={form.showLatest} />}
        </HeightTween>
      </form>
    </Panel>
  );
}
