"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { closePersonLogin, reopenPersonLogin } from "@/app/(app)/settings/people/[id]/actions";
import { Button } from "@/components/Button";
import { FormError, fieldStyles } from "@/components/Field";
import { Panel, PanelLabel } from "@/components/Panel";
import { SaveButton, Sheet, sheetStyles, useSave } from "@/components/form";
import { parseIsoDay } from "@/lib/dates";
import { handoverHint, handoverSentence, lastDayHint } from "@/lib/person";
import { useOwnWrites } from "./OwnWrites";
import styles from "./person.module.css";

export type Login = {
  /** Why it can't be closed from here (your own login, the only owner), or null. */
  cantClose: string | null;
  email: string;
  neverSignedIn: boolean;
  /** Moving jobs they lead: each needs a new lead first. */
  leads: { id: string; title: string; about: string }[];
  /** Moving jobs they help on: they come off them. */
  helps: number;
  /** Who can take a job: everyone on the list but them. */
  team: { id: string; label: string }[];
  /** "YYYY-MM-DD": today, or their first day if it is still to come. */
  lastDay: string;
  /** "YYYY-MM-DD": the day they joined. The last day can't come before it. */
  firstDay: string;
};

type Props = { personId: string; name: string; isYou: boolean; closed: boolean; login: Login };

/**
 * For when someone leaves: a dashed panel that opens the one sheet in
 * settings. Nothing is erased: their jobs, files, attendance and past pay
 * keep their name, and the login can be reopened any time.
 */
export function LoginPanel({ personId, name, isYou, closed, login }: Props) {
  const [open, setOpen] = useState(false);
  const sheetTitle = useId();
  // Closing or reopening the login takes away the button that was pressed: the keyboard lands on what stands there now.
  const [arrived, setArrived] = useState<"closed" | "open" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (arrived === "open" && !closed) heading.current?.focus({ preventScroll: true });
  }, [arrived, closed]);
  if (closed) return <ReopenPanel personId={personId} name={name} login={login} arrived={arrived === "closed"} onReopened={() => setArrived("open")} />;

  return (
    <Panel as="section" padded aria-labelledby="login-title" className={styles.login}>
      <div className={styles.loginText}>
        <PanelLabel id="login-title" ref={heading} tabIndex={-1}>
          {isYou ? "Your login" : `Close ${name}'s login`}
        </PanelLabel>
        <p className={styles.loginBody}>
          {isYou
            ? "For when someone leaves. Jobs, files, attendance and past pay stay, with the name on them, and a login can be reopened any time."
            : `For when someone leaves. ${name} can't sign in, and leaves Home and the next pay run. Jobs, files, attendance and past pay stay, with ${name}'s name on them. A login can be reopened any time.`}
        </p>
      </div>
      {login.cantClose ? (
        <p className={fieldStyles.note}>{login.cantClose}</p>
      ) : (
        <>
          <Button variant="secondary" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            Close {name}&apos;s login…
          </Button>
          <Sheet open={open} onClose={() => setOpen(false)} titleId={sheetTitle}>
            {open && (
              <CloseSheet
                personId={personId}
                name={name}
                login={login}
                titleId={sheetTitle}
                onClose={() => setOpen(false)}
                onClosed={() => {
                  setArrived("closed");
                  setOpen(false);
                }}
              />
            )}
          </Sheet>
        </>
      )}
    </Panel>
  );
}

type CloseSheetProps = { personId: string; name: string; login: Login; titleId: string; onClose: () => void; onClosed: () => void };

