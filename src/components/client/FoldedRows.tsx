"use client";

import { useRef, useState, type ReactNode } from "react";
import { LinkButton } from "@/components/Button";
import { fieldStyles } from "@/components/Field";
import styles from "./client.module.css";

/**
 * The older rows of a table, one click away (progressive disclosure):
 * "Show 3 earlier payments". Opening it shows them in place, fading in, and
 * puts focus on the first of them.
 */
export function FoldedRows({ label, colSpan, children }: { label: string; colSpan: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const body = useRef<HTMLTableSectionElement>(null);

  if (open) {
    return (
      <tbody ref={body} className={`${fieldStyles.reveal} ${styles.folded}`}>
        {children}
      </tbody>
    );
  }
  return (
    <tbody className={styles.folded}>
      <tr>
        <td colSpan={colSpan}>
          <LinkButton
            onClick={() => {
              setOpen(true);
              requestAnimationFrame(() => body.current?.querySelector<HTMLElement>("a, button")?.focus());
            }}
          >
            {label}
          </LinkButton>
        </td>
      </tr>
    </tbody>
  );
}
