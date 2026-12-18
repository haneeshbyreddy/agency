"use client";

import { makeFinal } from "@/app/(app)/jobs/[id]/actions";
import { LinkButton } from "@/components/Button";
import { FormError } from "@/components/Field";
import styles from "./job.module.css";
import { useJobForm } from "./useJobForm";

/** The quiet action on every file that isn't the Final. Picking a new one replaces the old. */
export function MakeFinal({ jobId, fileId, name }: { jobId: string; fileId: string; name: string }) {
  const { onSubmit, pending, error, label } = useJobForm(makeFinal, undefined, "press");
  return (
    <form onSubmit={onSubmit} className={styles.rowAction}>
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="fileId" value={fileId} />
      {/* Its name starts with its words, then says which file; while it saves, it says only what it shows: "Saving…". */}
      <LinkButton type="submit" pending={pending} aria-label={pending ? undefined : `Make Final: ${name}`}>
        {label("Make Final")}
      </LinkButton>
      <FormError>{error}</FormError>
    </form>
  );
}
