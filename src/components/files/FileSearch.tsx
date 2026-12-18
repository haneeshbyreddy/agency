"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  countWords,
  filterFiles,
  filtersToSearch,
  isFiltering,
  NO_FILTERS,
  PAGE_SIZE,
  sameFilters,
  searchWords,
  type FileFilters,
  type FoundFile,
} from "@/lib/fileSearch";
import type { FileKind } from "@/lib/files";
import { FileResults } from "./FileResults";
import { FilterBar } from "./FilterBar";
import { SearchField } from "./SearchField";
import styles from "./files.module.css";

type Props = {
  /** Every file, newest first. Searched here, in the browser, so results keep up with typing. */
  files: FoundFile[];
  kinds: FileKind[];
  /** What the address asked for. */
  initial: FileFilters;
  /** The name of `initial.clientId`, for its pill. */
  clientName: string | null;
};

export function FileSearch({ files, kinds, initial, clientName }: Props) {
  const [filters, setFilters] = useState(initial);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const input = useRef<HTMLInputElement>(null);

  // The page was sent a different address (a search from the header while
  // already here): follow it.
  const [asked, setAsked] = useState(initial);
  if (!sameFilters(asked, initial)) {
    setAsked(initial);
    setFilters(initial);
    setLimit(PAGE_SIZE);
  }

  const found = useMemo(() => filterFiles(files, filters), [files, filters]);
  const words = useMemo(() => searchWords(filters.q), [filters.q]);

  // The address keeps up, so a link pasted in WhatsApp opens the same search.
  // Replaced, not pushed: each key press isn't a page to go back to.
  useEffect(() => {
    const search = filtersToSearch(filters);
    if (search !== window.location.search) window.history.replaceState(null, "", `${window.location.pathname}${search}`);
  }, [filters]);

  // On a laptop the box is ready to type into, with the cursor after any words
  // already there. Not on a phone: the keyboard would cover the results.
  useEffect(() => {
    const el = input.current;
    if (!el || !window.matchMedia("(pointer: fine)").matches) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  function change(next: Partial<FileFilters>) {
    setFilters((f) => ({ ...f, ...next }));
    setLimit(PAGE_SIZE);
  }

  function clearAll() {
    setFilters(NO_FILTERS);
    setLimit(PAGE_SIZE);
    input.current?.focus();
  }

  return (
    <>
      <section aria-label="Search" className={styles.searchArea}>
        <SearchField value={filters.q} onChange={(q) => change({ q })} inputRef={input} />
        <FilterBar
          filters={filters}
          kinds={kinds}
          clientName={clientName}
          count={countWords(found.length, isFiltering(filters))}
          onChange={change}
          onRemoveClient={() => {
            change({ clientId: null });
            // The pill is gone; carry on from the search box.
            input.current?.focus();
          }}
        />
      </section>
      <FileResults found={found} words={words} limit={limit} onMore={() => setLimit((l) => l + PAGE_SIZE)} onClear={clearAll} />
    </>
  );
}
