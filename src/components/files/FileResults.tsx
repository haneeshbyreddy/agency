"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button, LinkButton } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { FileRow } from "@/components/FileRow";
import { panelClass } from "@/components/Panel";
import { RiseOnce } from "@/components/RiseOnce";
import { seenAttr } from "@/components/Seen";
import { moreToShow, PAGE_SIZE, type FoundFile } from "@/lib/fileSearch";
import { KIND_LABEL } from "@/lib/files";
import { Matched } from "./Matched";
import styles from "./files.module.css";

type Props = {
  found: FoundFile[];
  words: string[];
  /** How many rows are showing: 50, then 50 more each time. */
  limit: number;
  onMore: () => void;
  onClear: () => void;
};

/**
 * One quiet panel of rows, newest first. The first 50 rise once per tab
 * visit; typing only narrows the list (a lookup: nothing moved, so nothing
 * animates). Each "Show N more" adds its rows as a block that fades in, and
 * moves focus to the first of them.
 */
export function FileResults({ found, words, limit, onMore, onClear }: Props) {
  const newest = useRef<HTMLUListElement>(null);
  const focusNewest = useRef(false);
  const more = moreToShow(found.length, limit);

  useEffect(() => {
    if (!focusNewest.current) return;
    focusNewest.current = false;
    newest.current?.querySelector("a")?.focus();
  }, [limit]);

  if (found.length === 0) {
    return (
      <section aria-label="Results" className={`${panelClass} ${styles.results}`}>
        <EmptyState bare action={<LinkButton onClick={onClear}>Clear filters</LinkButton>}>
          Nothing matches. Try the client&apos;s name, or clear the filters.
        </EmptyState>
      </section>
    );
  }

  const shown = found.slice(0, limit);
  const blocks: FoundFile[][] = [];
  for (let i = 0; i < shown.length; i += PAGE_SIZE) blocks.push(shown.slice(i, i + PAGE_SIZE));

  const rows = (files: FoundFile[]) => files.map((f) => <Row key={f.id} file={f} words={words} />);

  return (
    <section aria-label="Results" className={`${panelClass} ${styles.results}`} onAnimationEnd={markSeenWhenRisen}>
      <RiseOnce name="files" className={`${styles.list} ${styles.rises}`}>
        {rows(blocks[0])}
      </RiseOnce>
      {blocks.slice(1).map((block, i) => (
        <ul key={i} ref={i === blocks.length - 2 ? newest : undefined} className={`${styles.list} ${styles.added}`}>
          {rows(block)}
        </ul>
      ))}
      {more > 0 && (
        <div className={styles.moreRow}>
          <Button
            variant="ghost"
            size="small"
            onClick={() => {
              focusNewest.current = true;
              onMore();
            }}
          >
            Show {more} more
          </Button>
        </div>
      )}
    </section>
  );
}

function Row({ file, words }: { file: FoundFile; words: string[] }) {
  return (
    <FileRow
      name={file.name}
      nameLabel={
        <>
          <Matched text={file.name} words={words} />
          {/* The kind is drawn as an icon; say it too. */}
          <span className="visually-hidden">, {KIND_LABEL[file.kind].toLowerCase()}</span>
        </>
      }
      href={file.href}
      kind={file.kind}
      isFinal={file.isFinal}
      meta={[
        <Link key="job" href={`/jobs/${file.jobId}`} className={styles.metaLink}>
          <Matched text={file.jobTitle} words={words} quiet />
        </Link>,
        <Link key="client" href={`/clients/${file.clientId}`} className={styles.metaLink}>
          <Matched text={file.clientName} words={words} quiet />
        </Link>,
        file.on,
        file.by,
      ]}
    />
  );
}

/**
 * Rows rise once per tab visit. FileRow draws its own <li>, so the rise is
 * styled from here (files.module.css) rather than with riseClass; once the
 * tenth row (or the last, if fewer) has landed, the list is marked seen for
 * this tab, the same way RiseOnce marks its own lists.
 */
function markSeenWhenRisen(event: React.AnimationEvent<HTMLElement>) {
  const items = event.currentTarget.querySelector(`[data-rise="files"]`)?.children;
  if (items && items.length > 0 && event.target === items[Math.min(items.length, 10) - 1]) {
    document.documentElement.setAttribute(seenAttr("files"), "");
  }
}
