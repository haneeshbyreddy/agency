"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import type { SaveOutcome } from "@/components/form/useSave";
import { holidayText, monthChoices, planRuleChanges, readEdits, readHolidayInput, settledWords, type RuleEdits } from "@/lib/agency";
import { agencyToday, formatDayMonthYear, parseIsoDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { monthOf, monthWords, RULE_KEYS, writeRule, type RuleKey } from "@/lib/history";
import { loadFirstOpenMonth } from "@/lib/rules";
import { requireOwner } from "@/lib/viewer";

// How the studio runs: owners only, checked here whatever the page showed.
// Every change writes its SettingChange lines in the same transaction, with
// who made it, and confirmed months are never touched.

/** The header's wordmark, attendance, pay and leave all read these: refresh everything. */
const refresh = () => revalidatePath("/", "layout");

const fail = (problem: string, field?: string): Extract<SaveOutcome, { ok: false }> => ({ ok: false, problem, field });

/** A saved form's new starting point: the settings it shows, as text, and when they changed. */
export type RulesSaved = { ok: true; values: Record<RuleKey, string>; was: string };
type Refused = Extract<SaveOutcome, { ok: false }>;

/**
 * Save some of the rules. `values` holds only the rules the owner touched, as
 * text; `was` is when the rules last changed as the form opened (ISO).
 * Refused, showing theirs, if anyone changed one of these rules since. Rules
 * apply from `month` on; the name applies at once.
 */
export async function saveRules(input: { was: string; month: string | null; values: RuleEdits }): Promise<Refused | RulesSaved> {
  const viewer = await requireOwner();
  const read = readEdits(input?.values);
  if ("problem" in read) return fail(read.problem, read.field);
  const keys = (Object.keys(read.edits) as RuleKey[]).filter((k) => RULE_KEYS.includes(k));
  const was = new Date(typeof input.was === "string" ? input.was : "");
  if (Number.isNaN(was.getTime())) return fail("This page is out of date. Reload it and try again.");

  // Every rule but the name needs a month it applies from: the first open one or later, never a confirmed one.
  let month: Date | null = null;
  if (keys.some((k) => k !== "name")) {
    month = typeof input.month === "string" ? parseIsoDay(input.month) : null;
    const [firstOpen, confirmed] = await Promise.all([
      loadFirstOpenMonth(),
      db.payRun.findMany({ where: { confirmedAt: { not: null } }, select: { month: true } }),
    ]);
    const offered = monthChoices(firstOpen, confirmed.map((r) => r.month));
    if (!month || !offered.some((m) => m.getTime() === month!.getTime())) {
      const settled = month && confirmed.some((r) => monthOf(r.month).getTime() === monthOf(month!).getTime());
      return fail(settled ? settledWords(month!, "its rules stay as they are.") : `Pick a month from ${monthWords(firstOpen)} on.`, "month");
    }
  }

  const outcome = await db.$transaction(async (tx) => {
    // One save at a time, so two owners can't both pass the check below.
    await tx.$queryRaw`SELECT "id" FROM "AgencySettings" WHERE "id" = 1 FOR UPDATE`;
    const clash = await tx.settingChange.findFirst({
      where: { key: { in: keys }, createdAt: { gt: was } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true, createdBy: { select: { id: true, name: true } } },
    });
    if (clash) {
      const by = clash.createdBy?.id === viewer.id ? "You" : (clash.createdBy?.name ?? "Someone");
      return { ok: false as const, problem: "Someone changed these first.", conflict: { by, at: clash.createdAt.toISOString() } };
    }

    const log = await tx.settingChange.findMany({
      where: { key: { notIn: ["holidayAdded", "holidayRemoved"] } },
      select: { key: true, newValue: true, effectiveMonth: true, createdAt: true },
    });
    const { writes, rules } = planRuleChanges(log, read.edits, month);
    const settings = await tx.agencySettings.findUnique({ where: { id: 1 }, select: { updatedAt: true } });
    const latest = log.reduce((max, e) => (e.createdAt > max ? e.createdAt : max), settings?.updatedAt ?? new Date(0));
    let savedAt = latest;

    // A save that changes nothing writes nothing.
    if (writes.length) {
      savedAt = new Date(Math.max(Date.now(), latest.getTime() + 1));
      await tx.settingChange.createMany({
        data: writes.map((w) => ({ ...w, createdById: viewer.id, createdAt: savedAt })),
      });
      const row = { ...rules, updatedAt: savedAt, updatedById: viewer.id };
      await tx.agencySettings.upsert({ where: { id: 1 }, update: row, create: { id: 1, ...row } });
    }
    const values = Object.fromEntries(RULE_KEYS.map((k) => [k, writeRule(k, rules[k])])) as Record<RuleKey, string>;
    return { ok: true as const, values, was: savedAt.toISOString() };
  });

  refresh();
  return outcome;
}

/** Add a day off for everyone. Not in a month whose pay is settled. */
export async function addHoliday(input: { date: string; name: string }): Promise<SaveOutcome> {
  const viewer = await requireOwner();
  const today = agencyToday();
  const read = readHolidayInput(input ?? {}, today);
  if ("problem" in read) return fail(read.problem, read.field);
  const { date, name } = read;
  const month = monthOf(date);

  const run = await db.payRun.findUnique({ where: { month }, select: { confirmedAt: true } });
  if (run?.confirmedAt) return fail(settledWords(month, "its holidays stay as they are."), "date");

  try {
    await db.$transaction([
      db.holiday.create({ data: { date, name, createdById: viewer.id } }),
      db.settingChange.create({
        data: { key: "holidayAdded", oldValue: null, newValue: holidayText(date, name), effectiveMonth: month, createdById: viewer.id },
      }),
    ]);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const taken = await db.holiday.findUnique({ where: { date }, select: { name: true } });
      refresh();
      return fail(`${formatDayMonthYear(date, today)} is already a holiday${taken ? `: ${taken.name}` : ""}.`, "date");
    }
    throw error;
  }
  refresh();
  return { ok: true };
}

/** Take a holiday off the list. The log keeps it. Not in a month whose pay is settled. */
export async function removeHoliday(input: { id: string }): Promise<SaveOutcome> {
  const viewer = await requireOwner();
  const id = typeof input?.id === "string" ? input.id : "";
  const holiday = await db.holiday.findUnique({ where: { id }, select: { date: true, name: true } });
  if (!holiday) {
    refresh();
    return fail("That holiday was already taken off.");
  }
  const month = monthOf(holiday.date);
  const run = await db.payRun.findUnique({ where: { month }, select: { confirmedAt: true } });
  if (run?.confirmedAt) return fail(settledWords(month, `${holiday.name} stays a holiday.`));

  const removed = await db.$transaction(async (tx) => {
    const { count } = await tx.holiday.deleteMany({ where: { id } });
    if (count === 0) return false;
    await tx.settingChange.create({
      data: { key: "holidayRemoved", oldValue: holidayText(holiday.date, holiday.name), newValue: null, effectiveMonth: month, createdById: viewer.id },
    });
    return true;
  });
  refresh();
  return removed ? { ok: true } : fail("That holiday was already taken off.");
}
