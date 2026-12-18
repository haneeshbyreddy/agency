"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { isSunday, monthName, monthStart, parseMonthKey, type Mark } from "@/lib/attendance";
import { agencyToday, parseIsoDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { draftPayLines } from "@/lib/office";
import { getViewer } from "@/lib/viewer";
import type { ActionResult } from "../jobs/[id]/actions";

// Office is the owner's alone. Every action here checks that on the server,
// whatever the page showed.

const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const fail = (reason: string): ActionResult => ({ ok: false, reason });
const NOT_YOURS = "Only the owner can do that.";

/** Leave shows on Home, attendance feeds the pay run, pay is on Office: refresh them all. */
function changed(): ActionResult {
  revalidatePath("/", "layout");
  return { ok: true };
}

const locked = (month: Date) => `${monthName(month)} pay is confirmed, so ${monthName(month)}'s attendance is locked.`;

/** Approve or decline a leave request. Status only: approved leave fills the grid without copying marks. */
export async function answerLeave(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.role !== "owner") return fail(NOT_YOURS);
  const id = field(form, "id");
  const answer = field(form, "answer");
  if (answer !== "approved" && answer !== "declined") return fail("Approve it or decline it.");

  // Compare and set: answer it only if it's still waiting.
  const { count } = await db.leaveRequest.updateMany({ where: { id, status: "pending" }, data: { status: answer } });
  if (count === 0) {
    changed();
    const still = await db.leaveRequest.findUnique({ where: { id }, select: { id: true } });
    return fail(still ? "This was answered a moment ago." : "This request was withdrawn.");
  }
  return changed();
}

const MARKS: Mark[] = ["in", "half", "leave", "absent"];

/** Correct one day on the grid: In, Half day, Paid leave, Absent (unpaid), or clear it. */
export async function setAttendance(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.role !== "owner") return fail(NOT_YOURS);
  const personId = field(form, "personId");
  const date = parseIsoDay(field(form, "date"));
  const raw = field(form, "status");
  const status = MARKS.find((m) => m === raw) ?? (raw === "clear" ? "clear" : null);

  if (!date) return fail("That isn't a day on the grid.");
  if (!status) return fail("Pick what the day was.");
  if (date > agencyToday()) return fail("That day hasn't happened yet.");
  if (isSunday(date)) return fail("Sundays are off.");

  const month = monthStart(date);
  const [person, run] = await Promise.all([
    db.person.findFirst({ where: { id: personId, active: true }, select: { id: true } }),
    db.payRun.findUnique({ where: { month }, select: { confirmedAt: true } }),
  ]);
  if (!person) return fail("That person isn't on the team any more.");
  if (run?.confirmedAt) {
    changed();
    return fail(locked(month));
  }

  const key = { personId_date: { personId, date } };
  const existing = await db.attendance.findUnique({ where: key, select: { status: true } });
  if (status === "clear") {
    if (existing) await db.attendance.delete({ where: key });
    return changed();
  }
  if (existing?.status === status) return changed();
  // The time someone marked in stays theirs; a day of leave or absence has none.
  const keepsTime = status === "in" || status === "half";
  await db.attendance.upsert({
    where: key,
    create: { personId, date, status },
    update: { status, ...(keepsTime ? {} : { markedAt: null }) },
  });
  return changed();
}

/**
 * The pay run's next step. Confirm works the lines out on the server from
 * attendance as it is now and stores them, which locks the month. Mark paid is
 * one step for the whole run.
 */
export async function advancePayRun(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.role !== "owner") return fail(NOT_YOURS);
  const month = parseMonthKey(field(form, "month"));
  const step = field(form, "step");
  if (!month) return fail("That month isn't one Office knows.");
  if (month > monthStart(agencyToday())) return fail("That month hasn't started yet.");
  const name = monthName(month);
  // Confirming locks the month, so it waits until the month is over: days still to come would be locked unmarked.
  if (step === "confirm" && month.getTime() === monthStart(agencyToday()).getTime()) {
    return fail(`${name} isn't over yet. Its pay can be confirmed once it has ended.`);
  }

  if (step === "confirm") {
    const lines = await draftPayLines(month);
    if (lines.length === 0) return fail("Nobody on the team has a salary set, so there's nothing to confirm.");
    try {
      const outcome = await db.$transaction(async (tx) => {
        const run = await tx.payRun.findUnique({ where: { month }, select: { id: true, confirmedAt: true } });
        if (run?.confirmedAt) return "already";
        const data = lines.map((l) => ({ personId: l.personId, salary: l.salary, unpaidDays: l.unpaidDays, lop: l.lop, toPay: l.toPay }));
        if (run) {
          await tx.payLine.deleteMany({ where: { payRunId: run.id } });
          await tx.payRun.update({ where: { id: run.id }, data: { confirmedAt: new Date(), lines: { create: data } } });
        } else {
          await tx.payRun.create({ data: { month, confirmedAt: new Date(), lines: { create: data } } });
        }
        return "done";
      });
      if (outcome === "already") {
        changed();
        return fail(`${name} pay was confirmed a moment ago.`);
      }
    } catch (error) {
      // Two presses at once: the month is unique, so the second one lands here.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        changed();
        return fail(`${name} pay was confirmed a moment ago.`);
      }
      throw error;
    }
    return changed();
  }

  if (step === "paid") {
    const run = await db.payRun.findUnique({ where: { month }, select: { confirmedAt: true, paidAt: true } });
    if (!run?.confirmedAt) return fail(`Confirm ${name} pay first.`);
    if (run.paidAt) return changed();
    await db.payRun.updateMany({ where: { month, paidAt: null }, data: { paidAt: new Date() } });
    return changed();
  }

  return fail("That step isn't one the pay run has.");
}
