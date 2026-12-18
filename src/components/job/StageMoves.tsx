"use client";

import { useRef } from "react";
import { moveStage } from "@/app/(app)/jobs/[id]/actions";
import { Button, LinkButton } from "@/components/Button";
import { FormError } from "@/components/Field";
import type { Move, Stage } from "@/lib/stages";
import styles from "./job.module.css";
import { useJobForm } from "./useJobForm";

/** The next action's buttons. Each writes a StageEvent on the server. */
export function StageMoves({ jobId, from, moves }: { jobId: string; from: Stage; moves: Move[] }) {
  const form = useRef<HTMLFormElement>(null);
  // The pressed button is gone, swapped for the next stage's. Keep the keyboard
  // here, on the form rather than on a new button, so a second Enter doesn't
  // answer a question nobody has read yet.
  const { onSubmit, pending, error, label } = useJobForm(
    moveStage,
    () => {
      if (document.activeElement === document.body) form.current?.focus({ preventScroll: true });
    },
    "press",
  );
  return (
    <form ref={form} tabIndex={-1} onSubmit={onSubmit} className={styles.moves}>
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="from" value={from} />
      {moves.map((move) =>
        move.look === "link" ? (
          <LinkButton key={move.to} type="submit" name="to" value={move.to} disabled={pending} aria-busy={pending}>
            {label(move.label, move.to)}
          </LinkButton>
        ) : (
          <Button key={move.to} type="submit" name="to" value={move.to} variant={move.look} disabled={pending} aria-busy={pending}>
            {label(move.label, move.to)}
          </Button>
        ),
      )}
      <FormError>{error}</FormError>
    </form>
  );
}
