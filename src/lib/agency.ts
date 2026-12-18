import "server-only";
import { cache } from "react";
import type { SettingKey } from "@/generated/prisma/enums";
import { agencyDateOf, daysBetween, formatDayMonth, isoDay, parseIsoDay, plural } from "./dates";
import { lopDivisor, monthOf, monthWords, nextMonth, readRule, RULE_KEYS, rulesFor, writeRule, type RuleKey, type Rules, type SettingEntry } from "./history";
import { formatRupees } from "./money";

// How the studio runs (Settings · Agency): the words, the checks and the
// planning behind the Agency page. Pure, apart from loadAgencyName, which
// reads the database through a late import so the tests never need one.
// Server only: client components get these words as props.
//
// What AgencySettings holds: "today's values", rulesFor(log, null), the rules
// as they stand after every change in the log, the latest month winning. So a
// change that applies from January shows on the Agency page as the setting,
// marked "From January 2027. Until then, …". Each month's own rules are read
// from the log (rulesFor(log, month)), never from AgencySettings. Every save
// rewrites the whole row from the log in the same transaction as its
// SettingChange lines, so the two can't drift.

// ── Words for each rule ──────────────────────────────────

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** The week as it's read here: Monday first. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const WEEKDAYS = WEEK_ORDER.map((d) => ({ value: String(d), label: DAY_NAMES[d].slice(0, 3), title: DAY_NAMES[d] }));

export const PAY_DAYS = [
  { value: "1", label: "1st of the next month" },
  { value: "5", label: "5th of the next month" },
  { value: "0", label: "Last day of the month" },
];

export const HALF_DAYS = [
  { value: "half", label: "Half an unpaid day" },
  { value: "full", label: "A full unpaid day" },
  { value: "none", label: "Nothing" },
];

export const LOP_RULES = [
  { value: "calendar_days", label: "Salary ÷ days in that month" },
  { value: "working_days", label: "Salary ÷ working days in that month" },
];

/** How long a name fits the header as a wordmark. */
export const NAME_MAX = 30;
/** Paid leave a year, and the most that may carry over. */
export const LEAVE_MAX = 60;
export const HOLIDAY_NAME_MAX = 40;
/** How far ahead a change may be dated: the first open month and the twelve after it. */
export const MONTHS_AHEAD = 12;

/** "Monday to Saturday", "Monday, Wednesday and Friday", "Monday to Friday and Sunday", "Every day". */
export function weekWords(days: number[]): string {
  const on = WEEK_ORDER.filter((d) => days.includes(d));
  if (on.length === 7) return "Every day";
  if (on.length === 0) return "No days";
  // Runs of days next to each other, Monday first.
  const runs: number[][] = [];
  for (const d of on) {
    const run = runs.at(-1);
    if (run && WEEK_ORDER.indexOf(run.at(-1)!) + 1 === WEEK_ORDER.indexOf(d)) run.push(d);
    else runs.push([d]);
  }
  const parts = runs.flatMap((run) => (run.length >= 3 ? [`${DAY_NAMES[run[0]]} to ${DAY_NAMES[run.at(-1)!]}`] : run.map((d) => DAY_NAMES[d])));
  return listWords(parts);
}

