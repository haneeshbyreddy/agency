"use client";

import { plural } from "@/lib/dates";
import { useFlip } from "@/lib/motion";
import { Fold } from "./Fold";
import { PanelLabel } from "./Panel";
import styles from "./ChangeList.module.css";

export type ChangeLine = {
  id: string;
  /** In bold: "₹32,000", "Ravi raised paid leave to 12 days a year". */
  lead: string;
  /** Straight after it, with its own leading space or comma: " from April 2026", ", from December 2026". */
  rest: string;
  /** Quiet, after a dot: "Ravi on 28 Mar", "today". */
  when: string;
};

/**
 * A dated history, newest first, one sentence a line: a person's pay and
 * paid leave, the agency's rules. A new line fades in at the top while the
 * others slide down (useFlip). With `latest`, the older lines fold behind
 * "Show N earlier changes". (A job's "How it moved" is oldest first, with
 * stage dots: HistoryPanel.)
 */
export function ChangeList({ lines, label, latest }: { lines: ChangeLine[]; label?: string; latest?: number }) {
  const ref = useFlip<HTMLOListElement>();
  if (lines.length === 0) return null;
  const shown = latest ? lines.slice(0, latest) : lines;
  const earlier = latest ? lines.slice(latest) : [];
  return (
    <>
      {label && (
        <PanelLabel as="h3" className={styles.label}>
          {label}
        </PanelLabel>
      )}
      <ol ref={ref} className={styles.list}>
        {shown.map((line) => (
          <Line key={line.id} line={line} flip />
        ))}
      </ol>
      {earlier.length > 0 && (
        <Fold label={`Show ${plural(earlier.length, "earlier change")}`} className={styles.earlier}>
          <ol className={styles.list}>
            {earlier.map((line) => (
              <Line key={line.id} line={line} />
            ))}
          </ol>
        </Fold>
      )}
    </>
  );
}

function Line({ line, flip }: { line: ChangeLine; flip?: boolean }) {
  return (
    <li data-flip={flip ? line.id : undefined}>
      <b className={styles.lead}>{line.lead}</b>
      {line.rest}
      {/* A no-break space: "· today" never starts a line of its own. */}
      {"\u00a0"}
      <span className={styles.when}>· {line.when}</span>
    </li>
  );
}
