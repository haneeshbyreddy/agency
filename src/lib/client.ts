// The rules behind a client's own page (/clients/[id]): the order of its jobs,
// what each row says, the sentence under its name, which job a payment is
// most likely for, and what someone may type for the client's details.
// Nothing here touches the database, so it is tested on its own. The page's
// loader, which reads the database, is src/app/(app)/clients/[id]/load.ts.

import { agencyDateOf, daysBetween, dueWords, formatDayMonth, formatDeadline, plural } from "./dates";
import { daysWithClient, revisionRound } from "./derive";
import { CLIENT_MAX, tidy, type Parsed } from "./jobFields";
import { formatRupees } from "./money";
import { STAGE_LABEL, type Stage } from "./stages";

type Event = { to: Stage; at: Date };

/** What the page knows about one of the client's jobs before it is put into words. */
export type JobFacts = {
  id: string;
  title: string;
  stage: Stage;
  parkedAt: Date | null;
  deadline: Date | null;
  /** Its stage moves, in any order. */
  events: Event[];
};

/**
 * Where a job sits in the table. Moving (Brief or Making) first, because
 * that's the work; then with the client, then parked, then done.
 */
export type JobGroup = "moving" | "waiting" | "parked" | "done";
const GROUP_RANK: Record<JobGroup, number> = { moving: 0, waiting: 1, parked: 2, done: 3 };

export function groupOf(job: Pick<JobFacts, "stage" | "parkedAt">): JobGroup {
  if (job.parkedAt) return "parked";
  if (job.stage === "done") return "done";
  if (job.stage === "with_client") return "waiting";
  return "moving";
}

/** When it last entered a stage, or null. */
export function lastInto(stage: Stage, events: Event[]): Date | null {
  let last: Date | null = null;
  for (const e of events) if (e.to === stage && (!last || e.at > last)) last = e.at;
  return last;
}

/**
 * Moving jobs by soonest deadline (no deadline last), then jobs with the
 * client (longest wait first), then parked (parked longest first, as on
 * Home), then done (newest first). Ties go by name.
 */
export function sortJobs<T extends JobFacts>(jobs: T[]): T[] {
  const time = (d: Date | null, missing: number) => d?.getTime() ?? missing;
  const key = (j: T): number => {
    switch (groupOf(j)) {
      case "moving":
        return time(j.deadline, Infinity);
      case "waiting":
        return time(lastInto("with_client", j.events), Infinity);
      case "parked":
        return time(j.parkedAt, Infinity);
      case "done":
        return -time(lastInto("done", j.events), -Infinity);
    }
  };
  return [...jobs].sort(
    (a, b) => GROUP_RANK[groupOf(a)] - GROUP_RANK[groupOf(b)] || key(a) - key(b) || a.title.localeCompare(b.title),
  );
}

/** "12 Nov", or "12 Nov 2025" when it isn't this year. */
export function shortDate(date: Date, today: Date): string {
  const day = formatDayMonth(date);
  return date.getUTCFullYear() === today.getUTCFullYear() ? day : `${day} ${date.getUTCFullYear()}`;
}

/**
 * The quiet words beside a job's stage pill: how long it has been with the
 * client and which round ("3 days · round 2"), the day it was done, or the day
 * it was parked and the stage it waits in. Nothing for work in progress.
 */
export function stageNote(job: JobFacts, today: Date): string | null {
  switch (groupOf(job)) {
    case "waiting": {
      const days = daysWithClient(job.events, today);
      return `${days === 0 ? "sent today" : plural(days, "day")} · round ${revisionRound(job.events)}`;
    }
    case "done": {
      const doneAt = lastInto("done", job.events);
      return doneAt ? shortDate(agencyDateOf(doneAt), today) : null;
    }
    case "parked":
      return `${shortDate(agencyDateOf(job.parkedAt!), today)} · in ${STAGE_LABEL[job.stage]}`;
    case "moving":
      return null;
  }
}

/**
 * The Deadline column. A date for work still to do ("Tue 22", "9 Jan",
 * "Today", "Was due Wed 16"); quiet words when the deadline no longer matters.
 */
export function deadlineCell(job: JobFacts, today: Date): { text: string; soft: boolean } {
  const group = groupOf(job);
  if (group === "done") return { text: "Done", soft: true };
  if (group === "parked") return { text: "On hold", soft: true };
  if (!job.deadline) return { text: "None yet", soft: true };
  const days = daysBetween(today, job.deadline);
  if (days === 0) return { text: "Today", soft: false };
  if (days < 0) return { text: capitalise(dueWords(job.deadline, today)), soft: false };
  return { text: formatDeadline(job.deadline, today), soft: false };
}

/** A done job from an earlier year: folded away under the table, unless it still owes money (the owner's view only). */
export function isEarlierYear(job: JobFacts, today: Date): boolean {
  if (groupOf(job) !== "done") return false;
  const doneAt = lastInto("done", job.events);
  return !!doneAt && agencyDateOf(doneAt).getUTCFullYear() < today.getUTCFullYear();
}

export type JobCounts = { moving: number; doneThisYear: number; parked: number; total: number };

