"use client";

import { unstable_rethrow } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { reopen, type ReopenState } from "@/app/(app)/settings/people/actions";
import { Button } from "@/components/Button";
import { FormError } from "@/components/Field";
import { STUCK_WORDS } from "@/components/job/useJobForm";
import styles from "./people.module.css";

/**
 * Reopen login, on a closed line. Once it's done the page comes back with
 * them in the table (active, or invited if they never signed in) and the
 * line gone from the drawer. A refusal shows beside the button, in ink; if
 * it never comes back, "Stuck." there too, not the whole page.
 */
export function ReopenButton({ personId, name }: { personId: string; name: string }) {
  const [state, action, pending] = useActionState<ReopenState, FormData>(async (previous, form) => {
    try {
      return await reopen(previous, form);
    } catch (error) {
      unstable_rethrow(error);
      return { problem: STUCK_WORDS.press };
    }
  }, null);
  // Reopened, the line leaves the drawer with this button; if the keyboard was on it, it goes to their name, back in the table.
  const form = useRef<HTMLFormElement>(null);
  const hadFocus = useRef(false);
  useEffect(() => {
    const el = form.current;
    return () => {
      if (!hadFocus.current) return;
      requestAnimationFrame(() => {
        if (document.activeElement && document.activeElement !== document.body && document.activeElement !== el) return;
        document.querySelector<HTMLElement>(`main a[href="/settings/people/${personId}"]`)?.focus();
      });
    };
  }, [personId]);
  return (
    <form
      ref={form}
      action={action}
      className={styles.closedAction}
      onFocus={() => (hadFocus.current = true)}
      onBlur={(e) => (hadFocus.current = e.currentTarget.contains(e.relatedTarget as Node | null))}
    >
      <input type="hidden" name="personId" value={personId} />
      <FormError>{state?.problem}</FormError>
      <Button type="submit" variant="ghost" pending={pending}>
        {pending ? "Saving…" : "Reopen login"}
        <span className="visually-hidden"> for {name}</span>
      </Button>
    </form>
  );
}
