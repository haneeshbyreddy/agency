// One person's page for owners (/settings/people/[id]): the words it says
// about them, what an owner may type for a new salary or a leave adjustment,
// and the two writes those make. Nothing here imports the database: the
// writes take it from their caller (the page's actions), so the form can share
// these rules in the browser and the tests run without a database.

import type { PrismaClient } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import { agencyDateOf, daysBetween, formatClock, formatDayMonth, formatDeadline, plural } from "./dates";
import { monthOf, monthWords, nextMonth, salaryFor } from "./history";
import { parseRupees } from "./jobFields";
import { toHalves, type LeaveYear } from "./leaveBalance";
import { formatRupees } from "./money";

type Db = Pick<PrismaClient, "$transaction">;

export type Outcome = { ok: true } | { ok: false; problem: string; field?: string; conflict?: { by: string | null; at: string } };

const ok: Outcome = { ok: true };
const no = (problem: string, field?: string): Outcome => ({ ok: false, problem, field });

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (month: Date) => MONTHS[month.getUTCMonth()];

/** "28 Mar" this year, "4 Mar 2024" before it. */
export function dayWords(moment: Date, today: Date): string {
  const day = agencyDateOf(moment);
  const words = formatDayMonth(day);
  return day.getUTCFullYear() === today.getUTCFullYear() ? words : `${words} ${day.getUTCFullYear()}`;
}

/** Who did something, as the person reading says it: "you", "Ravi", or nobody (the app, when it started). */
export const whoWords = (by: { id: string; name: string } | null, viewerId: string) => (by ? (by.id === viewerId ? "you" : by.name) : null);

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// ── The top of the page ──────────────────────────────────

export type Status = "invited" | "active" | "closed";

/** The tag over the name: "Staff · Designer · since March 2024", "starts January 2027", or "June 2023 to November 2026" once closed. */
export function tagWords(p: { role: Role; title: string; joinedOn: Date; status: Status; lastWorkingDay: Date | null }, today: Date): string {
  const role = p.role === "owner" ? "Owner" : "Staff";
  // "Owner · Owner" says nothing twice.
  const title = p.title.trim().toLowerCase() === role.toLowerCase() ? "" : p.title.trim();
  const joined = monthWords(monthOf(p.joinedOn));
  const when =
    p.status === "closed" && p.lastWorkingDay
      ? monthOf(p.lastWorkingDay).getTime() === monthOf(p.joinedOn).getTime()
        ? joined
        : `${joined} to ${monthWords(monthOf(p.lastWorkingDay))}`
      : p.joinedOn > today
        ? `starts ${joined}`
        : `since ${joined}`;
  return [role, title, when].filter(Boolean).join(" · ");
}

/** "last in today 9:42", "last in Wed 16", "last in 3 Nov": their latest day in, from attendance. */
export function lastInWords(mark: { date: Date; markedAt: Date | null } | null, today: Date): string | null {
  if (!mark) return null;
  if (daysBetween(mark.date, today) === 0) return mark.markedAt ? `last in today ${formatClock(mark.markedAt)}` : "last in today";
  return `last in ${formatDeadline(mark.date, today)}`;
}

