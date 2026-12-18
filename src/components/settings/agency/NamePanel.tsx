"use client";

import { Field, fieldStyles, FormError } from "@/components/Field";
import { ConflictNote, fieldProblem, SaveButton } from "@/components/form";
import { HeightTween } from "@/components/HeightTween";
import { Panel, PanelLabel } from "@/components/Panel";
import { useRulesForm } from "./useRulesForm";
import styles from "./agency.module.css";

/** As the wordmark will show it: spaces closed up, one full stop of its own. */
const wordmark = (text: string) => `${text.replace(/\s+/g, " ").trim().replace(/[.\s]+$/, "")}.`;

/**
 * The agency's name, which the header shows as its wordmark. A new name
 * applies at once, so there's no month to pick. The save line opens in place
 * once the name changes.
 */
export function NamePanel({ name, was, max }: { name: string; was: string; max: number }) {
  const form = useRulesForm({ name }, was);
  const open = form.changed || form.state.kind !== "idle";

  return (
    <Panel as="section" padded aria-labelledby="agency-name">
      <PanelLabel id="agency-name">Name</PanelLabel>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (form.changed) form.save(null);
        }}
      >
        <HeightTween value={open ? form.state.kind : "shut"}>
          <div className={styles.nameRow}>
            <Field label="Agency name" grow>
              <input
                className={fieldStyles.input}
                name="name"
                value={form.values.name}
                maxLength={max + 10}
                autoComplete="organization"
                onChange={(e) => form.set("name", e.currentTarget.value)}
              />
            </Field>
            <div className={styles.preview}>
              <span className={styles.previewLabel}>Wordmark in the header</span>
              <div className={styles.wordmark} aria-hidden="true">
                {wordmark(form.values.name)}
              </div>
            </div>
          </div>
          <FormError>{fieldProblem(form.state, "name")}</FormError>
          <p className={`${fieldStyles.hint} ${styles.below}`}>The header shows the name with a full stop after it.</p>
          {open && (
            <div className={`${styles.saveLine} ${fieldStyles.reveal}`}>
              <SaveButton state={form.state} unchanged={!form.changed} onRetry={form.retry}>
                Save name
              </SaveButton>
              <span className={styles.applies}>Changes the header at once.</span>
            </div>
          )}
          {form.conflict && <ConflictNote by={form.conflict.by} at={form.conflict.at} what="the agency's name" onShowLatest={form.showLatest} />}
        </HeightTween>
      </form>
    </Panel>
  );
}
