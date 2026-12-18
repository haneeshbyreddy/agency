import "server-only";
import type { AvatarMode, PersonStatus, Role } from "@/generated/prisma/enums";
import { agencyDateOf, daysBetween, formatDayMonth, parseIsoDay, plural } from "./dates";
import { normalizeEmail } from "./email";
import { monthOf, salaryFor, type SalaryEntry } from "./history";
import { parseRupees, tidy } from "./jobFields";
import type { LeaveYear } from "./leaveBalance";
import { formatRupees } from "./money";
import type { Viewer } from "./viewer";

// People, the owner's list of everyone (/settings/people), and Invite
// (/settings/people/new). loadPeoplePage reads the whole page in a fixed
// number of queries, whatever the size of the team; everything else here is
// pure, so the tests check the words and the order without a database.
//
// Owner only: salaries are read here, so only owner pages call the loader
// (the area's layout calls requireOwner(), and so does the page).

// ── What the database hands over ──────────────────────────

export type PersonFacts = {
  id: string;
  /** The short name on chips: "Neha". */
  name: string;
  fullName: string;
  initials: string;
  title: string;
  email: string | null;
  role: Role;
  status: PersonStatus;
  joinedOn: Date;
  /** Home's order: the order they were added to the list. */
  createdAt: Date;
  invitedAt: Date | null;
  avatarMode: AvatarMode;
  googleImage: string | null;
  closedAt: Date | null;
};

// ── What the page shows ───────────────────────────────────

export type PeopleRow = {
  id: string;
  href: string;
  /** "Ravi Varma (you)" */
  name: string;
  you: boolean;
  initials: string;
  image: string | null;
  /** "Designer · anjali.rao@gmail.com" */
  under: string;
  role: Role;
  /** "Mar 2024", or "starts 2 Jan" */
  joined: string;
  /** "₹32,000", or null: not on the pay run. */
  salary: string | null;
  /** "7 of 12", or null: not on the pay run (shown as a dash). */
  leave: string | null;
  /** Added to the list, hasn't signed in yet: a DueDot. */
  invited: boolean;
  /** "Active", or "Invited 16 Dec · not signed in" */
  status: string;
};

export type ClosedLine = {
  id: string;
  name: string;
  initials: string;
  /** "Designer · closed 30 Nov 2026 · led 14 jobs" */
  detail: string;
};

/**
 * The headline. "11 people. Neha hasn't signed in yet.": the part after the
 * count is the one that needs the owner (Highlight), and only when someone
 * invited hasn't come in yet. With nobody else on the list: "Just you so far."
 */
export type PeopleSentence =
  | { kind: "just-you" }
  | { kind: "list"; count: string; waiting: { who: string; verb: "hasn't" | "haven't" } | null };

export type PeoplePage = {
  sentence: PeopleSentence;
  rows: PeopleRow[];
  closed: ClosedLine[];
};

