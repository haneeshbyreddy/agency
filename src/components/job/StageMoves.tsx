"use client";

import { moveStage } from "@/app/(app)/jobs/[id]/actions";
import { Button, LinkButton } from "@/components/Button";
import { FormError } from "@/components/Field";
import type { Move, Stage } from "@/lib/stages";
import styles from "./job.module.css";
import { useJobForm } from "./useJobForm";

/** The next action's buttons. Each writes a StageEvent on the server. */
export function StageMoves({ jobId, from, moves }: { jobId: string; from: Stage; moves: Move[] }) {
  const { onSubmit, pending, error } = useJobForm(moveStage);
  return (
    <form onSubmit={onSubmit} className={styles.moves}>
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="from" value={from} />
      {moves.map((move) =>
        move.look === "link" ? (
          <LinkButton key={move.to} type="submit" name="to" value={move.to} disabled={pending}>
            {move.label}
          </LinkButton>
        ) : (
          <Button key={move.to} type="submit" name="to" value={move.to} variant={move.look} disabled={pending} aria-busy={pending}>
            {move.label}
          </Button>
        ),
      )}
      <FormError>{error}</FormError>
    </form>
  );
}