/** "a", "a and b", "a, b and c" */
function listWords(parts: string[]): string {
  return parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/** "1st", "2nd", "23rd", "11th" */
function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const end = teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${end}`;
}

/** "the 5th of the next month", "the last day of the month" */
function payDayWords(day: number): string {
  return day === 0 ? "the last day of the month" : `the ${ordinal(day)} of the next month`;
}

/** A rule's value as a short phrase: "Monday to Saturday", "12 days", "half an unpaid day". */
export function ruleWords<K extends RuleKey>(key: K, value: Rules[K]): string {
  switch (key) {
    case "name":
      return `“${value as string}”`;
    case "workingDays":
      return weekWords(value as number[]);
    case "payDay":
      return payDayWords(value as number);
    case "paidLeaveDaysPerYear":
      return plural(value as number, "day");
    case "lopRule":
      return value === "working_days" ? "salary ÷ working days in that month" : "salary ÷ days in that month";
    case "halfDayRule":
      return HALF_DAYS.find((h) => h.value === value)!.label.toLowerCase();
    case "carryOverCap":
      return value === 0 ? "unused leave lapses" : `up to ${plural(value as number, "day")} carry over`;
  }
  return String(value);
}

// ── The agency's name ────────────────────────────────────

/** As typed, tidied: spaces closed up, and no full stop at the end, since the wordmark adds one. */
export function cleanName(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/[.\s]+$/, "");
}

export function nameProblem(name: string): string | null {
  if (!name) return "Give the agency a name.";
  if (name.length > NAME_MAX) return `Keep it to ${NAME_MAX} letters, so it fits the header.`;
  return null;
}

// ── Reading a save ───────────────────────────────────────

/**
 * Each value as the form sends it: text in SettingChange's own form (see the
 * schema), only for the rules the owner touched.
 */
export type RuleEdits = Partial<Record<RuleKey, string>>;

export type Refusal = { problem: string; field?: string };

const isWhole = (text: string, max: number) => /^\d{1,3}$/.test(text) && Number(text) <= max;

/** The edits checked and read, or what's wrong with them, said plainly, for the field it's about. */
export function readEdits(raw: unknown): { edits: Partial<Rules> } | Refusal {
  if (!raw || typeof raw !== "object") return { problem: "Nothing came through. Try again." };
  const input = raw as Record<string, unknown>;
  const edits: Partial<Rules> = {};
  for (const key of RULE_KEYS) {
    const text = input[key];
    if (text === undefined) continue;
    if (typeof text !== "string") return { problem: "That didn't come through right. Try again.", field: key };
    switch (key) {
      case "name": {
        const name = cleanName(text);
        const problem = nameProblem(name);
        if (problem) return { problem, field: key };
        edits.name = name;
        break;
      }
      case "workingDays": {
        const days = /^[0-6](,[0-6])*$/.test(text) ? readRule("workingDays", text) : undefined;
        if (!days?.length) return { problem: "Pick at least one working day.", field: key };
        edits.workingDays = days;
        break;
      }
      case "payDay":
        if (!PAY_DAYS.some((p) => p.value === text)) return { problem: "Pick a pay day.", field: key };
        edits.payDay = Number(text);
        break;
      case "paidLeaveDaysPerYear":
        if (!isWhole(text, LEAVE_MAX)) return { problem: `Paid leave is a whole number of days, 0 to ${LEAVE_MAX}.`, field: key };
        edits.paidLeaveDaysPerYear = Number(text);
        break;
      case "carryOverCap":
        if (!isWhole(text, LEAVE_MAX)) return { problem: `Say how many days carry over (1 to ${LEAVE_MAX}), or pick Lapses.`, field: key };
        edits.carryOverCap = Number(text);
        break;
      case "lopRule":
      case "halfDayRule": {
        const value = readRule(key, text);
        if (!value) return { problem: "Pick one.", field: key };
        (edits as Record<string, unknown>)[key] = value;
        break;
      }
    }
  }
  return { edits };
}

// ── Months a change may start from ───────────────────────

/** The first open month and the twelve after it, leaving out any month whose pay is confirmed: those never change. */
export function monthChoices(firstOpen: Date, confirmed: Date[]): Date[] {
  const done = new Set(confirmed.map((m) => monthOf(m).getTime()));
  return Array.from({ length: MONTHS_AHEAD + 1 }, (_, i) => nextMonth(monthOf(firstOpen), i)).filter((m) => !done.has(m.getTime()));
}

/** "December 2026's pay is settled, so …" */
export function settledWords(month: Date, what: string): string {
  return `${monthWords(month)}'s pay is settled, so ${what}`;
}

// ── Planning a save ──────────────────────────────────────

export type RuleWrite = { key: RuleKey; oldValue: string; newValue: string; effectiveMonth: Date | null };

const later = new Date(8.64e15);

/**
 * What a save writes: one SettingChange for each rule whose value changes,
 * applying from `month` onward, and the rules AgencySettings holds after it.
 *
 * "From December" means from December on. A change already planned for a
 * later month (January, say) would otherwise take over again there, so that
 * month gets a line too, with the same new value. A month that already has the
 * new value gets nothing; a save that changes nothing writes nothing. So a
 * setting that starts in January can also be started earlier: the same value
 * from December writes December's line alone. The name has no month: it
 * applies at once.
 */