function CloseSheet({ personId, name, login, titleId, onClose, onClosed }: CloseSheetProps) {
  const own = useOwnWrites();
  const save = useSave();
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [lastDay, setLastDay] = useState(login.lastDay);
  const dayId = useId();
  const waiting = handoverHint(login.leads, picks) ?? (parseIsoDay(lastDay) ? null : "Pick the last working day.");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (waiting) return;
    const sent = { handovers: picks, lastWorkingDay: lastDay };
    save.run(async () => {
      const answer = await closePersonLogin(personId, sent);
      if (answer.updatedAt) own.add(answer.updatedAt);
      return answer;
    }, onClosed);
  }

  const refused = save.state.kind === "refused" ? save.state : null;
  const dayProblem = refused?.field === "lastWorkingDay" ? refused.problem : null;
  // A job's own refusal (its new lead left the list meanwhile) shows under the buttons.
  const jobProblem = refused?.field && refused.field !== "lastWorkingDay" ? refused.problem : null;

  return (
    <form onSubmit={submit} aria-labelledby={titleId} noValidate>
      <h2 id={titleId} className={sheetStyles.title}>
        Before {name}&apos;s login closes.
      </h2>
      <p className={sheetStyles.text}>{handoverSentence(name, login.leads.length, login.helps)}</p>

      {login.leads.length > 0 && (
        <ul className={styles.handovers}>
          {login.leads.map((job) => (
            <li key={job.id} className={styles.handover}>
              <span>
                <b className={styles.jobTitle}>{job.title}</b>
                <span className={fieldStyles.hint}>{job.about}</span>
              </span>
              <label>
                <span className="visually-hidden">New lead for {job.title}</span>
                <select
                  className={fieldStyles.select}
                  value={picks[job.id] ?? ""}
                  onChange={(e) => {
                    const to = e.currentTarget.value;
                    setPicks((p) => ({ ...p, [job.id]: to }));
                    if (save.state.kind === "refused") save.reset();
                  }}
                >
                  <option value="">Pick someone</option>
                  {login.team.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
      )}

      <div className={`${fieldStyles.field} ${styles.lastDay}`}>
        <label htmlFor={dayId} className={fieldStyles.label}>
          Last working day
        </label>
        <input
          id={dayId}
          type="date"
          className={fieldStyles.input}
          value={lastDay}
          min={login.firstDay}
          onChange={(e) => {
            setLastDay(e.currentTarget.value);
            if (save.state.kind === "refused") save.reset();
          }}
          aria-describedby={`${dayId}-hint${dayProblem ? ` ${dayId}-problem` : ""}`}
          aria-invalid={dayProblem ? true : undefined}
          required
        />
        <span id={`${dayId}-hint`} className={fieldStyles.hint}>
          {lastDayHint(name, parseIsoDay(lastDay))}
        </span>
        <FormError id={`${dayId}-problem`}>{dayProblem}</FormError>
      </div>

      <div className={styles.sheetActions}>
        <SaveButton
          state={save.state}
          unchanged={!!waiting && save.state.kind !== "stuck"}
          onRetry={() => save.retry(onClosed)}
          beside={
            <>
              <Button variant="ghost" onClick={onClose}>
                Keep it open
              </Button>
              {waiting && <span className={fieldStyles.hint}>{waiting}</span>}
            </>
          }
        >
          Close the login
        </SaveButton>
        {jobProblem && <div className={styles.sheetProblem}><FormError>{jobProblem}</FormError></div>}
      </div>
    </form>
  );
}

/** A closed login: what it means, and the way back. Reopening makes them active, or invited if they never signed in. */
type ReopenPanelProps = { personId: string; name: string; login: Login; arrived: boolean; onReopened: () => void };

function ReopenPanel({ personId, name, login, arrived, onReopened }: ReopenPanelProps) {
  const own = useOwnWrites();
  const save = useSave();
  const heading = useRef<HTMLHeadingElement>(null);
  // Just closed from the sheet: the keyboard comes here, to what the page says now.
  useEffect(() => {
    if (arrived) heading.current?.focus({ preventScroll: true });
  }, [arrived]);

  function submit(event: FormEvent) {
    event.preventDefault();
    save.run(async () => {
      const answer = await reopenPersonLogin(personId);
      if (answer.updatedAt) own.add(answer.updatedAt);
      return answer;
    }, onReopened);
  }

  return (
    <Panel as="section" padded aria-labelledby="login-title" className={styles.login}>
      <div className={styles.loginText}>
        <PanelLabel id="login-title" ref={heading} tabIndex={-1}>
          Reopen {name}&apos;s login
        </PanelLabel>
        <p className={styles.loginBody}>
          {name} can&apos;t sign in, and isn&apos;t on Home or the pay run. Reopening lets {name} sign in again
          {login.email ? ` with ${login.email}` : ""}
          {login.neverSignedIn ? ", as invited: they haven't signed in yet." : "."} Their pay picks up from the salary history above.
        </p>
      </div>
      <form onSubmit={submit}>
        <SaveButton state={save.state} variant="secondary" onRetry={() => save.retry(onReopened)}>
          Reopen login
        </SaveButton>
      </form>
    </Panel>
  );
}
