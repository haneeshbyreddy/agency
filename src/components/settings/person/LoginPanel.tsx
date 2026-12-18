"use client";

import { useId, useState, type FormEvent } from "react";
import { closePersonLogin, reopenPersonLogin } from "@/app/(app)/settings/people/[id]/actions";
import { Button } from "@/components/Button";
import { FormError, fieldStyles } from "@/components/Field";
import { Panel, PanelLabel } from "@/components/Panel";
import { SaveButton, Sheet, useSave } from "@/components/form";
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
  if (closed) return <ReopenPanel personId={personId} name={name} login={login} />;

  return (
    <Panel as="section" padded aria-labelledby="login-title" className={styles.login}>
      <div className={styles.loginText}>
        <PanelLabel id="login-title">{isYou ? "Your login" : `Close ${name}'s login`}</PanelLabel>
        <p className={styles.loginBody}>
          {isYou
            ? "For when someone leaves. Jobs, files, attendance and past pay stay, with the name on them, and a login can be reopened any time."
            : `For when someone leaves. ${name} can't sign in, and leaves Home and the next pay run. Jobs, files, attendance and past pay stay, with ${name}'s name on them. A login can be reopened any time.`}
        </p>
      </div>
      {login.cantClose ? (
        <p className={styles.rule}>{login.cantClose}</p>
      ) : (
        <>
          <Button variant="secondary" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            Close {name}&apos;s login…
          </Button>
          <Sheet open={open} onClose={() => setOpen(false)} label={`Before ${name}'s login closes.`}>
            {open && <CloseSheet personId={personId} name={name} login={login} onClose={() => setOpen(false)} />}
          </Sheet>
        </>
      )}
    </Panel>
  );
}

function CloseSheet({ personId, name, login, onClose }: { personId: string; name: string; login: Login; onClose: () => void }) {
  const own = useOwnWrites();
  const save = useSave();
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [lastDay, setLastDay] = useState(login.lastDay);
  const dayId = useId();
  const titleId = useId();
  const waiting = handoverHint(login.leads, picks) ?? (parseIsoDay(lastDay) ? null : "Pick the last working day.");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (waiting) return;
    const sent = { handovers: picks, lastWorkingDay: lastDay };
    save.run(async () => {
      const answer = await closePersonLogin(personId, sent);
      if (answer.updatedAt) own.add(answer.updatedAt);
      return answer;
    }, onClose);
  }

  const refused = save.state.kind === "refused" ? save.state : null;
  const dayProblem = refused?.field === "lastWorkingDay" ? refused.problem : null;
  // A job's own refusal (its new lead left the list meanwhile) shows under the buttons.
  const jobProblem = refused?.field && refused.field !== "lastWorkingDay" ? refused.problem : null;

  return (
    <form onSubmit={submit} aria-labelledby={titleId} noValidate>
      <h2 id={titleId} className={styles.sheetTitle}>
        Before {name}&apos;s login closes.
      </h2>
      <p className={styles.sheetText}>{handoverSentence(name, login.leads.length, login.helps)}</p>

      {login.leads.length > 0 && (
        <ul className={styles.handovers}>
          {login.leads.map((job) => (
            <li key={job.id} className={styles.handover}>
              <span>
                <b className={styles.jobTitle}>{job.title}</b>
                <span className={styles.hint}>{job.about}</span>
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
        <span id={`${dayId}-hint`} className={styles.hint}>
          {lastDayHint(name, parseIsoDay(lastDay))}
        </span>
        {dayProblem && (
          <span id={`${dayId}-problem`} className={styles.problem} role="alert">
            {dayProblem}
          </span>
        )}
      </div>

      <div className={styles.sheetActions}>
        <SaveButton
          state={save.state}
          unchanged={!!waiting && save.state.kind !== "stuck"}
          onRetry={() => save.retry(onClose)}
          beside={
            <>
              <Button variant="ghost" onClick={onClose}>
                Keep it open
              </Button>
              {waiting && <span className={styles.hint}>{waiting}</span>}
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
function ReopenPanel({ personId, name, login }: { personId: string; name: string; login: Login }) {
  const own = useOwnWrites();
  const save = useSave();

  function submit(event: FormEvent) {
    event.preventDefault();
    save.run(async () => {
      const answer = await reopenPersonLogin(personId);
      if (answer.updatedAt) own.add(answer.updatedAt);
      return answer;
    });
  }

  return (
    <Panel as="section" padded aria-labelledby="login-title" className={styles.login}>
      <div className={styles.loginText}>
        <PanelLabel id="login-title">Reopen {name}&apos;s login</PanelLabel>
        <p className={styles.loginBody}>
          {name} can&apos;t sign in, and isn&apos;t on Home or the pay run. Reopening lets {name} sign in again
          {login.email ? ` with ${login.email}` : ""}
          {login.neverSignedIn ? ", as invited: they haven't signed in yet." : "."} Their pay picks up from the salary history above.
        </p>
      </div>
      <form onSubmit={submit}>
        <SaveButton state={save.state} variant="secondary" onRetry={() => save.retry()}>
          Reopen login
        </SaveButton>
      </form>
    </Panel>
  );
}
