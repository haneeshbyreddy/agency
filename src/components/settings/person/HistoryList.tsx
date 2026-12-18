"use client";

import { useFlip } from "@/lib/motion";
import type { HistoryLine } from "@/lib/person";
import styles from "./person.module.css";

/**
 * Pay or leave history, newest first: "₹32,000 from April 2026 · Ravi on 28 Mar".
 * A new line fades in where it lands and the older ones slide down (useFlip).
 */
export function HistoryList({ label, lines }: { label: string; lines: HistoryLine[] }) {
  const ref = useFlip<HTMLOListElement>();
  if (lines.length === 0) return null;
  return (
    <>
      <h3 className={styles.label}>{label}</h3>
      <ol ref={ref} className={styles.history}>
        {lines.map((line) => (
          <li key={line.id} data-flip={line.id}>
            <b>{line.lead}</b> {line.rest} <span className={styles.soft}>· {line.who}</span>
          </li>
        ))}
      </ol>
    </>
  );
}