export function planRuleChanges(log: SettingEntry[], edits: Partial<Rules>, month: Date | null): { writes: RuleWrite[]; rules: Rules } {
  const now = rulesFor(log, null);
  const writes: RuleWrite[] = [];
  for (const key of RULE_KEYS) {
    const value = edits[key];
    if (value === undefined) continue;
    const text = writeRule(key, value);
    if (key === "name") {
      if (text !== writeRule(key, now[key])) writes.push({ key, oldValue: writeRule(key, now[key]), newValue: text, effectiveMonth: null });
      continue;
    }
    // Every other rule needs a month (the action refuses a save without one).
    if (!month) continue;
    const start = monthOf(month).getTime();
    const planned = [...new Set(log.filter((e) => e.key === key && e.effectiveMonth && monthOf(e.effectiveMonth).getTime() > start).map((e) => monthOf(e.effectiveMonth!).getTime()))];
    for (const m of [start, ...planned.sort((a, b) => a - b)].map((t) => new Date(t))) {
      const before = writeRule(key, rulesFor(log, m)[key]);
      if (before !== text) writes.push({ key, oldValue: before, newValue: text, effectiveMonth: m });
    }
  }
  const after = [...log, ...writes.map((w) => ({ key: w.key, newValue: w.newValue, effectiveMonth: w.effectiveMonth, createdAt: later }))];
  return { writes, rules: rulesFor(after, null) };
}

// ── Which values apply when ──────────────────────────────

/**
 * For each rule whose setting (today's value) only starts after the first
 * open month: "From January 2027. Until then, salary ÷ days in that month."
 */
export function plannedNotes(log: SettingEntry[], firstOpen: Date): Partial<Record<RuleKey, string>> {
  const now = rulesFor(log, null);
  const open = monthOf(firstOpen).getTime();
  const notes: Partial<Record<RuleKey, string>> = {};
  for (const key of RULE_KEYS) {
    if (key === "name") continue;
    const text = writeRule(key, now[key]);
    if (writeRule(key, rulesFor(log, firstOpen)[key]) === text) continue;
    const months = [...new Set(log.filter((e) => e.key === key && e.effectiveMonth && monthOf(e.effectiveMonth).getTime() > open).map((e) => monthOf(e.effectiveMonth!).getTime()))]
      .sort((a, b) => a - b)
      .map((t) => new Date(t));
    // The setting starts at the first of the months at the end of the log that already have it.
    let from = months.at(-1)!;
    for (let i = months.length - 1; i >= 0 && writeRule(key, rulesFor(log, months[i])[key]) === text; i--) from = months[i];
    notes[key] = `From ${monthWords(from)}. Until then, ${ruleWords(key, rulesFor(log, nextMonth(from, -1))[key])}.`;
  }
  return notes;
}

/** One unpaid day, worked out for a month: "₹30,000 ÷ 26 working days in December = ₹1,154 a day". */
export function lopExample(month: Date, rules: Pick<Rules, "workingDays">, holidays: Set<string>, lopRule: Rules["lopRule"], salary = 30_000): string {
  const name = monthWords(month).split(" ")[0];
  const divisor = lopDivisor(month, { workingDays: rules.workingDays, lopRule }, holidays);
  const days = lopRule === "working_days" ? plural(divisor, "working day") : plural(divisor, "day");
  return `${formatRupees(salary)} ÷ ${days} in ${name} = ${formatRupees(salary / divisor)} a day`;
}

// ── Holidays ─────────────────────────────────────────────

/** Which year's holidays the page opens on: this year, but in December the next, which is the one to plan. */
export function holidayYear(today: Date): number {
  return today.getUTCFullYear() + (today.getUTCMonth() === 11 ? 1 : 0);
}

/** A holiday as SettingChange writes it: "2027-01-14 Sankranti". */
export function holidayText(date: Date, name: string): string {
  return `${isoDay(date)} ${name}`;
}

export function readHoliday(text: string | null): { date: Date; name: string } | null {
  const date = text ? parseIsoDay(text.slice(0, 10)) : null;
  return date ? { date, name: text!.slice(11) } : null;
}

