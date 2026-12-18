"use client";

import { useRef, useState } from "react";
import { addFileLink } from "@/app/(app)/jobs/[id]/actions";
import { Button } from "@/components/Button";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { HeightTween } from "@/components/HeightTween";
import { FILE_KINDS, guessKind, KIND_LABEL, nameFromLink, parseLink, type FileKind } from "@/lib/files";
import styles from "./job.module.css";
import { useJobForm } from "./useJobForm";

/**
 * Paste a link; the name and kind appear, filled in where the link says.
 * Heavy video stays in Drive, so a link is the usual way in. Uploads come later.
 */
export function AddFileLink({ jobId }: { jobId: string }) {
  const [link, setLink] = useState("");
  const [name, setName] = useState("");
  const [nameTyped, setNameTyped] = useState(false);
  const [kind, setKind] = useState<FileKind | null>(null);
  const linkInput = useRef<HTMLInputElement>(null);

  const reset = () => {
    setLink("");
    setName("");
    setNameTyped(false);
    setKind(null);
  };
  // Added: the new row arrives at the top of the list, and the box is ready for the next link.
  const { onSubmit, pending, error, label } = useJobForm(addFileLink, () => {
    reset();
    requestAnimationFrame(() => linkInput.current?.focus());
  });

  const open = link.trim() !== "";
  const shownKind = kind ?? guessKind(name, parseLink(link) ?? "");

  return (
    <HeightTween value={open ? "open" : "closed"}>
      <form
        onSubmit={onSubmit}
        onKeyDown={(e) => {
          // Escape empties the box and folds it back, with the caret in the link field.
          if (e.key === "Escape" && open) {
            e.preventDefault();
            reset();
            linkInput.current?.focus();
          }
        }}
        className={styles.addFile}
      >
        <input type="hidden" name="jobId" value={jobId} />
        <label htmlFor="add-file-link" className="visually-hidden">
          Link to the file
        </label>
        {/* The whole line takes a paste, the link icon included. */}
        <div className={styles.addFileLine} onClick={() => linkInput.current?.focus()}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
          </svg>
          <input
            ref={linkInput}
            id="add-file-link"
            name="link"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="Paste a Drive or Figma link"
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              if (!nameTyped) setName(nameFromLink(e.target.value));
            }}
            className={styles.addFileInput}
          />
        </div>

        {open && (
          <div className={`${fieldStyles.row} ${fieldStyles.reveal} ${styles.addFileMore}`}>
            <Field label="Name" grow>
              <input
                name="name"
                required
                maxLength={200}
                autoComplete="off"
                placeholder="What the team calls it"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameTyped(true);
                }}
                className={fieldStyles.input}
              />
            </Field>
            <Field label="Kind">
              <select name="kind" value={shownKind} onChange={(e) => setKind(e.target.value as FileKind)} className={fieldStyles.select}>
                {FILE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </Field>
            <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
              {label("Add file")}
            </Button>
          </div>
        )}
        <FormError>{error}</FormError>
      </form>
    </HeightTween>
  );
}
