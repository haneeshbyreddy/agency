"use client";

import { useRef, useState } from "react";
import { saveBrief } from "@/app/(app)/jobs/[id]/actions";
import { Button, LinkButton } from "@/components/Button";
import { FormError, fieldStyles } from "@/components/Field";
import { Panel, PanelLabel } from "@/components/Panel";
import styles from "./job.module.css";
import { useJobForm } from "./useJobForm";

/** Opens with the caret after the last word, ready to add to it. Stable, so it runs once per opening. */
function caretAtEnd(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.focus();
  el.setSelectionRange(el.value.length, el.value.length);
}

/** What the client asked for, in a few lines. Edited in place. */
export function BriefPanel({ jobId, brief }: { jobId: string; brief: string }) {
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const close = () => {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  };
  const { onSubmit, pending, error } = useJobForm(saveBrief, close);

  return (
    <Panel as="section" padded aria-labelledby="brief-title">
      <PanelLabel id="brief-title">Brief</PanelLabel>
      {editing ? (
        <form onSubmit={onSubmit} className={`${fieldStyles.reveal} ${styles.stack}`}>
          <input type="hidden" name="jobId" value={jobId} />
          <label htmlFor="brief-text" className="visually-hidden">
            Brief
          </label>
          <textarea
            id="brief-text"
            name="brief"
            defaultValue={brief}
            rows={6}
            maxLength={4000}
            ref={caretAtEnd}
            className={fieldStyles.textarea}
          />
          <div className={fieldStyles.actions}>
            <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
              Save brief
            </Button>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
          </div>
          <FormError>{error}</FormError>
        </form>
      ) : (
        <>
          <p className={brief ? styles.briefText : styles.quiet}>{brief || "No brief yet."}</p>
          <LinkButton ref={editButton} onClick={() => setEditing(true)} className={styles.after}>
            {brief ? "Edit brief" : "Write the brief"}
          </LinkButton>
        </>
      )}
    </Panel>
  );
}