/** "14 Jan", or "14 Jan 2027" outside this year. */
export function dayWords(date: Date, today: Date): string {
  return date.getUTCFullYear() === today.getUTCFullYear() ? formatDayMonth(date) : `${formatDayMonth(date)} ${date.getUTCFullYear()}`;
}

/** A new holiday checked: a real day this year or next, and a name. The database says if it's taken or settled. */
export function readHolidayInput(raw: { date?: unknown; name?: unknown }, today: Date): { date: Date; name: string } | Refusal {
  const date = typeof raw.date === "string" ? parseIsoDay(raw.date) : null;
  if (!date) return { problem: "Pick the day.", field: "date" };
  const year = today.getUTCFullYear();
  if (date.getUTCFullYear() !== year && date.getUTCFullYear() !== year + 1) return { problem: `Pick a day in ${year} or ${year + 1}.`, field: "date" };
  const name = typeof raw.name === "string" ? raw.name.replace(/\s+/g, " ").trim() : "";
  if (!name) return { problem: "Name the holiday.", field: "name" };
  if (name.length > HOLIDAY_NAME_MAX) return { problem: `Keep the name to ${HOLIDAY_NAME_MAX} letters.`, field: "name" };
  return { date, name };
}

// ── What changed, and when ───────────────────────────────

export type LogEntry = {
  id: string;
  key: SettingKey;
  oldValue: string | null;
  newValue: string | null;
  effectiveMonth: Date | null;
  createdAt: Date;
  createdBy: { id: string; name: string } | null;
};

/** One line of the log: who did what (bold on the page), from when, and the day they did it. */
export type LogLine = { id: string; lead: string; rest: string; when: string };

/** "today", "yesterday", "10 Dec", or "20 Dec 2025" in another year. */
export function whenWords(moment: Date, today: Date): string {
  const day = agencyDateOf(moment);
  const ago = daysBetween(day, today);
  if (ago === 0) return "today";
  if (ago === 1) return "yesterday";
  return dayWords(day, today);
}

/** What a change did, after the name of who did it: "moved pay day to the 5th of the next month". */
export function changeWords(key: SettingKey, oldValue: string | null, newValue: string | null, today: Date): string {
  if (key === "holidayAdded" || key === "holidayRemoved") {
    const h = readHoliday(key === "holidayAdded" ? newValue : (oldValue ?? newValue));
    const what = h ? `${h.name} on ${dayWords(h.date, today)}` : "one";
    return key === "holidayAdded" ? `added a holiday: ${what}` : `removed a holiday: ${what}`;
  }
  const was = oldValue === null ? undefined : readRule(key, oldValue);
  const now = readRule(key, newValue);
  if (now === undefined) return `changed ${key}`;
  switch (key) {
    case "name":
      return `renamed the agency to “${now}”`;
    case "workingDays": {
      const days = now as number[];
      const before = (was as number[] | undefined) ?? null;
      const added = before ? WEEK_ORDER.filter((d) => days.includes(d) && !before.includes(d)) : [];
      const removed = before ? WEEK_ORDER.filter((d) => before.includes(d) && !days.includes(d)) : [];
      const names = (ds: number[]) => listWords(ds.map((d) => DAY_NAMES[d]));
      if (added.length && !removed.length) return `made ${names(added)} ${added.length === 1 ? "a working day" : "working days"}`;
      if (removed.length && !added.length) return `made ${names(removed)} ${removed.length === 1 ? "a day off" : "days off"}`;
      return `set the working week to ${weekWords(days)}`;
    }
    case "payDay":
      return `moved pay day to ${payDayWords(now as number)}`;
    case "paidLeaveDaysPerYear": {
      const verb = was === undefined || was === now ? "set" : (now as number) > (was as number) ? "raised" : "lowered";
      return `${verb} paid leave to ${plural(now as number, "day")} a year`;
    }
    case "lopRule":
      return `set one unpaid day to cost ${now === "working_days" ? "a working day's pay" : "a calendar day's pay"}`;
    case "halfDayRule":
      return now === "none" ? "set a half day to cost nothing" : `set a half day to count as ${ruleWords("halfDayRule", now as Rules["halfDayRule"])}`;
    case "carryOverCap":
      return now === 0 ? "made unused leave lapse at year end" : `let up to ${plural(now as number, "day")} of unused leave carry over`;
  }
  return `changed ${key}`;
}

