"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createJob } from "@/app/(app)/jobs/actions";
import { Button } from "@/components/Button";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { HeightTween } from "@/components/HeightTween";
import { Panel, PanelLabel } from "@/components/Panel";
import { useJobForm } from "@/components/job/useJobForm";
import type { NewJobChoices } from "@/lib/home";
import { CLIENT_MAX, parseClientName, parseTitle, sameClient, tidy, TITLE_MAX } from "@/lib/jobFields";
import styles from "./home.module.css";
import { useFieldProblem } from "./useFieldProblem";

type Props = {
  /** The section's title and legend, which the New job button sits beside. */
  title: ReactNode;
  legend: ReactNode;
  choices: NewJobChoices;
  isOwner: boolean;
};

/**
 * "New job" beside "Who's doing what", and the quick form it opens in place:
 * a name, a client (picked, or typed new) and who leads it. Everything else is
 * added on the job's own page, which is where creating it takes you.
 */
export function NewJob({ title, legend, choices, isOwner }: Props) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const formId = useId();
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  };

  return (
    <>
      <div className={styles.whoHead}>
        {title}
        <div className={styles.whoSide}>
          {legend}
          <Button ref={opener} aria-expanded={open} aria-controls={formId} onClick={() => (open ? close() : setOpen(true))}>
            New job
          </Button>
        </div>
      </div>
      {/* The rows make room as the form opens in place (and close up after), rather than jumping. */}
      <HeightTween value={open ? "open" : "shut"}>{open && <NewJobForm id={formId} choices={choices} isOwner={isOwner} onClose={close} />}</HeightTween>
    </>
  );
}

type NewJobFormProps = {
  id: string;
  choices: NewJobChoices;
  isOwner: boolean;
  onClose: () => void;
  /** On a client's own page the client is already known: the form doesn't ask, and sends its id. */
  fixedClient?: { id: string; name: string };
};

/** The quick form itself. Home opens it under "Who's doing what"; a client's page opens it under its title. */
export function NewJobForm({ id, choices, isOwner, onClose, fixedClient }: NewJobFormProps) {
  const { onSubmit, pending, error: refused, label } = useJobForm(createJob);
  const [client, setClient] = useState("");
  const clientList = useId();
  const errorId = useId();
  const { problem, onInvalidCapture, onInput, fieldProps } = useFieldProblem(newJobProblem);
  const error = problem?.reason ?? refused;
  const isNewClient = !fixedClient && tidy(client) !== "" && !choices.clients.some((name) => sameClient(name, client));
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <Panel as="section" padded id={id} aria-labelledby={`${id}-title`} className={`${fieldStyles.reveal} ${styles.newJob}`}>
      <PanelLabel id={`${id}-title`}>{fixedClient ? `New job for ${fixedClient.name}` : "New job"}</PanelLabel>
      <form onSubmit={onSubmit} onKeyDown={onKeyDown} onInvalidCapture={onInvalidCapture} onInput={onInput} className={styles.newJobForm}>
        <div className={fieldStyles.row}>
          <Field label="Job" grow>
            <input
              name="title"
              required
              maxLength={TITLE_MAX}
              autoComplete="off"
              autoFocus
              placeholder="What the team will call it"
              className={fieldStyles.input}
              {...fieldProps("title", errorId)}
            />
          </Field>
          {fixedClient ? (
            <input type="hidden" name="clientId" value={fixedClient.id} />
          ) : (
            <>
              <Field label="Client" grow>
                <input
                  name="client"
                  list={clientList}
                  required
                  maxLength={CLIENT_MAX}
                  autoComplete="off"
                  placeholder="Pick one, or type a new one"
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  className={fieldStyles.input}
                  {...fieldProps("client", errorId)}
                />
              </Field>
              <datalist id={clientList}>
                {choices.clients.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </>
          )}
          <Field label="Leads it">
            <select name="leadId" defaultValue={choices.team.find((p) => p.isYou)?.id} className={fieldStyles.select}>
              {choices.team.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.isYou ? `${p.name} (you)` : p.name} · {p.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Deadline, if there is one">
            <input type="date" name="deadline" min={choices.today} className={fieldStyles.input} {...fieldProps("deadline", errorId)} />
          </Field>
        </div>

        {!fixedClient && (
          <p className={styles.newClient} aria-live="polite">
            {isNewClient && (
              <>
                <b>{tidy(client)}</b> is a new client. It will be added with the job.
              </>
            )}
          </p>
        )}

        <div className={fieldStyles.actions}>
          <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
            {label("Create job")}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <span className={styles.newJobHint}>
            It starts in Brief. The brief, helpers{isOwner ? ", files and the amount" : " and files"} go on its page.
          </span>
        </div>
        {/* Keyed by the words, so each new message fades in (Motion board: words fading). */}
        <div key={error} id={errorId} className={styles.formError}>
          <FormError>{error}</FormError>
        </div>
      </form>
    </Panel>
  );
}

/** What a field the browser refused needs, in the words the server would use. */
function newJobProblem(input: HTMLInputElement): string {
  if (input.name === "title") return parsedReason(parseTitle(input.value)) ?? "Give the job a name.";
  if (input.name === "client") return parsedReason(parseClientName(input.value)) ?? "Pick a client, or type a new one.";
  if (input.validity.rangeUnderflow) return "The deadline is today or later.";
  return "Pick the deadline from the calendar.";
}

const parsedReason = (parsed: { ok: true } | { ok: false; reason: string }) => (parsed.ok ? null : parsed.reason);
