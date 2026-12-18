"use client";

import { useEffect, useRef, useState } from "react";
import { saveBrief } from "@/app/(app)/jobs/[id]/actions";
import { Button, LinkButton } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { FormError, fieldStyles } from "@/components/Field";
import { HeightTween } from "@/components/HeightTween";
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
  // What it said when editing started: someone else's change since then is refused, not written over.
  const [was, setWas] = useState(brief);
  const editButton = useRef<HTMLButtonElement>(null);
  const close = () => {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  };
  const { onSubmit, pending, error, refused, label } = useJobForm(saveBrief, close);
  // After a refusal the page shows theirs, and saving again starts from it. ("Stuck." changed nothing: it keeps its `was`.)
  useEffect(() => {
    if (refused) setWas(brief);
  }, [refused, brief]);

  return (
    <Panel as="section" padded aria-labelledby="brief-title">
      <PanelLabel id="brief-title">Brief</PanelLabel>
      <HeightTween value={editing ? "editing" : "reading"}>
        {editing ? (
          <form
            onSubmit={onSubmit}
            onKeyDown={(e) => {
              // Enter writes a new line in a brief; Escape cancels, and Ctrl or ⌘ with Enter saves.
              if (e.key === "Escape") {
                e.preventDefault();
                close();
              } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                e.currentTarget.requestSubmit();
              }
            }}
            className={`${fieldStyles.reveal} ${styles.stack}`}
          >
            <input type="hidden" name="jobId" value={jobId} />
            <input type="hidden" name="was" value={was} />
            <label htmlFor="brief-text" className="visually-hidden">
              Brief
            </label>
            <textarea
              key={brief}
              id="brief-text"
              name="brief"
              defaultValue={brief}
              rows={6}
              maxLength={4000}
              placeholder="What the client asked for, in a few lines"
              ref={caretAtEnd}
              className={fieldStyles.textarea}
            />
            <div className={fieldStyles.actions}>
              <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
                {label("Save brief")}
              </Button>
              <Button variant="ghost" onClick={close}>
                Cancel
              </Button>
            </div>
            <FormError>{error}</FormError>
          </form>
        ) : (
          <>
            {brief ? (
              <p className={styles.briefText}>{brief}</p>
            ) : (
              <EmptyState inline>No brief yet. A few lines on what the client asked for is enough.</EmptyState>
            )}
            <LinkButton ref={editButton} onClick={() => {
                setWas(brief);
                setEditing(true);
              }} className={styles.after}>
              {brief ? "Edit brief" : "Write the brief"}
            </LinkButton>
          </>
        )}
      </HeightTween>
    </Panel>
  );
}
