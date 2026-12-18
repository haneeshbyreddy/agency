"use client";

import { Toggle } from "@/components/Button";
import { KIND_LABEL, type FileKind } from "@/lib/files";
import type { FileFilters } from "@/lib/fileSearch";
import styles from "./files.module.css";

type Props = {
  filters: FileFilters;
  kinds: FileKind[];
  clientName: string | null;
  count: string;
  onChange: (next: Partial<FileFilters>) => void;
  onRemoveClient: () => void;
};

/**
 * Kind (only the kinds that have files), Final only, and a client when the
 * Client page sent you here. On the right: the order, or how many were found.
 */
export function FilterBar({ filters, kinds, clientName, count, onChange, onRemoveClient }: Props) {
  return (
    <div className={styles.filters}>
      <div role="group" aria-label="Kind of file" className={styles.group}>
        <Toggle pressed={!filters.kind} onClick={() => onChange({ kind: null })}>
          All
        </Toggle>
        {kinds.map((kind) => (
          // Pressing the kind that is on turns it off again: back to All.
          <Toggle key={kind} pressed={filters.kind === kind} onClick={() => onChange({ kind: filters.kind === kind ? null : kind })}>
            {KIND_LABEL[kind]}
          </Toggle>
        ))}
      </div>
      <span className={styles.divider} aria-hidden="true" />
      <Toggle pressed={filters.finalOnly} onClick={() => onChange({ finalOnly: !filters.finalOnly })}>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
          <path d="M6 .8l1.6 3.3 3.6.5-2.6 2.5.6 3.6L6 9l-3.2 1.7.6-3.6L.8 4.6l3.6-.5z" />
        </svg>
        Final only
      </Toggle>
      {filters.clientId && clientName && (
        <>
          <span className={styles.divider} aria-hidden="true" />
          {/* A filter that is on, like the others. Pressing it takes it away. */}
          <Toggle pressed onClick={onRemoveClient} title="Show every client's files">
            <span className="visually-hidden">Only </span>
            {clientName}
            <svg aria-hidden="true" width="10" height="10" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 3l8 8M11 3l-8 8" />
            </svg>
          </Toggle>
        </>
      )}
      <span className={styles.count} aria-live="polite">
        {count}
      </span>
    </div>
  );
}
