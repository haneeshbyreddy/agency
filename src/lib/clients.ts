// The Clients list: one card per client, three ways to sort them, and the
// words at the top of the page. Nothing here touches the database: the page
// reads the rows (and, for the owner only, the money) and hands them here, so
// the tests can check every rule.

import type { Stage } from "@/generated/prisma/enums";
import { agencyDateOf, daysBetween, dueWords, formatDayMonth } from "./dates";
import type { ClientMoney } from "./derive";
import { tidy } from "./jobFields";
import { formatRupees } from "./money";
import { STAGE_ORDER } from "./stages";

/** What New client takes besides the name. Short: they share one line on the card. */
export const KIND_MAX = 60;
export const CONTACT_MAX = 80;

/** One client as the page reads it. Stage events are only the moves into Done. */
export type ClientRow = {
  id: string;
  name: string;
  kind: string;
  contact: string;
  since: Date;
  jobs: ClientJobRow[];
};

export type ClientJobRow = {
  id: string;
  title: string;
  stage: Stage;
  deadline: Date | null;
  parkedAt: Date | null;
  leadId: string;
  lead: { name: string; initials: string };
  helpers: { personId: string }[];
  stageEvents: { at: Date }[];
};

export type SortMode = "needs" | "az" | "most";
export const SORT_MODES: { mode: SortMode; label: string }[] = [
  { mode: "needs", label: "Needs you first" },
  { mode: "az", label: "A to Z" },
  { mode: "most", label: "Most work on" },
];

export type ClientCardData = {
  id: string;
  name: string;
  /** "Jewellery shop · Venkatesh, owner" */
  about: string;
  /** Who leads its jobs that are on, soonest deadline first. The viewer reads as "you". */
  leads: { id: string; initials: string; name: string; isYou: boolean }[];
  /** "Led by you and Karthik", for screen readers and the tooltip. */
  ledBy: string | null;
  /** One pill per stage with jobs on, in stage order: Making · 2. */
  stages: { stage: Stage; count: number }[];
  /** Owner only. Staff get null: no figure is ever sent to them. */
  money: { balance: string; overdue: string | null; paid: string } | null;
  /** Staff only: the line that helps them instead of money. */
  note: CardNote | null;
};

/** "Next for you · Admissions brochure · due Sat 19". `late`: theirs, due today or past, and not with the client. */
export type CardNote = { label: string; job: string | null; when: string | null; late: boolean };

export type Viewer = { id: string; role: "owner" | "staff" };

/** The sentence under "Clients.": what's due for the owner, what's yours for staff. */
export type ClientsSentence =
  | { kind: "money"; due: string; overdue: string | null }
  | { kind: "nothing-due" }
  | { kind: "yours"; text: string };

export type ClientsPage = {
  tag: string;
  sentence: ClientsSentence;
  /** In the default order (Needs you first). */
  cards: ClientCardData[];
  orders: Record<SortMode, string[]>;
};

/** A job is "on" until it is Done or parked. */
export const isOn = (job: Pick<ClientJobRow, "stage" | "parkedAt">) => job.stage !== "done" && !job.parkedAt;

const byName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });
const deadlineMs = (job: Pick<ClientJobRow, "deadline">) => job.deadline?.getTime() ?? Infinity;
const soonestFirst = (a: ClientJobRow, b: ClientJobRow) => deadlineMs(a) - deadlineMs(b) || byName(a.title, b.title);
const isMine = (job: ClientJobRow, viewerId: string) =>
  job.leadId === viewerId || job.helpers.some((h) => h.personId === viewerId);

const andList = new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" });

/** "8 clients · 6 with work on" */
export function clientsTag(total: number, withWork: number): string {
  if (total === 0) return "No clients yet";
  return `${total} ${total === 1 ? "client" : "clients"} · ${withWork} with work on`;
}

