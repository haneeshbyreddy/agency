"use client";

import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useEffect, useEffectEvent, useState, type FormEvent } from "react";
import type { ActionResult } from "@/app/(app)/jobs/[id]/actions";

type Action = (previous: ActionResult, form: FormData) => Promise<ActionResult>;

/** What the form shows when the action never came back (the network, or the server fell over). Nothing was written. */
export const STUCK_WORDS = {
  /** Something was typed or picked: it is all still in the form. */
  typed: "Stuck. That didn't save. Your change is still here.",
  /** One press (a stage move, Approve, Park): the same button sends it again. */
  press: "Stuck. That didn't save. Try again.",
} as const;

type Result = ActionResult | { ok: false; reason: string; stuck: true };

/**
 * Runs one of the app's form actions (a job's edits, Home's and a client's
 * forms, Office's answers). Submitting by hand (not `<form action>`) keeps
 * what someone typed if the server says no, and sends the pressed button's
 * name and value along.
 *
 * The same states as a settings form (useSave): while it's out the button
 * that sent it says "Saving…"; a refusal comes back in words; if it never
 * comes back, "Stuck." in place of the page falling over, and a typed form's
 * button offers "Try again". When it's done the change itself shows (the new
 * name, the next stage), so there is no "Saved" bubble here.
 */
export function useJobForm(action: Action, onSuccess?: () => void, kind: keyof typeof STUCK_WORDS = "typed") {
  const [state, dispatch, pending] = useActionState<Result, FormData>(async (previous, form) => {
    try {
      return await action(previous, form);
    } catch (error) {
      // A redirect (New job opens its page) is Next's to follow, not a failure.
      unstable_rethrow(error);
      return { ok: false, reason: STUCK_WORDS[kind], stuck: true };
    }
  }, null);
  // The value of the button that sent it ("" for Enter or a button without one).
  const [pressed, setPressed] = useState<string | null>(null);
  const succeeded = useEffectEvent(() => onSuccess?.());

  useEffect(() => {
    if (state?.ok) succeeded();
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const data = new FormData(event.currentTarget, submitter);
    setPressed(submitter?.value ?? "");
    startTransition(() => dispatch(data));
  }

  const stuck = !!state && !state.ok && "stuck" in state;

  /**
   * A button's words for the moment: "Saving…" on the one that sent it while
   * it's out, "Try again" on a typed form's after "Stuck.". With `value`, only
   * the button with that value changes (Approve, not Decline; "" for a button
   * without one, or Enter).
   */
  function label(words: string, value?: string): string {
    const sentIt = value === undefined || value === pressed;
    if (pending && sentIt) return "Saving…";
    if (stuck && kind === "typed" && sentIt) return "Try again";
    return words;
  }

  return {
    onSubmit,
    pending,
    /** What to say under the form: the server's refusal, or "Stuck.". */
    error: state && !state.ok ? state.reason : null,
    /** Only a refusal: the server read the change and said no (so the page now shows theirs). */
    refused: state && !state.ok && !stuck ? state.reason : null,
    stuck,
    label,
  };
}

/**
 * The value an edit form opened with, sent as a hidden `was`, so a change
 * someone else made in the meantime is refused instead of written over (§6).
 * After a refusal the page shows theirs, and the form starts again from it.
 */
export function useOpenedWith(value: string, refused: string | null) {
  const [was, setWas] = useState(value);
  useEffect(() => {
    if (refused) setWas(value);
  }, [refused, value]);
  return was;
}