/** "Leads 2 jobs · helps on 1 · last in today 9:42". Moving jobs that aren't parked. Someone who hasn't started yet: "starts 2 Jan". */
export function workWords(w: { leads: number; helps: number; lastIn: string | null; joinedOn: Date }, today: Date): string {
  return [
    w.leads ? `Leads ${plural(w.leads, "job")}` : "Leads no jobs",
    w.helps ? `helps on ${w.helps}` : null,
    w.joinedOn > today ? `starts ${formatDeadline(w.joinedOn, today)}` : w.lastIn,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The sentence under the name when there is something to say: an invite not used yet, a closed login. Null for someone active. */
export function statusSentence(p: { name: string; status: Status }): string | null {
  if (p.status === "invited") return `${p.name} hasn't signed in yet.`;
  if (p.status === "closed") return `${p.name}'s login is closed.`;
  return null;
}

/** Beside the name, for someone invited or closed: who did it and when. */
export function statusWords(
  p: { status: Status; invitedAt: Date | null; invitedBy: string | null; closedAt: Date | null; closedBy: string | null; lastWorkingDay: Date | null },
  today: Date,
): string | null {
  if (p.status === "invited" && p.invitedAt) return capital(`invited${p.invitedBy ? ` by ${p.invitedBy}` : ""} on ${dayWords(p.invitedAt, today)}`);
  if (p.status === "closed") {
    const closed = p.closedAt ? `closed${p.closedBy ? ` by ${p.closedBy}` : ""} on ${dayWords(p.closedAt, today)}` : "closed";
    const last = p.lastWorkingDay ? `last working day ${dayWords(p.lastWorkingDay, today)}` : null;
    return capital([closed, last].filter(Boolean).join(" · "));
  }
  return null;
}

// ── Pay ──────────────────────────────────────────────────

export type SalaryRow = {
  id: string;
  monthlyAmount: number;
  effectiveMonth: Date;
  note: string;
  createdAt: Date;
  createdBy: { id: string; name: string } | null;
};

/**
 * What they are paid this month and since when, and the next change if one
 * is coming. Null amount: not on the pay run (never set, or set to 0).
 */
export function salaryNow(rows: { monthlyAmount: number; effectiveMonth: Date; createdAt: Date }[], today: Date) {
  const month = monthOf(today);
  const latestFirst = [...rows].sort((a, b) => b.effectiveMonth.getTime() - a.effectiveMonth.getTime() || b.createdAt.getTime() - a.createdAt.getTime());
  const inEffect = latestFirst.find((r) => monthOf(r.effectiveMonth) <= month) ?? null;
  const amount = salaryFor(rows, month);
  const coming = latestFirst.filter((r) => monthOf(r.effectiveMonth) > month).at(-1) ?? null;
  const nextAmount = coming ? salaryFor(rows, coming.effectiveMonth) : null;
  return {
    amount,
    since: amount !== null && inEffect ? monthOf(inEffect.effectiveMonth) : null,
    next: coming && nextAmount !== amount ? { amount: nextAmount, month: monthOf(coming.effectiveMonth) } : null,
  };
}

/**
 * "₹32,000 a month, since April 2026" as its two parts, or "Not on the pay
 * run". A closed login was paid up to its last working day.
 */
export function salaryHeadline(now: ReturnType<typeof salaryNow>, closed?: { lastWorkingDay: Date | null; today: Date }): { figure: string | null; caption: string } {
  if (now.amount === null) return { figure: null, caption: "Not on the pay run" };
  if (closed?.lastWorkingDay) return { figure: formatRupees(now.amount), caption: `a month, until ${dayWords(closed.lastWorkingDay, closed.today)}` };
  return { figure: formatRupees(now.amount), caption: now.since ? `a month, since ${monthWords(now.since)}` : "a month" };
}

/** "Goes to ₹36,000 from January 2027." / "Comes off the pay run from January 2027." */
export function nextSalaryWords(next: { amount: number | null; month: Date } | null): string | null {
  if (!next) return null;
  return next.amount === null ? `Comes off the pay run from ${monthWords(next.month)}.` : `Goes to ${formatRupees(next.amount)} from ${monthWords(next.month)}.`;
}

export type HistoryLine = { id: string; lead: string; rest: string; who: string };

/**
 * One line of pay history, newest first: "₹32,000 from April 2026 · Ravi on 28 Mar".
 * A line a later one for the same month replaced says so. The first entries,
 * copied in when the app started, have nobody's name on them.
 */
export function salaryLines(rows: SalaryRow[], viewerId: string, today: Date): HistoryLine[] {
  return rows.map((r) => {
    const replaced = rows.some((o) => o.id !== r.id && o.effectiveMonth.getTime() === r.effectiveMonth.getTime() && o.createdAt > r.createdAt);
    const who = whoWords(r.createdBy, viewerId);
    return {
      id: r.id,
      lead: r.monthlyAmount > 0 ? formatRupees(r.monthlyAmount) : "Off the pay run",
      rest: `from ${monthWords(monthOf(r.effectiveMonth))}`,
      who: [who ? `${who} on ${dayWords(r.createdAt, today)}` : "When the app started", r.note.trim() || null, replaced ? "replaced by a later change" : null]
        .filter(Boolean)
        .join(" · "),
    };
  });
}

/** "2026-12", the value a month picker sends. */
export const monthKey = (month: Date) => `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, "0")}`;

/** How far ahead a new salary may start: the first open month and the eleven after it. */
export const START_MONTHS = 12;

/** The months a new salary may start from. Confirmed months are never offered: the first open month comes after them. */
export function startMonths(firstOpen: Date): { value: string; label: string }[] {
  return Array.from({ length: START_MONTHS }, (_, i) => {
    const month = nextMonth(monthOf(firstOpen), i);
    return { value: monthKey(month), label: monthWords(month) };
  });
}

/** The month a picker sent, if it is one of the months on offer. */
export function parseStartMonth(text: string, firstOpen: Date): { ok: true; value: Date } | { ok: false; reason: string } {
  const offered = startMonths(firstOpen).some((m) => m.value === text);
  if (!offered) return { ok: false, reason: `Pick a month from ${monthWords(monthOf(firstOpen))} on. Confirmed months never change.` };
  const [y, m] = text.split("-").map(Number);
  return { ok: true, value: new Date(Date.UTC(y, m - 1, 1)) };
}

/** Whole rupees a month, 0 or more. 0 takes them off the pay run. */
export function parseSalary(text: string): { ok: true; value: number } | { ok: false; reason: string } {
  if (!text.trim()) return { ok: false, reason: "Write the new monthly salary." };
  const parsed = parseRupees(text);
  return parsed.ok ? parsed : { ok: false, reason: parsed.reason.replace("the amount", "the salary") };
}

/**
 * Under "Starts from": why that month. "December's pay run is still open, so
 * the new salary counts from December." A later month says what stays until then.
 */
export function startHint(
  month: Date,
  firstOpen: Date,
  rows: { monthlyAmount: number; effectiveMonth: Date; createdAt: Date }[],
  name: string,
): string {
  if (monthOf(month).getTime() <= monthOf(firstOpen).getTime()) {
    const m = monthName(firstOpen);
    return `${m}'s pay run is still open, so the new salary counts from ${m}. Confirmed months never change.`;
  }
  const before = salaryFor(rows, nextMonth(monthOf(month), -1));
  const off = name === "you" ? "you aren't on the pay run" : `${name} isn't on the pay run`;
  const until = before === null ? off : `it stays at ${formatRupees(before)}`;
  return `The new salary counts from ${monthWords(monthOf(month))}. Until then ${until}.`;
}

/** What a salary save should do: refuse (someone else changed it since the form opened), nothing (no month changes), or write. */
export function salaryDecision(
  rows: { monthlyAmount: number; effectiveMonth: Date; createdAt: Date }[],
  change: { amount: number; month: Date },
  was: string,
): "conflict" | "same" | "write" {
  if (latestStamp(rows) !== was) return "conflict";
  return (salaryFor(rows, change.month) ?? 0) === change.amount ? "same" : "write";
}

/** The newest entry's time (ISO), or "" when there is none: what a form sends back as `was`. */
export function latestStamp(rows: { createdAt: Date }[]): string {
  const latest = rows.reduce<Date | null>((a, r) => (!a || r.createdAt > a ? r.createdAt : a), null);
  return latest ? latest.toISOString() : "";
}

/**
 * Owner only: a new salary from a month. A salary is never edited; a new
 * change starts from a month, and a later change for the same month wins.
 * The month must already be checked against the first open month.
 */
export async function addSalaryChange(db: Db, by: { id: string }, personId: string, change: { amount: number; month: Date }, was: string): Promise<Outcome> {
  if (!Number.isSafeInteger(change.amount) || change.amount < 0) return no("Write the salary in whole rupees.", "amount");
  return db.$transaction(async (tx) => {
    // One salary change per person at a time, so two owners can't both pass the check below.
    const [person] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Person" WHERE id = ${personId} FOR UPDATE`;
    if (!person) return no("That person isn't on the list.");
    // Confirmed months never change: a salary from a month that is already confirmed (or before one) is refused here too, not only by the form.
    const settled = await tx.payRun.findFirst({ where: { month: { gte: monthOf(change.month) }, confirmedAt: { not: null } }, select: { month: true } });
    if (settled) return no(`${monthWords(settled.month)}'s pay is confirmed, so a new salary can start from the month after it at the earliest.`, "month");
    const rows = await tx.salaryChange.findMany({
      where: { personId },
      select: { monthlyAmount: true, effectiveMonth: true, createdAt: true, createdBy: { select: { name: true } } },
    });
    const decision = salaryDecision(rows, change, was);
    if (decision === "conflict") {
      const latest = [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
      return { ok: false, problem: "Someone else changed the salary since you opened it.", conflict: { by: latest?.createdBy?.name ?? null, at: latestStamp(rows) } };
    }
    // An edit that changes nothing writes nothing.
    if (decision === "same") return ok;
    await tx.salaryChange.create({ data: { personId, monthlyAmount: change.amount, effectiveMonth: monthOf(change.month), createdById: by.id } });
    return ok;
  });
}

// ── Paid leave ───────────────────────────────────────────

/** "7", "6.5": days are counted in halves. */
export const daysFigure = (n: number) => String(toHalves(n));

/** "half a day", "1 day", "1.5 days". */
export function dayCount(n: number): string {
  const d = Math.abs(toHalves(n));
  if (d === 0.5) return "half a day";
  return d === 1 ? "1 day" : `${daysFigure(d)} days`;
}

/** "7 of 12" and "days left · 5 taken · 2 booked". */
export function leaveHeadline(y: LeaveYear): { figure: string; caption: string } {
  return {
    figure: `${daysFigure(y.left)} of ${daysFigure(y.total)}`,
    caption: [`${y.left === 1 ? "day" : "days"} left`, `${daysFigure(y.taken)} taken`, y.booked ? `${daysFigure(y.booked)} booked` : null].filter(Boolean).join(" · "),
  };
}

/** How much of the year's leave is left, 0–100, for the bar. */
export const leftPercent = (y: LeaveYear) => (y.total > 0 ? Math.round(Math.min(1, Math.max(0, y.left / y.total)) * 100) : 0);

/** Where the "of 12" comes from. Someone who joined this year gets a share; unused days may carry over. */
export function leaveHint(y: LeaveYear, perYear: number, p: { name: string; joinedOn: Date }): string {
  const joinYear = p.joinedOn.getUTCFullYear();
  if (joinYear > y.year) return `${p.name} starts in ${joinYear}, so paid leave starts then.`;
  const parts = [`${perYear} a year comes from Agency settings.`];
  if (joinYear === y.year) parts.push(`${p.name} joined in ${monthName(p.joinedOn)}, so ${y.year}'s share is ${daysFigure(y.entitlement)}.`);
  else parts.push("Someone who joins mid-year gets a share.");
  if (y.carried > 0) parts.push(`${capital(dayCount(y.carried))} carried over from ${y.year - 1}.`);
  return parts.join(" ");
}

/** The most one adjustment may add or take away: more is a conversation, or a typo. */
export const ADJUST_MAX_DAYS = 60;
export const ADJUST_REASON_MAX = 120;

/** Days to add (or, with "take", take away), in halves: "1", "1.5", "0.5". */
export function parseAdjustDays(text: string, direction: "add" | "take"): { ok: true; value: number } | { ok: false; reason: string } {
  const n = Number(text.trim().replace(",", "."));
  if (!text.trim() || !Number.isFinite(n) || n <= 0) return { ok: false, reason: "Write how many days: 1, 1.5, half a day as 0.5." };
  if (n * 2 !== Math.round(n * 2)) return { ok: false, reason: "Days go in halves: 1, 1.5, 2." };
  if (n > ADJUST_MAX_DAYS) return { ok: false, reason: `That's more than ${ADJUST_MAX_DAYS} days. Check the number.` };
  return { ok: true, value: direction === "take" ? -n : n };
}

export function parseAdjustReason(text: string): { ok: true; value: string } | { ok: false; reason: string } {
  const reason = text.replace(/\s+/g, " ").trim();
  if (!reason) return { ok: false, reason: "Say why, so the next owner knows too." };
  if (reason.length > ADJUST_REASON_MAX) return { ok: false, reason: `Keep the reason under ${ADJUST_REASON_MAX} characters.` };
  return { ok: true, value: reason };
}

/** "Add 1.5 days", "Take away half a day": the save button says what it will do. */
export function adjustButtonWords(text: string, direction: "add" | "take"): string {
  const parsed = parseAdjustDays(text, direction);
  const verb = direction === "take" ? "Take away" : "Add";
  return parsed.ok ? `${verb} ${dayCount(parsed.value)}` : `${verb} days`;
}

export type AdjustmentRow = { id: string; days: number; reason: string; createdAt: Date; createdBy: { id: string; name: string } | null };

/** "Added 1 day · Worked the Diwali weekend shoot · Ravi on 29 Nov", newest first. */
export function adjustmentLines(rows: AdjustmentRow[], viewerId: string, today: Date): HistoryLine[] {
  return rows.map((r) => {
    const who = whoWords(r.createdBy, viewerId);
    return {
      id: r.id,
      lead: `${r.days < 0 ? "Took away" : "Added"} ${dayCount(r.days)}`,
      rest: `· ${r.reason}`,
      who: who ? `${who} on ${dayWords(r.createdAt, today)}` : "When the app started",
    };
  });
}

/**
 * Owner only: days of paid leave added or taken away for a year, with why.
 * `was` is the newest adjustment for that year when the form opened.
 */
export async function addLeaveAdjustment(
  db: Db,
  by: { id: string },
  personId: string,
  change: { days: number; reason: string; year: number },
  was: string,
): Promise<Outcome> {
  if (!change.days || change.days * 2 !== Math.round(change.days * 2) || Math.abs(change.days) > ADJUST_MAX_DAYS) return no("Days go in halves: 1, 1.5, 2.", "days");
  if (!change.reason.trim()) return no("Say why, so the next owner knows too.", "reason");
  return db.$transaction(async (tx) => {
    const [person] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Person" WHERE id = ${personId} FOR UPDATE`;
    if (!person) return no("That person isn't on the list.");
    const rows = await tx.leaveAdjustment.findMany({
      where: { personId, year: change.year },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true, createdBy: { select: { name: true } } },
    });
    if (latestStamp(rows) !== was) {
      return { ok: false, problem: "Someone else changed the leave since you opened it.", conflict: { by: rows[0]?.createdBy?.name ?? null, at: latestStamp(rows) } };
    }
    await tx.leaveAdjustment.create({ data: { personId, days: change.days, year: change.year, reason: change.reason.trim(), createdById: by.id } });
    return ok;
  });
}

// ── Closing a login ──────────────────────────────────────

/** At the top of the sheet: what has to happen first. */
export function handoverSentence(name: string, leads: number, helps: number): string {
  const lead = leads
    ? `${name} leads ${plural(leads, "job")} that ${leads === 1 ? "is" : "are"} still moving. Pick who takes each one.`
    : `${name} leads no jobs that are still moving, so there is nothing to hand over.`;
  const help = helps ? ` ${name} also helps on ${plural(helps, "job")} and comes off ${helps === 1 ? "it" : "them"}.` : "";
  return lead + help;
}

/** "Pick a lead for Menu redesign first.", or null once every moving job they lead has someone. */
export function handoverHint(leads: { id: string; title: string }[], picks: Record<string, string>): string | null {
  const missing = leads.find((j) => !picks[j.id]);
  return missing ? `Pick a lead for ${missing.title} first.` : null;
}

/** Under "Last working day": what it does to their pay. */
export function lastDayHint(name: string, day: Date | null): string {
  if (!day) return `${name}'s pay counts days up to here. After it, ${name} leaves the pay run.`;
  return `${name}'s ${monthName(day)} pay counts days up to here. After it, ${name} leaves the pay run.`;
}