/** Jobs on, counted by stage, in the order a job moves. */
export function stageCounts(jobs: ClientJobRow[]): { stage: Stage; count: number }[] {
  const on = jobs.filter(isOn);
  return STAGE_ORDER.map((stage) => ({ stage, count: on.filter((j) => j.stage === stage).length })).filter((s) => s.count > 0);
}

/** Everyone who leads a job that's on, once each, in the order of their soonest deadline. */
export function leadsOf(jobs: ClientJobRow[], viewerId: string): ClientCardData["leads"] {
  const seen = new Map<string, ClientCardData["leads"][number]>();
  for (const j of jobs.filter(isOn).sort(soonestFirst)) {
    if (!seen.has(j.leadId)) seen.set(j.leadId, { id: j.leadId, initials: j.lead.initials, name: j.lead.name, isYou: j.leadId === viewerId });
  }
  return [...seen.values()];
}

function ledByWords(leads: ClientCardData["leads"]): string | null {
  if (!leads.length) return null;
  // "you" first, the way the rest of the app writes a team.
  const names = [...leads].sort((a, b) => Number(b.isYou) - Number(a.isYou)).map((l) => (l.isYou ? "you" : l.name));
  return `Led by ${andList.format(names)}`;
}

function lastDone(jobs: ClientJobRow[]): { job: ClientJobRow; at: Date } | null {
  let last: { job: ClientJobRow; at: Date } | null = null;
  for (const job of jobs) {
    if (job.stage !== "done") continue;
    for (const e of job.stageEvents) if (!last || e.at > last.at) last = { job, at: e.at };
  }
  return last;
}

/**
 * The card's bottom line for staff, who never see money. In order: their own
 * next job for this client, else the next job anyone has on, else the last
 * one done, else what's parked.
 */
export function staffNote(jobs: ClientJobRow[], viewerId: string, today: Date): CardNote {
  const on = jobs.filter(isOn).sort(soonestFirst);
  const when = (j: ClientJobRow) => (j.deadline ? dueWords(j.deadline, today) : "no deadline");
  const mine = on.find((j) => isMine(j, viewerId));
  if (mine) {
    const late = !!mine.deadline && daysBetween(today, mine.deadline) <= 0 && mine.stage !== "with_client";
    return { label: "Next for you", job: mine.title, when: when(mine), late };
  }
  if (on[0]) return { label: "Next up", job: on[0].title, when: when(on[0]), late: false };
  const done = lastDone(jobs);
  if (done) return { label: "Last done", job: done.job.title, when: formatDayMonth(agencyDateOf(done.at)), late: false };
  const parked = jobs.filter((j) => j.parkedAt).sort((a, b) => b.parkedAt!.getTime() - a.parkedAt!.getTime())[0];
  if (parked) return { label: "Parked", job: parked.title, when: `since ${formatDayMonth(agencyDateOf(parked.parkedAt!))}`, late: false };
  return { label: "No jobs yet", job: null, when: null, late: false };
}

const NO_MONEY: ClientMoney = { billed: 0, received: 0, due: 0, overdue: 0, oldestOverdueDays: null, jobs: 0, lastPaid: null };

function moneyLine(money: ClientMoney): NonNullable<ClientCardData["money"]> {
  return {
    balance: formatRupees(money.due),
    overdue: money.overdue > 0 ? `${formatRupees(money.overdue)} overdue` : null,
    paid: money.lastPaid ? `Paid ${formatDayMonth(money.lastPaid)}` : "No payments yet",
  };
}

/** What the sort needs to know about one client. Money is there only for the owner. */
export type SortFacts = {
  id: string;
  name: string;
  on: number;
  /** Soonest deadline (ms) among the viewer's own jobs that are on; null if they have none here. */
  mine: number | null;
  money: { due: number; overdue: number } | null;
};

/**
 * Needs you first.
 * Owner: overdue money (most first), then any balance due (most first), then
 * work on, then the quiet ones.
 * Staff: clients with a job you lead or help on (your soonest deadline
 * first), then others with work on, then the quiet ones.
 * A to Z breaks every tie.
 */
