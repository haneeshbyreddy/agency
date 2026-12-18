"use client";

import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { changeDeadline, renameJob } from "@/app/(app)/jobs/[id]/actions";
import { Button, LinkButton } from "@/components/Button";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { Highlight } from "@/components/Highlight";
import { PageTitle, titleFieldClass } from "@/components/PageTitle";
import type { JobData } from "@/lib/job";
import { TITLE_MAX } from "@/lib/jobFields";
import { ParkForm } from "./ParkForm";
import styles from "./job.module.css";
import { useJobForm } from "./useJobForm";

type Props = Pick<JobData, "title" | "deadline" | "clientName" | "tag" | "when"> & {
  jobId: string;
  clientHref: string;
  canPark: boolean;
  canChangeDeadline: boolean;
};

type Mode = "view" | "rename" | "deadline";

/** "Today.", "Clients.": page titles end in a full stop. A job's name does too. */
const withStop = (title: string) => (/[.!?]$/.test(title) ? title : `${title}.`);

/** Escape puts it back as it was. */
const escapeTo = (cancel: () => void) => (event: KeyboardEvent) => {
  if (event.key === "Escape") {
    event.preventDefault();
    cancel();
  }
};

/** As tall as the name: a long one wraps over two lines, like the title it stands in for. */
function fitHeight(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

/** Opens fitted, with the caret after the last word. Stable, so it runs once per opening. */
function openName(el: HTMLTextAreaElement | null) {
  if (!el) return;
  fitHeight(el);
  el.focus();
  el.setSelectionRange(el.value.length, el.value.length);
}

/**
 * The job's name and the sentence under it. "Rename" turns the name itself
 * into a field; "Change deadline" opens a date beside the sentence that says
 * when it's due. Each save writes a line in "How it moved".
 */
export function EditableHero({ jobId, title, deadline, clientHref, clientName, tag, when, canPark, canChangeDeadline }: Props) {
  const [mode, setMode] = useState<Mode>("view");
  const renameLink = useRef<HTMLButtonElement>(null);
  const deadlineLink = useRef<HTMLButtonElement>(null);
  const renameForm = useId();

  // Back to reading, with focus on the link that opened it.
  const closeTo = (link: RefObject<HTMLButtonElement | null>) => () => {
    setMode("view");
    requestAnimationFrame(() => link.current?.focus());
  };
  const closeRename = closeTo(renameLink);
  const closeDeadline = closeTo(deadlineLink);

  return (
    <section className={styles.hero} aria-label="This job">
      <PageTitle
        title={withStop(title)}
        long
        tag={tag.label}
        tagStage={tag.stage}
        tagAt={0.06}
        className={styles.heroTitle}
        heading={
          mode === "rename" ? (
            <textarea
              form={renameForm}
              name="title"
              aria-label="The job's name"
              defaultValue={title}
              required
              maxLength={TITLE_MAX}
              rows={1}
              autoComplete="off"
              ref={openName}
              onInput={(e) => fitHeight(e.currentTarget)}
              onKeyDown={(e) => {
                // A name is one line: Enter saves it.
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                } else escapeTo(closeRename)(e);
              }}
              className={titleFieldClass}
            />
          ) : undefined
        }
      >
        For{" "}
        <Link href={clientHref} className={styles.clientLink}>
          {clientName}
        </Link>
        , {when.needsYou ? <Highlight>{when.words}</Highlight> : when.words}.
      </PageTitle>

      <div className={styles.heroSide}>
        {mode === "rename" ? (
          <RenameForm id={renameForm} jobId={jobId} onClose={closeRename} />
        ) : mode === "deadline" ? (
          <DeadlineForm jobId={jobId} deadline={deadline} onClose={closeDeadline} />
        ) : (
          <>
            <div className={styles.links}>
              <LinkButton ref={renameLink} onClick={() => setMode("rename")}>
                Rename
              </LinkButton>
              {canChangeDeadline && (
                <LinkButton ref={deadlineLink} onClick={() => setMode("deadline")}>
                  {deadline ? "Change deadline" : "Set a deadline"}
                </LinkButton>
              )}
            </div>
            {canPark && <ParkForm jobId={jobId} park />}
          </>
        )}
      </div>
    </section>
  );
}

/** Save and Cancel for the name, which is typed into the title itself (joined to this form by its id). */
function RenameForm({ id, jobId, onClose }: { id: string; jobId: string; onClose: () => void }) {
  const { onSubmit, pending, error } = useJobForm(renameJob, onClose);
  return (
    <form id={id} onSubmit={onSubmit} onKeyDown={escapeTo(onClose)} className={`${fieldStyles.reveal} ${styles.heroForm}`}>
      <input type="hidden" name="jobId" value={jobId} />
      <div className={fieldStyles.actions}>
        <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
          Save name
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
      <FormError>{error}</FormError>
    </form>
  );
}

function DeadlineForm({ jobId, deadline, onClose }: { jobId: string; deadline: string | null; onClose: () => void }) {
  const { onSubmit, pending, error } = useJobForm(changeDeadline, onClose);
  return (
    <form onSubmit={onSubmit} onKeyDown={escapeTo(onClose)} className={`${fieldStyles.reveal} ${styles.heroForm}`}>
      <input type="hidden" name="jobId" value={jobId} />
      <Field label="Deadline">
        <input type="date" name="deadline" defaultValue={deadline ?? ""} required autoFocus className={fieldStyles.input} />
      </Field>
      <div className={fieldStyles.actions}>
        <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
          Save deadline
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
      {deadline && (
        // Skips the date's "required": taking the deadline off needs no date.
        <LinkButton type="submit" name="clear" value="1" formNoValidate disabled={pending}>
          No deadline
        </LinkButton>
      )}
      <FormError>{error}</FormError>
    </form>
  );
}
