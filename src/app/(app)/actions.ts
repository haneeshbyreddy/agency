"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { agencyToday, formatClock, formatDayRange } from "@/lib/dates";
import { overlaps, parseLeaveDates, REASON_MAX } from "@/lib/leave";
import { requireUser } from "@/lib/viewer";
import type { ActionResult } from "./jobs/[id]/actions";

export type MarkInResult = { ok: true; at: string } | { ok: false; reason: string };

/** Mark the signed-in person in for today. Safe to press twice. */
export async function markIn(): Promise<MarkInResult> {
  const viewer = await requireUser();
  const today = agencyToday();
  const key = { personId_date: { personId: viewer.id, date: today } };

  const [existing, leave] = await Promise.all([
    db.attendance.findUnique({ where: key }),
    db.leaveRequest.findFirst({ where: { personId: viewer.id, status: "approved", from: { lte: today }, to: { gte: today } } }),
  ]);
  if (leave || existing?.status === "leave") return { ok: false, reason: "You're on leave today." };
  if (existing?.markedAt && (existing.status === "in" || existing.status === "half")) {
    return { ok: true, at: formatClock(existing.markedAt) };
  }

  const now = new Date();
  await db.attendance.upsert({
    where: key,
    create: { personId: viewer.id, date: today, status: "in", markedAt: now },
    update: { status: "in", markedAt: now },
  });
  revalidatePath("/");
  return { ok: true, at: formatClock(now) };
}

/**
 * Ask the owner for days off. It waits on Office until the owner answers;
 * approved leave shows on Home as "On leave today" and fills the attendance
 * grid. Only the dates and a short reason: nothing a report needs.
 */
export async function askForLeave(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await requireUser();
  if (viewer.role === "owner") return { ok: false, reason: "You're the owner: just take the days." };
  const dates = parseLeaveDates(String(form.get("from") ?? ""), String(form.get("to") ?? ""), agencyToday());
  if (!dates.ok) return { ok: false, reason: dates.reason };
  const reason = String(form.get("reason") ?? "").trim().replace(/\s+/g, " ").slice(0, REASON_MAX);

  const mine = await db.leaveRequest.findMany({
    where: { personId: viewer.id, status: { in: ["pending", "approved"] }, to: { gte: dates.from } },
    select: { from: true, to: true, status: true },
  });
  const clash = mine.find((l) => overlaps(l, dates));
  if (clash) {
    const when = formatDayRange(clash.from, clash.to);
    return { ok: false, reason: clash.status === "approved" ? `You're already off ${when}.` : `You've already asked for ${when}.` };
  }

  await db.leaveRequest.create({ data: { personId: viewer.id, from: dates.from, to: dates.to, reason } });
  revalidatePath("/", "layout");
  return { ok: true };
}
