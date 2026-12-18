"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./form.module.css";

type Props = {
  open: boolean;
  /** Escape, the backdrop, or a Cancel inside it. */
  onClose: () => void;
  /** The id of its title inside ("Before Anjali's login closes."), read out when it opens. */
  titleId: string;
  children: ReactNode;
};

/**
 * A sheet for the one decision that needs the rest of the page held back:
 * closing a login. A real modal <dialog>, named by its title: focus moves in
 * and stays in (the page behind is inert), Escape closes it, and focus goes
 * back to whatever opened it. It is lifted, so it has the peek card's shadow.
 */
export function Sheet({ open, onClose, titleId, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current = document.activeElement;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      if (opener.current instanceof HTMLElement) opener.current.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={styles.sheet}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog itself.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.sheetBody}>{children}</div>
    </dialog>
  );
}

/** The sheet's big title and the sentence under it; a form's result that takes its panel ("Neha is on the list.") uses the same. */
export const sheetStyles = { title: styles.sheetTitle, text: styles.sheetText };
