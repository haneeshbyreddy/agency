// Finding a file across every job: by its own name, its job or its client.
// Plain functions with no database, so the Files page can filter as you type
// with no wait, and the rules here are tested.

import { agencyDateOf, formatDayMonth, plural } from "./dates";
import { FILE_KINDS, type FileKind } from "./files";

/** One file as the Files page shows it. Files are not money: everyone sees the same list. */
export type FoundFile = {
  id: string;
  name: string;
  /** Where it opens (a Drive or Figma link). */
  href: string | null;
  kind: FileKind;
  isFinal: boolean;
  jobId: string;
  jobTitle: string;
  clientId: string;
  clientName: string;
  /** Who added it: a first name, or "you". */
  by: string;
  /** "15 Dec", or "15 Dec 2025" from another year. */
  on: string;
  /** When it was added, in ms, for newest first. */
  at: number;
};

export type FileFilters = {
  /** What was typed, as typed. */
  q: string;
  kind: FileKind | null;
  finalOnly: boolean;
  /** Only one client's files: the Client page links here with `?client=<id>`. */
  clientId: string | null;
};

export const NO_FILTERS: FileFilters = { q: "", kind: null, finalOnly: false, clientId: null };

/** How many rows show before "Show N more". */
export const PAGE_SIZE = 50;

// ── Comparing text ─────────────────────────────────────────

const QUOTES: Record<string, string> = { "\u2018": "'", "\u2019": "'", "\u201C": '"', "\u201D": '"' };

/** One character as search compares it: lower case, accents dropped, curly quotes straightened. */
function foldChar(ch: string): string {
  return (QUOTES[ch] ?? ch).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Text as search compares it: "Founders’ Day" → "founders' day". */
export function fold(text: string): string {
  let out = "";
  for (const ch of text) out += foldChar(ch);
  return out;
}

/**
 * Folded text, with where each folded character came from in the original, so
 * a match can be drawn on the words as they were written.
 */
function foldMapped(text: string) {
  let folded = "";
  const from: number[] = [];
  const to: number[] = [];
  let i = 0;
  for (const ch of text) {
    const f = foldChar(ch);
    // A lone accent folds to nothing: it belongs to the letter before it.
    if (f.length === 0 && to.length > 0) to[to.length - 1] = i + ch.length;
    for (let k = 0; k < f.length; k++) {
      from.push(i);
      to.push(i + ch.length);
    }
    folded += f;
    i += ch.length;
  }
  return { folded, from, to };
}

/** The words of a search: split on spaces and commas, folded, each once. */
export function searchWords(q: string): string[] {
  return [...new Set(fold(q).split(/[\s,]+/).filter(Boolean))];
}

// ── Matching ───────────────────────────────────────────────

/** Everything a file can be found by, folded once. The line breaks stop a word matching across two of them. */
export function haystack(file: Pick<FoundFile, "name" | "jobTitle" | "clientName">): string {
  return [file.name, file.jobTitle, file.clientName].map(fold).join("\n");
}

// Folding every file on every key press would be wasted work; the list itself doesn't change while you type.
const hays = new WeakMap<object, string>();
function hayOf(file: FoundFile): string {
  let hay = hays.get(file);
  if (hay === undefined) {
    hay = haystack(file);
    hays.set(file, hay);
  }
  return hay;
}

/** Every word must appear in the file's name, its job or its client (any of them, ignoring case). */
export function matchesWords(file: FoundFile, words: string[]): boolean {
  if (words.length === 0) return true;
  const hay = hayOf(file);
  return words.every((w) => hay.includes(w));
}

/** The files that pass every filter, in the order they came. */
export function filterFiles(files: FoundFile[], filters: FileFilters): FoundFile[] {
  const words = searchWords(filters.q);
  return files.filter(
    (f) =>
      (!filters.kind || f.kind === filters.kind) &&
      (!filters.finalOnly || f.isFinal) &&
      (!filters.clientId || f.clientId === filters.clientId) &&
      matchesWords(f, words),
  );
}

/** Newest first; files added at the same moment read A to Z. */
export function newestFirst(a: Pick<FoundFile, "at" | "name">, b: Pick<FoundFile, "at" | "name">): number {
  return b.at - a.at || a.name.localeCompare(b.name, "en");
}

export type Piece = { text: string; match: boolean };

/** Text cut into the parts that match a search word and the parts that don't, for underlining the matches. */
export function splitByMatches(text: string, words: string[]): Piece[] {
  if (words.length === 0 || !text) return text ? [{ text, match: false }] : [];
  const { folded, from, to } = foldMapped(text);
  const ranges: [number, number][] = [];
  for (const word of words) {
    for (let at = folded.indexOf(word); at !== -1; at = folded.indexOf(word, at + word.length)) {
      ranges.push([from[at], to[at + word.length - 1]]);
    }
  }
  if (ranges.length === 0) return [{ text, match: false }];

  // Overlapping or touching matches ("launch" and "aunch v") read as one.
  ranges.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged.at(-1);
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }

  const pieces: Piece[] = [];
  let i = 0;
  for (const [start, end] of merged) {
    if (start > i) pieces.push({ text: text.slice(i, start), match: false });
    pieces.push({ text: text.slice(start, end), match: true });
    i = end;
  }
  if (i < text.length) pieces.push({ text: text.slice(i), match: false });
  return pieces;
}

