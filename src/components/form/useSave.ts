"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";

/** What a settings action answers. A conflict says who changed it first, and when (ISO). */
export type SaveOutcome =
  | { ok: true }
  | { ok: false; problem: string; field?: string; conflict?: { by: string; at: string } };

export type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  /** It didn't reach the server, or the server failed: the change is still in the form. */
  | { kind: "stuck" }
  /** The server said no, in words: show them next to the field. */
  | { kind: "refused"; problem: string; field?: string }
  /** Someone else saved first: nothing was overwritten. */
  | { kind: "conflict"; by: string; at: string };

/** How long "Saved" stays where the button was (Settings states board). */
const SAVED_FOR_MS = 2000;

/**
 * Runs a settings action and keeps the words around it right: "Saving…" while
 * it is out, a "Saved" bubble for two seconds, "Stuck." with Try again if it
 * never came back, the problem itself if the server refused it. The form's
 * fields keep what was typed through all of it.
 */
export function useSave() {
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const [, startTransition] = useTransition();
  const last = useRef<(() => Promise<SaveOutcome>) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const run = useCallback((action: () => Promise<SaveOutcome>, onSaved?: () => void) => {
    last.current = action;
    if (timer.current) clearTimeout(timer.current);
    setState({ kind: "saving" });
    startTransition(async () => {
      let outcome: SaveOutcome;
      try {
        outcome = await action();
      } catch {
        setState({ kind: "stuck" });
        return;
      }
      if (outcome.ok) {
        setState({ kind: "saved" });
        onSaved?.();
        timer.current = setTimeout(() => setState({ kind: "idle" }), SAVED_FOR_MS);
      } else if (outcome.conflict) {
        setState({ kind: "conflict", ...outcome.conflict });
      } else {
        setState({ kind: "refused", problem: outcome.problem, field: outcome.field });
      }
    });
  }, []);

  /** Send the same change again, after "Stuck.". */
  const retry = useCallback(
    (onSaved?: () => void) => {
      if (last.current) run(last.current, onSaved);
    },
    [run],
  );

  const reset = useCallback(() => setState({ kind: "idle" }), []);

  return { state, run, retry, reset };
}
