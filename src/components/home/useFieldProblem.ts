"use client";

import { useRef, useState, type FormEvent } from "react";

export type FieldProblem = { field: string; reason: string };

/**
 * The browser still checks a quick form's fields (required, a date's min),
 * but says what's wrong in our words, under the form, instead of its own
 * bubble: `reasonFor` turns the first field that fails into a plain sentence.
 * The field is focused and marked invalid; typing in it clears the problem.
 */
export function useFieldProblem(reasonFor: (input: HTMLInputElement) => string) {
  const [problem, setProblem] = useState<FieldProblem | null>(null);
  // One submit fires "invalid" on every failing field, in order: only the first one speaks.
  // The browser runs microtasks between those events, so the next submit is told apart by task.
  const spoke = useRef(false);

  const onInvalidCapture = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (spoke.current) return;
    spoke.current = true;
    setTimeout(() => (spoke.current = false));
    const input = event.target as HTMLInputElement;
    setProblem({ field: input.name, reason: reasonFor(input) });
    input.focus();
  };

  const onInput = (event: FormEvent<HTMLFormElement>) => {
    if (problem && (event.target as HTMLInputElement).name === problem.field) setProblem(null);
  };

  /** Props for a field: marked invalid, and pointing at the sentence that says why. */
  const fieldProps = (name: string, errorId: string) =>
    problem?.field === name ? { "aria-invalid": true as const, "aria-describedby": errorId } : {};

  return { problem, onInvalidCapture, onInput, fieldProps };
}
