"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { invite, type InviteResult } from "@/app/(app)/settings/people/actions";
import { Button, ButtonLink } from "@/components/Button";
import { fieldStyles } from "@/components/Field";
import { Panel, PanelLabel } from "@/components/Panel";
import { ChoiceCards, SaveButton, fieldProblem, useSave, type SaveState } from "@/components/form";
import styles from "./people.module.css";

type Added = Extract<InviteResult, { ok: true }>["added"];
type FieldName = "fullName" | "title" | "email" | "joinedOn" | "salary" | "role";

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
  const f = {
    fullName: describe(ids, "fullName", state),
    title: describe(ids, "title", state),
    email: describe(ids, "email", state, "A Gmail or a Google Workspace address. It must match exactly, or the door stays shut."),
    joinedOn: describe(ids, "joinedOn", state),
    salary: describe(ids, "salary", state, "Leave empty if they're not on the pay run."),
    role: describe(ids, "role", state),
  };

  return (
    <div className={styles.inviteGrid}>
      <Panel as="section" padded aria-labelledby={`${ids}-who`}>
        <PanelLabel id={`${ids}-who`}>Who are they</PanelLabel>
        <form ref={form} onSubmit={submit} noValidate>
          <div className={styles.fields}>
            <Line field={f.fullName} label="Full name">
              <input {...inputProps(f.fullName)} autoComplete="off" onChange={(e) => setName(e.target.value)} />
            </Line>
            <Line field={f.title} label="Title">
              <input {...inputProps(f.title)} autoComplete="off" />
            </Line>
            <Line field={f.email} label="Google address they'll sign in with" wide>
              <input {...inputProps(f.email)} type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} />
            </Line>
            <Line field={f.joinedOn} label="Joins on">
              <input {...inputProps(f.joinedOn)} type="date" defaultValue={today} />
            </Line>
            <Line field={f.salary} label="Monthly salary">
              <input {...inputProps(f.salary)} inputMode="numeric" autoComplete="off" />
            </Line>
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
            <Problem field={f.role} />
          </div>

          <div className={styles.submit}>
            <SaveButton state={state} onRetry={() => retry()} beside={<span className={styles.hint}>Nothing is sent. You share the note yourself.</span>}>
              {first ? `Add ${first} to the list` : "Add them to the list"}
            </SaveButton>
          </div>
        </form>
      </Panel>

      {added && <AddedNote key={added.email} added={added} />}
    </div>
  );
}

// ── Fields ────────────────────────────────────────────────

type Described = { id: string; name: FieldName; problem: string | null; problemId: string; hint?: string; hintId: string };

function describe(ids: string, name: FieldName, state: SaveState, hint?: string): Described {
  return { id: `${ids}-${name}`, name, problem: fieldProblem(state, name), problemId: `${ids}-${name}-problem`, hint, hintId: `${ids}-${name}-hint` };
}

/** The input's own attributes: its label, its hint or its problem, and an ink edge when refused. */
function inputProps(f: Described) {
  return {
    id: f.id,
    name: f.name,
    "aria-invalid": f.problem ? true : undefined,
    "aria-describedby": f.problem ? f.problemId : f.hint ? f.hintId : undefined,
    className: [fieldStyles.input, f.problem && styles.invalid].filter(Boolean).join(" "),
  };
}

function Line({ field, label, wide, children }: { field: Described; label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={[fieldStyles.field, wide && styles.wide].filter(Boolean).join(" ")}>
      <label htmlFor={field.id} className={fieldStyles.label}>
        {label}
      </label>
      {children}
      {field.problem ? (
        <Problem field={field} />
      ) : (
        field.hint && (
          <span id={field.hintId} className={styles.hint}>
            {field.hint}
          </span>
        )
      )}
    </div>
  );
}

/** What's wrong with a field, under it: ink and bold, never red. */
function Problem({ field }: { field: Described }) {
  if (!field.problem) return null;
  return (
    <p id={field.problemId} className={fieldStyles.error} role="alert">
      {field.problem}
    </p>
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
      <h2 id={`${ids}-title`} ref={heading} tabIndex={-1} className={styles.addedTitle}>
        {added.name} is on the list.
      </h2>
      <p className={styles.addedText}>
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
        <p className={styles.problem} role="alert">
          Couldn&apos;t copy it. The note is selected: copy it from there.
        </p>
      )}
    </>
  );
}