/** Moving counts everything not done and not parked, with the client included (as on Home). */
export function countJobs(jobs: JobFacts[], today: Date): JobCounts {
  const counts: JobCounts = { moving: 0, doneThisYear: 0, parked: 0, total: jobs.length };
  for (const job of jobs) {
    const group = groupOf(job);
    if (group === "moving" || group === "waiting") counts.moving += 1;
    else if (group === "parked") counts.parked += 1;
    else if (!isEarlierYear(job, today)) counts.doneThisYear += 1;
  }
  return counts;
}

/** Beside the "Jobs" title: "2 moving · 2 done this year · 1 parked". */
export function jobsMeta({ moving, doneThisYear, parked, total }: JobCounts): string {
  if (total === 0) return "";
  const parts = [moving > 0 ? `${moving} moving` : "Nothing moving"];
  if (doneThisYear > 0) parts.push(`${doneThisYear} done this year`);
  if (parked > 0) parts.push(`${parked} parked`);
  return parts.join(" · ");
}

/**
 * The one sentence under the client's name: what they are, who to talk to,
 * and what's on. "Jewellery shop · talk to Venkatesh, owner. 2 jobs moving."
 */
export function titleSentence({ kind, contact, counts }: { kind: string; contact: string; counts: JobCounts }): string {
  const who = [kind, contact && `talk to ${contact}`].filter(Boolean).join(" · ");
  const first = who ? `${capitalise(who)}.` : "Nobody to talk to written down yet.";
  const on =
    counts.moving > 0
      ? `${plural(counts.moving, "job")} moving.`
      : counts.total > 0
        ? "Nothing moving right now."
        : "No jobs yet.";
  return `${first} ${on}`;
}

/** "Client since 2018". */
export const sinceTag = (since: Date) => `Client since ${since.getUTCFullYear()}`;

/** "28 files across 4 jobs". */
export function filesCount(files: number, jobs: number): string {
  if (files === 0) return "Nothing here yet";
  return jobs === 1 ? `${plural(files, "file")} on one job` : `${plural(files, "file")} across ${plural(jobs, "job")}`;
}

// ── Money (owner only: the loader calls these only for the owner) ──────────

/** One job's money, already worked out by the rules in derive.ts. */
export type JobMoneyLine = {
  id: string;
  title: string;
  balance: number;
  overdue: boolean;
  /** When it was last marked Done; for the oldest overdue first. */
  doneAt: Date | null;
  parked: boolean;
};

/** The balance card's note: what is overdue, and on which job. Null when nothing is. */
export function overdueSummary(jobs: JobMoneyLine[]): { amount: number; on: string } | null {
  const overdue = jobs.filter((j) => j.overdue && !j.parked && j.balance > 0);
  if (overdue.length === 0) return null;
  const amount = overdue.reduce((sum, j) => sum + j.balance, 0);
  return { amount, on: overdue.length === 1 ? overdue[0].title : plural(overdue.length, "job") };
}

export type PaymentChoice = { id: string; label: string; owing: boolean; balance: number };

/**
 * Which job a payment is for, in the order it is most likely: overdue
 * balances first (the oldest first, so it is the one preselected), then
 * every other job still owing, then the ones paid in full. `jobs` comes in
 * table order, which breaks ties.
 */
export function paymentChoices(jobs: JobMoneyLine[]): PaymentChoice[] {
  const rank = (j: JobMoneyLine) => (j.balance <= 0 ? 2 : j.overdue ? 0 : 1);
  return jobs
    .map((job, order) => ({ job, order }))
    .sort((a, b) => {
      const r = rank(a.job) - rank(b.job);
      if (r !== 0) return r;
      if (rank(a.job) === 0) return (a.job.doneAt?.getTime() ?? 0) - (b.job.doneAt?.getTime() ?? 0) || a.order - b.order;
      return a.order - b.order;
    })
    .map(({ job }) => ({
      id: job.id,
      owing: job.balance > 0,
      balance: Math.max(0, job.balance),
      label:
        job.balance > 0
          ? `${job.title} · ${formatRupees(job.balance)} ${job.overdue ? "overdue" : "due"}`
          : `${job.title} · paid in full`,
    }));
}

// ── The client's details, edited in place ────────────────────────────────

export const KIND_MAX = 60;
export const CONTACT_MAX = 100;

export type ClientDetails = { name: string; kind: string; contact: string };

/** What someone may type for a client: a name (unique, checked by the server), what they are, and who to talk to. */
export function parseClientDetails(raw: ClientDetails): Parsed<ClientDetails> {
  const name = tidy(raw.name);
  const kind = tidy(raw.kind);
  const contact = tidy(raw.contact);
  if (!name) return { ok: false, reason: "Give them a name." };
  if (name.length > CLIENT_MAX) return { ok: false, reason: `Keep the name under ${CLIENT_MAX} characters.` };
  if (kind.length > KIND_MAX) return { ok: false, reason: `Keep what they are short, under ${KIND_MAX} characters.` };
  if (contact.length > CONTACT_MAX) return { ok: false, reason: `Keep who to talk to under ${CONTACT_MAX} characters.` };
  return { ok: true, value: { name, kind, contact } };
}

/** Saving the same details again writes nothing. Spacing doesn't count as a change; case does (it is how the name is shown). */
export const sameDetails = (a: ClientDetails, b: ClientDetails) =>
  tidy(a.name) === tidy(b.name) && tidy(a.kind) === tidy(b.kind) && tidy(a.contact) === tidy(b.contact);

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
