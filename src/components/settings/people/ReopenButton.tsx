"use client";

import { useActionState } from "react";
import { reopen, type ReopenState } from "@/app/(app)/settings/people/actions";
import { Button } from "@/components/Button";
import styles from "./people.module.css";

/**
 * Reopen login, on a closed line. Once it's done the page comes back with
 * them in the table (active, or invited if they never signed in) and the
 * line gone from the drawer. A refusal shows beside the button, in ink.
 */
export function ReopenButton({ personId, name }: { personId: string; name: string }) {
  const [state, action, pending] = useActionState<ReopenState, FormData>(reopen, null);
  return (
    <form action={action} className={styles.closedAction}>
      <input type="hidden" name="personId" value={personId} />
      {state?.problem && (
        <p className={styles.problem} role="alert">
          {state.problem}
        </p>
      )}
      <Button type="submit" variant="ghost" disabled={pending}>
        {pending ? "Reopening…" : "Reopen login"}
        <span className="visually-hidden"> for {name}</span>
      </Button>
    </form>
  );
}
