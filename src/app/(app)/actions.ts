"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { agencyToday, formatClock } from "@/lib/dates";
import { getViewer } from "@/lib/viewer";

export type MarkInResult = { ok: true; at: string } | { ok: false; reason: string };

/** Mark the signed-in person in for today. Safe to press twice. */
export async function markIn(): Promise<MarkInResult> {
  const viewer = await getViewer();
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
