"use client";

import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { useFlip } from "@/lib/motion";
import { popIn, useOnChange } from "./Changing";
import styles from "./job.module.css";

type FileFlipProps = {
  /** Every file's id, in the order its row is drawn: the Final, the latest, then the older ones. */
  order: string[];
  finalId: string | null;
  children: ReactNode;
};

/**
 * The job's files, so the eye can follow them. A new Final slides to the top
 * while the old one slides down into date order, and its pill pops in; a new
 * file fades in at the top while the rest move down (useFlip).
 *
 * FileRow draws its own <li> (it is shared with Files and Client), so the rows
 * are marked with their ids here, in order, just before useFlip measures them.
 * A row folded away under "Show older files" isn't on screen, so it isn't
 * measured; opening the fold fades those rows in.
 */
export function FileFlip({ order, finalId, children }: FileFlipProps) {
  // Declared before useFlip so it runs first after each commit (layout effects run in order).
  useLayoutEffect(() => {
    const rows = ref.current?.querySelectorAll<HTMLElement>(`.${styles.fileList} > li`) ?? [];
    rows.forEach((row, i) => {
      // Not getClientRects: a closed <details> may still lay out what it hides.
      if (order[i] && !row.closest("details:not([open])")) row.dataset.flip = order[i];
      else delete row.dataset.flip;
    });
  });
  const ref = useFlip<HTMLDivElement>();

  // Opening the fold puts rows on screen without a new render: render, so they are measured.
  const [, setOpened] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const opened = () => setOpened((n) => n + 1);
    el.addEventListener("toggle", opened, true);
    return () => el.removeEventListener("toggle", opened, true);
  }, [ref]);

  useOnChange(finalId ?? "", () => {
    const row = finalId ? ref.current?.querySelector<HTMLElement>(`[data-flip="${CSS.escape(finalId)}"]`) : null;
    if (!row) return;
    popIn(row.lastElementChild);
    // "Make Final" went away with its row's change: keep the keyboard on the new Final.
    if (document.activeElement === document.body) row.querySelector("a")?.focus({ preventScroll: true });
  });

  return (
    <div ref={ref} className={styles.fileBlock}>
      {children}
    </div>
  );
}
