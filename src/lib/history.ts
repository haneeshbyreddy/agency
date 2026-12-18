// Pay and agency rules, read from their history. A month's salary is the
// latest SalaryChange on or before it; a month's rules are the latest
// SettingChange for each rule on or before it. Pure: nothing here reads the
// database (src/lib/rules.ts does), so it is tested on its own.

import type { HalfDayRule, LopRule, SettingKey } from "@/generated/prisma/enums";
import { addDays, isoDay } from "./dates";

// ── Months ────────────────────────────────────────────────

/** The first day of the month a calendar date falls in. */
export function monthOf(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function nextMonth(month: Date, n = 1): Date {
  return new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + n, 1));
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "December 2026" */
export function monthWords(month: Date): string {
  return `${MONTH_NAMES[month.getUTCMonth()]} ${month.getUTCFullYear()}`;
}

/**
 * The first month whose pay isn't confirmed yet, counting from the first month
 * there is any data for. Changes to pay or rules may start from here, never
 * earlier: a confirmed month never changes.
 */
export function firstOpenMonth(confirmed: Date[], dataStart: Date | null, today: Date): Date {
  const done = new Set(confirmed.map((m) => monthOf(m).getTime()));
  const current = monthOf(today);
  let month = dataStart ? monthOf(dataStart) : current;
  if (month > current) month = current;
  while (done.has(month.getTime())) month = nextMonth(month);
  return month;
}

// ── Salary ────────────────────────────────────────────────

export type SalaryEntry = { monthlyAmount: number; effectiveMonth: Date; createdAt: Date };

const latestFirst = (a: { effectiveMonth: Date; createdAt: Date }, b: { effectiveMonth: Date; createdAt: Date }) =>
  b.effectiveMonth.getTime() - a.effectiveMonth.getTime() || b.createdAt.getTime() - a.createdAt.getTime();

/**
 * A month's salary: the latest change that starts on or before that month (a
 * later correction to the same month wins). Null: not on the pay run that
 * month, because nothing was ever set, or it was set to 0.
 */
export function salaryFor(changes: SalaryEntry[], month: Date): number | null {
  const m = monthOf(month).getTime();
  const inEffect = changes.filter((c) => monthOf(c.effectiveMonth).getTime() <= m).sort(latestFirst)[0];
  return inEffect && inEffect.monthlyAmount > 0 ? inEffect.monthlyAmount : null;
}

// ── Agency rules ──────────────────────────────────────────

export type Rules = {
  name: string;
  /** 0 = Sunday … 6 = Saturday */
  workingDays: number[];
  /** The day of the next month pay goes out; 0 is the last day of the month worked. */
  payDay: number;
  paidLeaveDaysPerYear: number;
  lopRule: LopRule;
  carryOverCap: number;
  halfDayRule: HalfDayRule;
};

/** What the code did before the rules were settings (and what the first migration wrote). */
export const STARTING_RULES: Rules = {
  name: "agency",
  workingDays: [1, 2, 3, 4, 5, 6],
  payDay: 1,
  paidLeaveDaysPerYear: 12,
  lopRule: "calendar_days",
  carryOverCap: 0,
  halfDayRule: "half",
};

export type RuleKey = keyof Rules;
export const RULE_KEYS = Object.keys(STARTING_RULES) as RuleKey[];

export type SettingEntry = { key: SettingKey; newValue: string | null; effectiveMonth: Date | null; createdAt: Date };

/** A rule's value as SettingChange writes it (see the schema). */
export function writeRule<K extends RuleKey>(key: K, value: Rules[K]): string {
  if (key === "workingDays") return [...(value as number[])].sort((a, b) => a - b).join(",");
  return String(value);
}

/** A rule's value back from its text, or undefined if the text isn't one. */
export function readRule<K extends RuleKey>(key: K, text: string | null): Rules[K] | undefined {
  if (text === null) return undefined;
  switch (key) {
    case "name":
      return (text.trim() || undefined) as Rules[K] | undefined;
    case "workingDays": {
      const days = text.split(",").filter(Boolean).map(Number);
      return (days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) ? [...new Set(days)].sort((a, b) => a - b) : undefined) as Rules[K] | undefined;
    }
    case "lopRule":
      return (text === "calendar_days" || text === "working_days" ? text : undefined) as Rules[K] | undefined;
    case "halfDayRule":
      return (text === "half" || text === "full" || text === "none" ? text : undefined) as Rules[K] | undefined;
    default: {
      const n = Number(text);
      return (Number.isInteger(n) && n >= 0 ? n : undefined) as Rules[K] | undefined;
    }
  }
}

/**
 * The rules in effect for a month: for each rule, the latest change that starts
 * on or before it (the name has no month: its latest change is always in
 * effect). With `month` null, the rules as they stand after the last change,
 * which is what the Agency page shows. A rule never set keeps its starting value.
 */
export function rulesFor(log: SettingEntry[], month: Date | null): Rules {
  const rules: Rules = { ...STARTING_RULES, workingDays: [...STARTING_RULES.workingDays] };
  const m = month ? monthOf(month).getTime() : Infinity;
  for (const key of RULE_KEYS) {
    const entry = log
      .filter((e) => e.key === key && (e.effectiveMonth === null || monthOf(e.effectiveMonth).getTime() <= m))
      .sort((a, b) => (a.effectiveMonth?.getTime() ?? 0) - (b.effectiveMonth?.getTime() ?? 0) || a.createdAt.getTime() - b.createdAt.getTime())
      .at(-1);
    const value = entry ? readRule(key, entry.newValue) : undefined;
    if (value !== undefined) (rules as Record<RuleKey, unknown>)[key] = value;
  }
  return rules;
}

// ── Working days ──────────────────────────────────────────

/** A day everyone works: one of the working weekdays, and not a holiday. */
export function isWorkingDay(date: Date, rules: Pick<Rules, "workingDays">, holidays: Set<string>): boolean {
  return rules.workingDays.includes(date.getUTCDay()) && !holidays.has(isoDay(date));
}

/** The working days of a month, under that month's rules and holidays. */
export function workingDaysIn(month: Date, rules: Pick<Rules, "workingDays">, holidays: Set<string>): Date[] {
  const start = monthOf(month);
  const end = nextMonth(start);
  const days: Date[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) if (isWorkingDay(d, rules, holidays)) days.push(d);
  return days;
}

/** What one unpaid day is divided from: every day of the month, or its working days. */
export function lopDivisor(month: Date, rules: Pick<Rules, "workingDays" | "lopRule">, holidays: Set<string>): number {
  if (rules.lopRule === "working_days") return Math.max(1, workingDaysIn(month, rules, holidays).length);
  return Math.round((nextMonth(monthOf(month)).getTime() - monthOf(month).getTime()) / 86_400_000);
}

/** How many unpaid days a half day costs. */
export function halfDayCost(rule: HalfDayRule): number {
  return rule === "full" ? 1 : rule === "none" ? 0 : 0.5;
}

// ── A confirmed month's rules ─────────────────────────────

/** What PayRun.rules stores when a month is confirmed: the rules its numbers used, so later changes never move it. */
export type PayRunRules = {
  lopRule: LopRule;
  halfDayRule: HalfDayRule;
  workingDays: number[];
  /** "YYYY-MM-DD", the month's holidays. */
  holidays: string[];
  /** What a month's salary was divided by for one day's loss of pay. */
  divisor: number;
};