// ── The address: /files?q=launch&kind=video&final=1&client=client-apex ──

type Params = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * What the address asks for. A kind is kept only if it is one on offer (one
 * that has files); the client id is checked against the database by the page.
 */
export function readFilters(params: Params, kindsOnOffer: readonly FileKind[]): FileFilters {
  const kind = first(params.kind);
  const client = first(params.client)?.trim();
  return {
    q: first(params.q) ?? "",
    kind: kindsOnOffer.find((k) => k === kind) ?? null,
    finalOnly: first(params.final) === "1",
    clientId: client || null,
  };
}

/** The search part of the address for these filters: "?q=launch&final=1", or "" for none. */
export function filtersToSearch(filters: FileFilters): string {
  const params = new URLSearchParams();
  const q = filters.q.trim().replace(/\s+/g, " ");
  if (q) params.set("q", q);
  if (filters.kind) params.set("kind", filters.kind);
  if (filters.finalOnly) params.set("final", "1");
  if (filters.clientId) params.set("client", filters.clientId);
  const search = params.toString();
  return search ? `?${search}` : "";
}

export function sameFilters(a: FileFilters, b: FileFilters): boolean {
  return filtersToSearch(a) === filtersToSearch(b);
}

export function isFiltering(filters: FileFilters): boolean {
  return searchWords(filters.q).length > 0 || !!filters.kind || filters.finalOnly || !!filters.clientId;
}

// ── Words on the page ──────────────────────────────────────

/** Only the kinds that have files get a filter, in the usual order. */
export function kindsOnOffer(files: Pick<FoundFile, "kind">[]): FileKind[] {
  const present = new Set(files.map((f) => f.kind));
  return FILE_KINDS.filter((k) => present.has(k));
}

/** The title's white tag: "68 files · 15 Final". */
export function tagWords(total: number, finals: number): string {
  return total === 0 ? "No files yet" : `${plural(total, "file")} · ${finals} Final`;
}

/** Beside the filters: how the list is ordered, or how many a search found. */
export function countWords(found: number, filtering: boolean): string {
  return filtering ? `${found} found` : "Latest first";
}

/** "15 Dec" in the agency's day; a file from another year says which: "15 Dec 2025". */
export function fileDay(at: Date, today: Date): string {
  const day = agencyDateOf(at);
  const words = formatDayMonth(day);
  return day.getUTCFullYear() === today.getUTCFullYear() ? words : `${words} ${day.getUTCFullYear()}`;
}

/** How many more rows "Show N more" will add. */
export function moreToShow(found: number, showing: number): number {
  return Math.max(0, Math.min(PAGE_SIZE, found - showing));
}
