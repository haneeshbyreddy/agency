"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { invite, type InviteResult } from "@/app/(app)/settings/people/actions";
import { Button, ButtonLink } from "@/components/Button";
import { FormError, fieldStyles } from "@/components/Field";
import { ChoiceCards, SaveButton, TextField, fieldProblem, sheetStyles, useSave } from "@/components/form";
import { Panel, PanelLabel } from "@/components/Panel";
import styles from "./people.module.css";

type Added = Extract<InviteResult, { ok: true }>["added"];

/** How long "Copied" stays on the button: as long as "Saved" does. */
const COPIED_FOR_MS = 2000;

/** "Neha P" → "Neha", for the button. The server says the same name back in the note. */
const firstName = (text: string) => text.trim().split(/\s+/)[0] ?? "";

/**
 * Add someone to the list. The button names them as their name is typed.
 * A refusal shows under its field, in ink. Once added, the note to share
 * appears beside the form (under it on a phone, where focus takes you to it),
 * and the form clears for the next person.
 */
export function InviteForm({ today }: { today: string }) {
  const { state, run, retry } = useSave();
  const [name, setName] = useState("");
  const [added, setAdded] = useState<Added | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const ids = useId();

  // A refusal takes you to the field it is about.
  useEffect(() => {
    if (state.kind !== "refused" || !state.field) return;
    const field = form.current?.elements.namedItem(state.field);
    if (field instanceof HTMLElement) field.focus();
    else if (field instanceof RadioNodeList) (field[0] as HTMLElement | undefined)?.focus();
  }, [state]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    run(async () => {
      const result = await invite(data);
      if (result.ok) {
        setAdded(result.added);
        form.current?.reset();
        setName("");
      }
      return result;
    });
  }

  const first = firstName(name);
  const problem = (field: string) => fieldProblem(state, field);

  return (
    <div className={styles.inviteGrid}>
      <Panel as="section" padded aria-labelledby={`${ids}-who`}>
        <PanelLabel id={`${ids}-who`}>Who are they</PanelLabel>
        <form ref={form} onSubmit={submit} noValidate>
          <div className={`${fieldStyles.grid} ${styles.fields}`}>
            <TextField label="Full name" name="fullName" autoComplete="off" onChange={(e) => setName(e.currentTarget.value)} problem={problem("fullName")} />
            <TextField label="Title" name="title" autoComplete="off" problem={problem("title")} />
            <TextField
              wide
              label="Google address they'll sign in with"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              hint="A Gmail or a Google Workspace address. It must match exactly, or the door stays shut."
              problem={problem("email")}
            />
            <TextField label="Joins on" name="joinedOn" type="date" defaultValue={today} problem={problem("joinedOn")} />
            <TextField label="Monthly salary" name="salary" inputMode="numeric" autoComplete="off" hint="Leave empty if they're not on the pay run." problem={problem("salary")} />
          </div>

          <div className={styles.roles}>
            <ChoiceCards
              name="role"
              legend="Role"
              defaultValue="staff"
              options={[
                { value: "staff", label: "Staff", hint: "No money, Office or settings" },
                { value: "owner", label: "Owner", hint: "Sees and changes everything" },
              ]}
            />
            <FormError>{problem("role")}</FormError>
          </div>

          <div className={styles.submit}>
            <SaveButton state={state} onRetry={() => retry()} beside={<span className={fieldStyles.hint}>Nothing is sent. You share the note yourself.</span>}>
              {first ? `Add ${first} to the list` : "Add them to the list"}
            </SaveButton>
          </div>
        </form>
      </Panel>

      {added && <AddedNote key={added.email} added={added} />}
    </div>
  );
}

// ── After adding ──────────────────────────────────────────

/** "Neha is on the list.", the note to share, and the ways to share it. */
function AddedNote({ added }: { added: Added }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const ids = useId();

  // Focus follows the news: a screen reader hears it, and on a phone it scrolls into view.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <Panel as="section" padded className={styles.added} aria-labelledby={`${ids}-title`}>
      <h2 id={`${ids}-title`} ref={heading} tabIndex={-1} className={sheetStyles.title}>
        {added.name} is on the list.
      </h2>
      <p className={sheetStyles.text}>
        Send this to {added.name} on WhatsApp. They show as Invited until they first sign in.
      </p>
      <div id={`${ids}-note`} className={styles.note} aria-label={`The note for ${added.name}`} role="note">
        {added.note}
      </div>
      <div className={styles.addedActions}>
        <CopyButton note={added.note} noteId={`${ids}-note`} />
        <ButtonLink href={added.whatsApp} target="_blank" rel="noopener noreferrer" variant="secondary">
          Open WhatsApp
        </ButtonLink>
        <ButtonLink href="/settings/people" variant="ghost">
          Back to People
        </ButtonLink>
      </div>
    </Panel>
  );
}

/** Copies the note, and says so on the button for a moment. If the browser won't, the note is selected to copy by hand. */
function CopyButton({ note, noteId }: { note: string; noteId: string }) {
  const [shown, setShown] = useState<"copy" | "copied" | "select">("copy");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function copy() {
    if (timer.current) clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(note);
      setShown("copied");
      timer.current = setTimeout(() => setShown("copy"), COPIED_FOR_MS);
    } catch {
      const box = document.getElementById(noteId);
      const selection = window.getSelection();
      if (box && selection) {
        const range = document.createRange();
        range.selectNodeContents(box);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setShown("select");
    }
  }

  return (
    <>
      <Button variant="primary" onClick={copy}>
        {shown === "copied" ? "Copied" : "Copy message"}
      </Button>
      <span className="visually-hidden" aria-live="polite">
        {shown === "copied" ? "Copied the note." : ""}
      </span>
      {shown === "select" && (
        <FormError>Couldn&apos;t copy it. The note is selected: copy it from there.</FormError>
      )}
    </>
  );
}
