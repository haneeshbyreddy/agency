"use client";

import { useRef, useState } from "react";
import { savePeople } from "@/app/(app)/jobs/[id]/actions";
import { Avatar } from "@/components/Avatar";
import { Button, LinkButton } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { HeightTween } from "@/components/HeightTween";
import { Panel, PanelLabel } from "@/components/Panel";
import type { JobData, JobPerson } from "@/lib/job";
import { useFlip } from "@/lib/motion";
import styles from "./job.module.css";
import { useJobForm } from "./useJobForm";

type Props = Pick<JobData, "lead" | "helpers" | "team"> & { jobId: string };

/**
 * One lead, then the people helping. Changed in place: someone new fades in,
 * and everyone else slides to their new place (a new lead moves up to the top).
 */
export function PeoplePanel({ jobId, lead, helpers, team }: Props) {
  const [editing, setEditing] = useState(false);
  const [leadId, setLeadId] = useState(lead.id);
  const changeButton = useRef<HTMLButtonElement>(null);
  const helperButton = useRef<HTMLButtonElement>(null);
  // Back to whichever link opened the form.
  const opener = useRef(changeButton);
  const list = useFlip<HTMLUListElement>();
  const close = () => {
    setEditing(false);
    requestAnimationFrame(() => opener.current.current?.focus());
  };
  const { onSubmit, pending, error, label } = useJobForm(savePeople, close);
  const open = (from: typeof changeButton) => () => {
    opener.current = from;
    setLeadId(lead.id);
    setEditing(true);
  };

  const helping = new Set(helpers.map((h) => h.id));
  // The current lead stays pickable even if they have since left.
  const choices = team.some((p) => p.id === lead.id) ? team : [{ ...lead }, ...team];
  const named = (p: { name: string; isYou: boolean }) => (p.isYou ? `${p.name} (you)` : p.name);

  return (
    <Panel as="section" padded aria-labelledby="people-title">
      <PanelLabel id="people-title">People</PanelLabel>
      <ul ref={list} className={styles.people}>
        <PersonLine key={lead.id} person={lead} role="Leads it" />
        {helpers.map((h) => (
          <PersonLine key={h.id} person={h} role="Helping" helper />
        ))}
      </ul>
      {helpers.length === 0 && (
        <EmptyState inline className={styles.nobody}>
          No one is helping yet.
        </EmptyState>
      )}

      <HeightTween value={editing ? "editing" : "reading"}>
        {editing ? (
          <form
            onSubmit={onSubmit}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                close();
              }
            }}
            className={`${fieldStyles.reveal} ${styles.stack} ${styles.after}`}
          >
            <input type="hidden" name="jobId" value={jobId} />
            <Field label="Leads it">
              <select name="leadId" value={leadId} onChange={(e) => setLeadId(e.target.value)} autoFocus className={fieldStyles.select}>
                {choices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {named(p)} · {p.title}
                  </option>
                ))}
              </select>
            </Field>
            <fieldset className={styles.helperSet}>
              <legend className={fieldStyles.label}>Helping</legend>
              <div className={styles.checks}>
                {team
                  .filter((p) => p.id !== leadId)
                  .map((p) => (
                    <label key={p.id} className={styles.check}>
                      <input type="checkbox" name="helpers" value={p.id} defaultChecked={helping.has(p.id)} />
                      {named(p)}
                    </label>
                  ))}
              </div>
            </fieldset>
            <div className={fieldStyles.actions}>
              <Button type="submit" variant="primary" pending={pending}>
                {label("Save people")}
              </Button>
              <Button variant="ghost" onClick={close}>
                Cancel
              </Button>
            </div>
            <FormError>{error}</FormError>
          </form>
        ) : (
          <div className={`${styles.links} ${styles.after}`}>
            <LinkButton ref={changeButton} onClick={open(changeButton)}>
              Change lead
            </LinkButton>
            <LinkButton ref={helperButton} onClick={open(helperButton)}>
              Add helper
            </LinkButton>
          </div>
        )}
      </HeightTween>
    </Panel>
  );
}

function PersonLine({ person, role, helper }: { person: JobPerson; role: string; helper?: boolean }) {
  return (
    <li className={styles.person} data-flip={person.id}>
      <Avatar initials={person.initials} you={person.isYou} helper={helper} />
      <span className={styles.personText}>
        <span className={helper ? styles.helperName : styles.leadName}>{person.isYou ? `${person.name} (you)` : person.name}</span>
        <span className={styles.personRole}>
          {role}
          {person.title && ` · ${person.title}`}
        </span>
      </span>
    </li>
  );
}
