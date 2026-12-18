"use client";

import { setParked } from "@/app/(app)/jobs/[id]/actions";
import { Button } from "@/components/Button";
import { FormError } from "@/components/Field";
import styles from "./job.module.css";
import { useJobForm } from "./useJobForm";

/** Put a job on hold (out of everyone's rows), or take it off hold. */
export function ParkForm({ jobId, park }: { jobId: string; park: boolean }) {
  const { onSubmit, pending, error } = useJobForm(setParked);
  return (
    <form onSubmit={onSubmit} className={styles.inlineForm}>
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="park" value={park ? "1" : "0"} />
      <Button type="submit" variant={park ? "ghost" : "primary"} disabled={pending} aria-busy={pending}>
        {park ? "Park this job" : "Take it off hold"}
      </Button>
      <FormError>{error}</FormError>
    </form>
  );
}