export function orderClients(facts: SortFacts[], mode: SortMode): string[] {
  const az = (a: SortFacts, b: SortFacts) => byName(a.name, b.name);
  const sorted = [...facts];
  if (mode === "az") sorted.sort(az);
  if (mode === "most") sorted.sort((a, b) => b.on - a.on || az(a, b));
  if (mode === "needs") {
    const tier = (f: SortFacts) => {
      if (f.money) return f.money.overdue > 0 ? 0 : f.money.due > 0 ? 1 : f.on > 0 ? 2 : 3;
      return f.mine !== null ? 0 : f.on > 0 ? 2 : 3;
    };
    sorted.sort((a, b) => {
      const t = tier(a) - tier(b);
      if (t) return t;
      if (tier(a) === 0 && a.money && b.money) return b.money.overdue - a.money.overdue || az(a, b);
      if (tier(a) === 0) return (a.mine ?? Infinity) - (b.mine ?? Infinity) || az(a, b);
      if (tier(a) === 1 && a.money && b.money) return b.money.due - a.money.due || az(a, b);
      return az(a, b);
    });
  }
  return sorted.map((f) => f.id);
}

/** For staff: which clients have work on with them, said in one sentence. */
export function yoursSentence(names: string[]): string {
  if (names.length === 0) return "None of them has work on with you right now.";
  if (names.length <= 2) return `You have work on with ${andList.format(names)}.`;
  return `You have work on with ${names.length} of them.`;
}

/**
 * Everything the Clients page shows, from what it read. `money` is null for
 * staff (loadClientMoney reads nothing for them), and then no card carries a
 * figure: staff get a note instead.
 */
export function buildClientsPage(rows: ClientRow[], money: Map<string, ClientMoney> | null, viewer: Viewer, today: Date): ClientsPage {
  const owner = viewer.role === "owner" && money !== null;

  const facts: SortFacts[] = [];
  const cards = new Map<string, ClientCardData>();
  const yours: string[] = [];
  let due = 0;
  let overdue = 0;

  for (const row of [...rows].sort((a, b) => byName(a.name, b.name))) {
    const leads = leadsOf(row.jobs, viewer.id);
    const on = row.jobs.filter(isOn);
    const mineOn = on.filter((j) => isMine(j, viewer.id)).sort(soonestFirst);
    const m = owner ? (money.get(row.id) ?? NO_MONEY) : null;
    if (m) {
      due += m.due;
      overdue += m.overdue;
    }
    if (mineOn.length) yours.push(row.name);

    cards.set(row.id, {
      id: row.id,
      name: row.name,
      about: [tidy(row.kind), tidy(row.contact)].filter(Boolean).join(" · ") || `Added ${formatDayMonth(row.since)}`,
      leads,
      ledBy: ledByWords(leads),
      stages: stageCounts(row.jobs),
      money: m ? moneyLine(m) : null,
      note: owner ? null : staffNote(row.jobs, viewer.id, today),
    });
    facts.push({
      id: row.id,
      name: row.name,
      on: on.length,
      mine: mineOn.length ? deadlineMs(mineOn[0]) : null,
      money: m ? { due: m.due, overdue: m.overdue } : null,
    });
  }

  const orders: Record<SortMode, string[]> = {
    needs: orderClients(facts, "needs"),
    az: orderClients(facts, "az"),
    most: orderClients(facts, "most"),
  };

  const sentence: ClientsSentence = owner
    ? due > 0
      ? { kind: "money", due: formatRupees(due), overdue: overdue > 0 ? formatRupees(overdue) : null }
      : { kind: "nothing-due" }
    : { kind: "yours", text: yoursSentence(yours) };

  return {
    tag: clientsTag(rows.length, facts.filter((f) => f.on > 0).length),
    sentence,
    cards: orders.needs.map((id) => cards.get(id)!),
    orders,
  };
}