/** The first rules, as one line: "When the app started: …". */
function startWords(entries: LogEntry[]): string {
  const byKey = new Map(entries.map((e) => [e.key, e.newValue]));
  const part = <K extends RuleKey>(key: K, say: (value: Rules[K]) => string) => {
    const value = byKey.has(key) ? readRule(key, byKey.get(key) ?? null) : undefined;
    return value === undefined ? [] : [say(value)];
  };
  return [
    ...part("name", (v) => `called “${v}”`),
    ...part("workingDays", (v) => `open ${weekWords(v)}`),
    ...part("payDay", (v) => `paid on ${payDayWords(v)}`),
    ...part("paidLeaveDaysPerYear", (v) => `${plural(v, "day")} of paid leave a year`),
    ...part("carryOverCap", (v) => ruleWords("carryOverCap", v)),
    ...part("lopRule", (v) => `an unpaid day costs ${v === "working_days" ? "a working day's pay" : "a calendar day's pay"}`),
    ...part("halfDayRule", (v) => (v === "none" ? "a half day costs nothing" : `a half day counts as ${ruleWords("halfDayRule", v)}`)),
  ].join("; ");
}

const KEY_ORDER: SettingKey[] = [...RULE_KEYS, "holidayAdded", "holidayRemoved"];

/**
 * The log, newest first, one line per change. The rules the app started with
 * (written by the migration, by nobody) fold into one line. A save that also
 * had to overrule a change planned for a later month wrote the same value
 * twice: it reads as one line, from the earlier month. The viewer reads their
 * own name as "You".
 */
export function logLines(entries: LogEntry[], viewerId: string, today: Date): LogLine[] {
  const isStart = (e: LogEntry) => e.createdBy === null && e.oldValue === null && (RULE_KEYS as string[]).includes(e.key);
  const start = entries.filter(isStart);
  const lines: (LogLine & { at: number; order: number })[] = [];

  if (start.length) {
    const at = Math.min(...start.map((e) => e.createdAt.getTime()));
    lines.push({ id: "start", lead: "When the app started:", rest: ` ${startWords(start)}`, when: whenWords(new Date(at), today), at, order: KEY_ORDER.length });
  }

  const groups = new Map<string, LogEntry[]>();
  for (const e of entries) {
    if (isStart(e)) continue;
    const same = e.key === "holidayAdded" || e.key === "holidayRemoved" ? e.id : `${e.createdAt.getTime()}|${e.createdBy?.id}|${e.key}|${e.newValue}`;
    groups.set(same, [...(groups.get(same) ?? []), e]);
  }
  for (const group of groups.values()) {
    const first = [...group].sort((a, b) => (a.effectiveMonth?.getTime() ?? 0) - (b.effectiveMonth?.getTime() ?? 0))[0];
    const who = !first.createdBy ? "The app" : first.createdBy.id === viewerId ? "You" : first.createdBy.name;
    const holiday = first.key === "holidayAdded" || first.key === "holidayRemoved";
    lines.push({
      id: first.id,
      lead: `${who} ${changeWords(first.key, first.oldValue, first.newValue, today)}`,
      rest: !holiday && first.effectiveMonth ? `, from ${monthWords(first.effectiveMonth)}` : "",
      when: whenWords(first.createdAt, today),
      at: first.createdAt.getTime(),
      order: KEY_ORDER.indexOf(first.key),
    });
  }

  return lines.sort((a, b) => b.at - a.at || a.order - b.order).map(({ id, lead, rest, when }) => ({ id, lead, rest, when }));
}

/** A line as one sentence, the way it reads on the page. */
export function lineText(line: LogLine): string {
  return `${line.lead}${line.rest} · ${line.when}`;
}

// ── The database ─────────────────────────────────────────

/** The agency's name, for the wordmark ("<name>."). */
export const loadAgencyName = cache(async (): Promise<string> => {
  const { db } = await import("./db");
  const row = await db.agencySettings.findUnique({ where: { id: 1 }, select: { name: true } });
  return row?.name ?? "agency";
});
