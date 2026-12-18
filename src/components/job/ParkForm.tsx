"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { setParked } from "@/app/(app)/jobs/[id]/actions";
import { Button } from "@/components/Button";
import { FormError } from "@/components/Field";
import styles from "./job.module.css";
import { useJobForm } from "./useJobForm";

// Parking swaps this button for its opposite in another panel ("Park this
// job" under the title, "Take it off hold" in the stage panel). The pressed
// one goes away with its form, so the keyboard follows to the new one.
let handOff = false;

/** Put a job on hold (out of everyone's rows), or take it off hold. */
export function ParkForm({ jobId, park }: { jobId: string; park: boolean }) {
  const { onSubmit, pending, error, label } = useJobForm(setParked, undefined, "press");
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!handOff) return;
    handOff = false;
    if (document.activeElement === document.body) button.current?.focus({ preventScroll: true });
  }, []);

  // Refused: this button stays, so there is nothing to hand over.
  useEffect(() => {
    if (error) handOff = false;
  }, [error]);

  function submit(event: FormEvent<HTMLFormElement>) {
    handOff = true;
    onSubmit(event);
  }

  return (
    <form onSubmit={submit} className={styles.inlineForm}>
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="park" value={park ? "1" : "0"} />
      <Button ref={button} type="submit" variant={park ? "ghost" : "primary"} disabled={pending} aria-busy={pending}>
        {label(park ? "Park this job" : "Take it off hold")}
      </Button>
      <FormError>{error}</FormError>
    </form>
  );
}