// ── The words ─────────────────────────────────────────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mar 2024" */
export const monthYear = (date: Date) => `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;

/** "30 Nov 2026" */
export const dayMonthYear = (date: Date) => `${formatDayMonth(date)} ${date.getUTCFullYear()}`;

/**
 * When they joined: "Mar 2024". Someone who hasn't started yet: "starts 2 Jan",
 * with the year when it is half a year or more away ("starts 2 Jan 2028").
 */
export function joinedWords(joinedOn: Date, today: Date): string {
  const ahead = daysBetween(today, joinedOn);
  if (ahead <= 0) return monthYear(joinedOn);
  return `starts ${ahead < 183 ? formatDayMonth(joinedOn) : dayMonthYear(joinedOn)}`;
}

/** Half days are written as halves: "6.5". */
const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** "7 of 12": what's left of the year's paid leave. */
export const leaveWords = (balance: Pick<LeaveYear, "left" | "total">) => `${days(balance.left)} of ${days(balance.total)}`;

/** "Active", or "Invited 16 Dec · not signed in". */
export function statusWords(p: Pick<PersonFacts, "status" | "invitedAt">): string {
  if (p.status !== "invited") return "Active";
  return p.invitedAt ? `Invited ${formatDayMonth(agencyDateOf(p.invitedAt))} · not signed in` : "Invited · not signed in";
}

/** "Designer · closed 30 Nov 2026 · led 14 jobs". A count of none says nothing. */
export function closedDetail(p: Pick<PersonFacts, "title" | "closedAt">, led: number): string {
  return [p.title, p.closedAt && `closed ${dayMonthYear(agencyDateOf(p.closedAt))}`, led > 0 && `led ${plural(led, "job")}`].filter(Boolean).join(" · ");
}

/** "Neha", "Neha and Arun", "3 people". */
function waitingWho(names: string[]): string {
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return plural(names.length, "person", "people");
}

/** The headline, from everyone on the list (not closed), in the list's order. */
export function peopleSentence(onList: Pick<PersonFacts, "id" | "name" | "status">[], viewerId: string): PeopleSentence {
  if (onList.every((p) => p.id === viewerId)) return { kind: "just-you" };
  const waiting = onList.filter((p) => p.status === "invited").map((p) => p.name);
  return {
    kind: "list",
    count: `${plural(onList.length, "person", "people")}.`,
    waiting: waiting.length ? { who: waitingWho(waiting), verb: waiting.length === 1 ? "hasn't" : "haven't" } : null,
  };
}

// ── The order ─────────────────────────────────────────────

/**
 * You first, then the other owners, then staff; each in the order they were
 * added to the list (Home's order), so someone just invited is last.
 */
export function orderPeople<P extends Pick<PersonFacts, "id" | "role" | "createdAt">>(people: P[], viewerId: string): P[] {
  const rank = (p: P) => (p.id === viewerId ? 0 : p.role === "owner" ? 1 : 2);
  return [...people].sort((a, b) => rank(a) - rank(b) || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
}

/** Closed logins, the most recently closed first. */
export function orderClosed<P extends Pick<PersonFacts, "id" | "closedAt">>(people: P[]): P[] {
  const at = (p: P) => p.closedAt?.getTime() ?? 0;
  return [...people].sort((a, b) => at(b) - at(a) || a.id.localeCompare(b.id));
}

// ── The page ──────────────────────────────────────────────

export type PeopleFacts = {
  people: PersonFacts[];
  /** Every salary change of the people on the list. */
  salaries: (SalaryEntry & { personId: string })[];
  /** This year's paid leave, by person. */
  leave: Map<string, LeaveYear>;
  /** Jobs each closed login ever led, by person. */
  led: Map<string, number>;
};

/**
 * Shapes the facts into the page. A salary is this month's; someone who
 * hasn't started yet shows the one they start on. Paid leave shows only for
 * people on this month's pay run: a dash for anyone else (owners, usually,
 * and anyone who starts later).
 */
export function buildPeoplePage(facts: PeopleFacts, viewerId: string, today: Date): PeoplePage {
  const thisMonth = monthOf(today);
  const onList = orderPeople(
    facts.people.filter((p) => p.status !== "closed"),
    viewerId,
  );
  const historyOf = new Map<string, SalaryEntry[]>();
  for (const s of facts.salaries) historyOf.set(s.personId, [...(historyOf.get(s.personId) ?? []), s]);

  const rows = onList.map((p): PeopleRow => {
    const history = historyOf.get(p.id) ?? [];
    const startMonth = monthOf(p.joinedOn) > thisMonth ? monthOf(p.joinedOn) : thisMonth;
    const salary = salaryFor(history, startMonth);
    const onPayRun = salaryFor(history, thisMonth) !== null && p.joinedOn <= today;
    const balance = facts.leave.get(p.id);
    const you = p.id === viewerId;
    return {
      id: p.id,
      href: `/settings/people/${p.id}`,
      name: `${p.fullName || p.name}${you ? " (you)" : ""}`,
      you,
      initials: p.initials,
      image: p.avatarMode === "google" ? p.googleImage : null,
      under: [p.title, p.email].filter(Boolean).join(" · "),
      role: p.role,
      joined: joinedWords(p.joinedOn, today),
      salary: salary === null ? null : formatRupees(salary),
      leave: onPayRun && balance ? leaveWords(balance) : null,
      invited: p.status === "invited",
      status: statusWords(p),
    };
  });

  const closed = orderClosed(facts.people.filter((p) => p.status === "closed")).map(
    (p): ClosedLine => ({ id: p.id, name: p.fullName || p.name, initials: p.initials, detail: closedDetail(p, facts.led.get(p.id) ?? 0) }),
  );

  return { sentence: peopleSentence(onList, viewerId), rows, closed };
}

/**
 * The whole People page, in a fixed number of queries: everyone, their
 * salary history, this year's paid leave (rules.ts reads it for everyone at
 * once), and the jobs each closed login ever led. Owner only.
 */
export async function loadPeoplePage(viewer: Viewer, today: Date): Promise<PeoplePage> {
  // Read here, not at the top: the tests check the rules above without a database.
  const [{ db }, { loadLeaveBalances, loadSalaryHistory }] = await Promise.all([import("./db"), import("./rules")]);

  const people = await db.person.findMany({
    select: {
      id: true,
      name: true,
      fullName: true,
      initials: true,
      title: true,
      email: true,
      role: true,
      status: true,
      joinedOn: true,
      createdAt: true,
      invitedAt: true,
      avatarMode: true,
      googleImage: true,
      closedAt: true,
    },
  });
  const listIds = people.filter((p) => p.status !== "closed").map((p) => p.id);
  const closedIds = people.filter((p) => p.status === "closed").map((p) => p.id);

  const [salaries, leave, leading, handedOn] = await Promise.all([
    loadSalaryHistory(listIds),
    loadLeaveBalances(listIds, today.getUTCFullYear(), today),
    // Jobs ever led: the ones they lead now, and the ones handed from them to someone else.
    closedIds.length ? db.job.findMany({ where: { leadId: { in: closedIds } }, select: { id: true, leadId: true } }) : [],
    closedIds.length ? db.jobChange.findMany({ where: { field: "lead", from: { in: closedIds } }, select: { jobId: true, from: true } }) : [],
  ]);

  const ledJobs = new Map<string, Set<string>>();
  const note = (personId: string | null, jobId: string) => {
    if (!personId) return;
    ledJobs.set(personId, (ledJobs.get(personId) ?? new Set()).add(jobId));
  };
  for (const j of leading) note(j.leadId, j.id);
  for (const c of handedOn) note(c.from, c.jobId);
  const led = new Map([...ledJobs].map(([id, jobs]) => [id, jobs.size]));

  return buildPeoplePage({ people, salaries, leave, led }, viewer.id, today);
}

// ── Invite ────────────────────────────────────────────────

export const FULL_NAME_MAX = 80;
export const TITLE_MAX = 60;

/** What the Invite form sends, as typed. */
export type InviteFields = { fullName: string; title: string; email: string; joinedOn: string; salary: string; role: string };

export type InviteValue = { fullName: string; title: string; email: string; joinedOn: Date; salary: number | null; role: Role };

export type ParsedInvite = { ok: true; value: InviteValue } | { ok: false; problem: string; field: keyof InviteFields };

/**
 * What someone may type on Invite, checked on the server before anything is
 * written. Each refusal names its field, so it shows under that field. A
 * salary is whole rupees, written any way people write them; empty (or 0)
 * means not on the pay run.
 */
export function parseInvite(f: InviteFields): ParsedInvite {
  const no = (problem: string, field: keyof InviteFields): ParsedInvite => ({ ok: false, problem, field });

  const fullName = tidy(f.fullName);
  if (!fullName) return no("Write their full name.", "fullName");
  if (fullName.length > FULL_NAME_MAX) return no(`Keep the name under ${FULL_NAME_MAX} letters.`, "fullName");

  const title = tidy(f.title);
  if (title.length > TITLE_MAX) return no(`Keep the title under ${TITLE_MAX} letters.`, "title");

  if (!f.email.trim()) return no("Write the Google address they'll sign in with.", "email");
  const email = normalizeEmail(f.email);
  if (!email) return no("That doesn't look like an email address. Check it for a typo.", "email");

  const joinedOn = parseIsoDay(f.joinedOn.trim());
  if (!joinedOn) return no("Pick the day they join from the calendar.", "joinedOn");
  const year = joinedOn.getUTCFullYear();
  if (year < 2000 || year > 2099) return no("That date looks wrong. Check the year.", "joinedOn");

  let salary: number | null = null;
  if (f.salary.trim()) {
    const amount = parseRupees(f.salary);
    if (!amount.ok) return no(amount.reason.includes("too big") ? amount.reason : "Write the salary in whole rupees, like 30,000.", "salary");
    salary = amount.value > 0 ? amount.value : null;
  }

  if (f.role !== "staff" && f.role !== "owner") return no("Pick Staff or Owner.", "role");

  return { ok: true, value: { fullName, title, email, joinedOn, salary, role: f.role } };
}

/** "Neha P" → "Neha": the name the note and the button use. */
export const firstNameOf = (fullName: string) => tidy(fullName).split(" ")[0] ?? "";

/**
 * The app's own address, for the note: AUTH_URL when it is set (production),
 * otherwise this request's origin, from the proxy's headers.
 */
export function appUrlFrom(authUrl: string | undefined, headers: { get(name: string): string | null }): string {
  if (authUrl) {
    try {
      return new URL(authUrl).origin;
    } catch {}
  }
  const first = (value: string | null) => value?.split(",")[0]?.trim() || null;
  const host = first(headers.get("x-forwarded-host")) ?? first(headers.get("host")) ?? "localhost";
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const proto = first(headers.get("x-forwarded-proto")) ?? (local ? "http" : "https");
  return `${proto}://${host}`;
}

/** The welcome note the owner shares. The app sends nothing itself. */
export function welcomeNote(c: { name: string; email: string; appUrl: string }): string {
  return [
    `Hi ${c.name}, welcome to the team!`,
    `Open ${c.appUrl} and press Continue with Google.`,
    `Use ${c.email}, that's the address on the list.`,
  ].join("\n");
}

/** WhatsApp with the note typed in and nobody picked: the owner chooses who it goes to. */
export const whatsAppLink = (note: string) => `https://wa.me/?text=${encodeURIComponent(note)}`;
