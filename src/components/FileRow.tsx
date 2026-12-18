import Link from "next/link";
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { KIND_LABEL, type FileKind } from "@/lib/files";
import styles from "./FileRow.module.css";

type FileRowProps = {
  name: string;
  /** How the name is drawn, when it isn't plain text: the part matching a search, underlined. */
  nameLabel?: ReactNode;
  /** Where it opens (a Drive or Figma link). */
  href: string | null;
  kind: FileKind;
  isFinal: boolean;
  /** The quiet second line, joined with dots: kind, where, when, who; and job and client (as links) where the page needs them. */
  meta: ReactNode[];
  /** The row's one action, like "Make Final". The Final shows its pill instead. */
  action?: ReactNode;
  /** For a list's motion: `riseClass`/`riseStyle(i)`, and `data-flip` keys go on `flipKey`. */
  className?: string;
  style?: CSSProperties;
  flipKey?: string;
};

/** The job or client in a file's second line: a quiet link in the line's own colour. */
export function MetaLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={styles.metaLink}>
      {children}
    </Link>
  );
}

/** One file. The Final carries a black "Final" pill. */
export function FileRow({ name, nameLabel, href, kind, isFinal, meta, action, className, style, flipKey }: FileRowProps) {
  return (
    <li className={[styles.row, isFinal && styles.final, className].filter(Boolean).join(" ")} style={style} data-flip={flipKey}>
      <KindIcon kind={kind} />
      <span className={styles.text}>
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={styles.name}>
            {nameLabel ?? name}
            <svg aria-hidden="true" className={styles.opens} width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.5 2h5.5v5.5M10 2 3 9" />
            </svg>
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        ) : (
          <span className={styles.name}>{nameLabel ?? name}</span>
        )}
        <span className={styles.meta}>
          {meta.map((part, i) => (
            <Fragment key={i}>
              {i > 0 && " · "}
              {part}
            </Fragment>
          ))}
        </span>
      </span>
      {isFinal ? <FinalPill /> : action}
    </li>
  );
}

export function FinalPill() {
  return (
    <span className={styles.finalPill}>
      <svg aria-hidden="true" width="11" height="11" viewBox="0 0 12 12" fill="currentColor">
        <path d="M6 .8l1.6 3.3 3.6.5-2.6 2.5.6 3.6L6 9l-3.2 1.7.6-3.6L.8 4.6l3.6-.5z" />
      </svg>
      Final
    </span>
  );
}

/** A small drawing of what kind of file it is. The kind is also written in the row's second line. */
function KindIcon({ kind }: { kind: FileKind }) {
  return (
    <svg aria-hidden="true" data-kind={KIND_LABEL[kind]} className={styles.icon} width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[kind]}
    </svg>
  );
}

const page = <path d="M9 3h11l7 7v21H9z M20 3v7h7" />;

const ICONS: Record<FileKind, ReactNode> = {
  video: (
    <>
      <rect x="3" y="7" width="28" height="20" rx="4" />
      <path d="M14 12.5v9l7-4.5z" fill="currentColor" />
    </>
  ),
  photo: (
    <>
      <rect x="3" y="7" width="28" height="20" rx="4" />
      <circle cx="12" cy="14" r="2.5" />
      <path d="M4 25l8-7 5 4 5-6 9 8" />
    </>
  ),
  design: (
    <>
      <circle cx="13" cy="14" r="8" />
      <rect x="15" y="16" width="14" height="14" rx="2" />
    </>
  ),
  print: (
    <>
      {page}
      <path d="M13 18h10M13 23h7" />
    </>
  ),
  copy: <path d="M6 9h22M6 15h22M6 21h22M6 27h13" />,
  other: page,
};
