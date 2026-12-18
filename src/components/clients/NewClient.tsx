"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { createClient, type NewClientResult } from "@/app/(app)/clients/actions";
import { Button } from "@/components/Button";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { HeightTween } from "@/components/HeightTween";
import { pageHeadStyles } from "@/components/PageHead";
import { Panel, PanelLabel } from "@/components/Panel";
import { STUCK_WORDS } from "@/components/job/useJobForm";
import { CONTACT_MAX, KIND_MAX } from "@/lib/clients";
import { CLIENT_MAX, sameClient, tidy } from "@/lib/jobFields";
import styles from "./clients.module.css";

type Known = { id: string; name: string };

type Props = {
  /** The page's headline with its tag, drawn on the server. */
  title: ReactNode;
  /** The quiet line under the button (owner: "Money lines show only for you"). */
  hint: string | null;
  /** Every client, so a name that's taken is caught as it's typed. */
  existing: Known[];
};

/**
 * The page's title with "New client" on its right, and the small form it
 * opens in place under the title: a name, what kind of business, who to talk
 * to. Adding one takes you to its page.
 */
export function NewClient({ title, hint, existing }: Props) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const formId = useId();
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  };

  return (
    <>
      <section className={pageHeadStyles.row} aria-label="Clients">
        {title}
        <div className={pageHeadStyles.side}>
          <Button
            ref={opener}
            variant="primary"
            size="large"
            aria-expanded={open}
            aria-controls={formId}
            onClick={() => (open ? close() : setOpen(true))}
          >
            New client
          </Button>
          {hint && <span className={pageHeadStyles.note}>{hint}</span>}
        </div>
      </section>
      {/* The cards make room as the form opens in place, rather than jumping. */}
      <HeightTween value={open ? "open" : "shut"}>{open && <NewClientForm id={formId} existing={existing} onClose={close} />}</HeightTween>
    </>
  );
}

function NewClientForm({ id, existing, onClose }: { id: string; existing: Known[]; onClose: () => void }) {
  // As every other form (useJobForm): if it never comes back, "Stuck." here, with the typing kept, not the whole page.
  const [state, dispatch, pending] = useActionState<NewClientResult | { ok: false; reason: string; stuck: true; existing?: undefined }, FormData>(
    async (previous, form) => {
      try {
        return await createClient(previous && "stuck" in previous ? null : previous, form);
      } catch (error) {
        // Added: Next follows the redirect to the client's page.
        unstable_rethrow(error);
        return { ok: false, reason: STUCK_WORDS.typed, stuck: true };
      }
    },
    null,
  );
  const stuck = !!state && "stuck" in state;
  const [name, setName] = useState("");
  const nameField = useRef<HTMLInputElement>(null);

  // Refused: back to the name, with what was typed, so it can be fixed (and Escape still closes).
  useEffect(() => {
    if (state && !state.ok) nameField.current?.focus();
  }, [state]);

  // Taken: said as it's typed if we already know the client, or by the server
  // if someone added them a moment ago. Either way, one line with a link.
  const known = tidy(name) ? existing.find((c) => sameClient(c.name, name)) : undefined;
  const clash = known ?? (state?.existing && sameClient(state.existing.name, name) ? state.existing : undefined);
  const error = state && !state.existing ? state.reason : null;

  // Submitting by hand keeps what was typed if the server says no.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <Panel as="section" padded id={id} aria-labelledby={`${id}-title`} className={`${fieldStyles.reveal} ${styles.form}`}>
      <PanelLabel id={`${id}-title`}>New client</PanelLabel>
      <form onSubmit={onSubmit} onKeyDown={onKeyDown} className={styles.formBody}>
        <div className={fieldStyles.row}>
          <Field label="Name" grow>
            <input
              ref={nameField}
              name="name"
              required
              maxLength={CLIENT_MAX}
              autoComplete="off"
              autoFocus
              placeholder="As the team says it"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={clash ? true : undefined}
              aria-describedby={clash ? `${id}-taken` : undefined}
              className={fieldStyles.input}
            />
          </Field>
          <Field label="What kind of business" grow>
            <input name="kind" maxLength={KIND_MAX} autoComplete="off" placeholder="Jewellery shop" className={fieldStyles.input} />
          </Field>
          <Field label="Who to talk to" grow>
            <input name="contact" maxLength={CONTACT_MAX} autoComplete="off" placeholder="Venkatesh, owner" className={fieldStyles.input} />
          </Field>
        </div>

        <p id={`${id}-taken`} className={styles.taken} aria-live="polite">
          {clash && (
            <>
              There&apos;s already a client called <Link href={`/clients/${clash.id}`}>{clash.name}</Link>.
            </>
          )}
        </p>

        <div className={fieldStyles.actions}>
          <Button type="submit" variant="primary" pending={pending}>
            {pending ? "Saving…" : stuck ? "Try again" : "Add client"}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <span className={styles.formHint}>It opens on its own page, where its first job can start.</span>
        </div>
        <FormError>{error}</FormError>
      </form>
    </Panel>
  );
}
