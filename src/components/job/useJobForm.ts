"use client";

import { startTransition, useActionState, useEffect, useEffectEvent, useState, type FormEvent } from "react";
import type { ActionResult } from "@/app/(app)/jobs/[id]/actions";

type Action = (previous: ActionResult, form: FormData) => Promise<ActionResult>;

/**
 * Runs one of the Job page's server actions from a form. Submitting by hand
 * (not `<form action>`) keeps what someone typed if the server says no, and
 * sends the pressed button's name and value along.
 */
export function useJobForm(action: Action, onSuccess?: () => void) {
  const [state, dispatch, pending] = useActionState(action, null);
  const succeeded = useEffectEvent(() => onSuccess?.());

  useEffect(() => {
    if (state?.ok) succeeded();
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(data));
  }

  return { onSubmit, pending, error: state && !state.ok ? state.reason : null };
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
