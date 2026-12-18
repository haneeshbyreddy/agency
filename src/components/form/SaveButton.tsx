"use client";

import type { ReactNode } from "react";
import { Bubble } from "@/components/Bubble";
import { Button } from "@/components/Button";
import { FormError } from "@/components/Field";
import type { SaveState } from "./useSave";
import styles from "./form.module.css";

type Props = {
  state: SaveState;
  /** "Save changes", "Save new salary", "Add Neha to the list". */
  children: ReactNode;
  /** Nothing has changed yet, so there is nothing to save. */
  unchanged?: boolean;
  onRetry: () => void;
  /** Buttons that sit beside it: Cancel. Hidden while "Saved" shows. */
  beside?: ReactNode;
  variant?: "primary" | "secondary";
  size?: "small" | "md" | "large";
};

/**
 * A form's save button and what happens to it: it says "Saving…" and holds its
 * place, then a "Saved" bubble stands where it was for two seconds. If the
 * change never arrived: "Stuck. That didn't save." in ink, with Try again.
 * A refusal in words (a duplicate address) shows beside it, also in ink.
 * Never red: nothing here is pink or red, it is the person's own mistake or
 * the network's, not something that needs them.
 */
export function SaveButton({ state, children, unchanged, onRetry, beside, variant = "primary", size }: Props) {
  if (state.kind === "saved") {
    return (
      <div className={styles.saveRow} aria-live="polite">
        <Saved />
      </div>
    );
  }
  if (state.kind === "stuck") {
    return (
      <div className={styles.saveRow}>
        <FormError>Stuck. That didn&apos;t save. Your change is still here.</FormError>
        <Button variant="secondary" size={size} onClick={onRetry}>
          Try again
        </Button>
        {beside}
      </div>
    );
  }
  const saving = state.kind === "saving";
  return (
    <div className={styles.saveColumn}>
      <div className={styles.saveRow} aria-live="polite">
        <Button type="submit" variant={variant} size={size} disabled={saving || unchanged} aria-disabled={saving || unchanged}>
          {saving ? "Saving…" : children}
        </Button>
        {beside}
      </div>
      {state.kind === "refused" && !state.field && <FormError>{state.problem}</FormError>}
    </div>
  );
}

/** The "Saved" bubble, slightly tilted: where the button was, or beside the link that opened a form that has closed. */
export function Saved() {
  return <Bubble className={styles.saved}>Saved</Bubble>;
}

/** The refusal for one field, under that field. */
export function fieldProblem(state: SaveState, field: string): string | null {
  return state.kind === "refused" && state.field === field ? state.problem : null;
}
