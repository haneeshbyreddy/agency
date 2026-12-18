import "server-only";
import { tidyProfile, type OwnProfile } from "@/components/settings/me/meRules";
import { agencyToday } from "@/lib/dates";
import { db } from "@/lib/db";
import type { LeaveYear } from "@/lib/leaveBalance";
import { loadLeaveBalances, loadSalaries } from "@/lib/rules";
import type { Viewer } from "@/lib/viewer";

/** What the form opens with: the four fields, and `was` (their updatedAt) for "someone changed this since". */
export type MeForm = { profile: OwnProfile; initials: string; googleImage: string | null; was: string };

const formFields = { fullName: true, name: true, phone: true, avatarMode: true, initials: true, googleImage: true, updatedAt: true, updatedById: true } as const;

/** Someone's own profile, as the form needs it. Also what "Show the latest" brings back after a refused save. */
export async function loadMyForm(personId: string): Promise<MeForm & { updatedById: string | null }> {
  const p = await db.person.findUniqueOrThrow({ where: { id: personId }, select: formFields });
  return {
    // An older row may have no full name yet: the short name stands in, as it does in the header.
    profile: tidyProfile({ fullName: p.fullName || p.name, name: p.name, phone: p.phone, avatarMode: p.avatarMode }),
    initials: p.initials,
    googleImage: p.googleImage,
    was: p.updatedAt.toISOString(),
    updatedById: p.updatedById,
  };
}

/**
 * Everything Me shows, for the person looking and nobody else. Their salary
 * is asked for only to know whether they're on the pay run (and so have paid
 * leave to count): the amount never leaves this function.
 */
export async function loadMe(viewer: Viewer) {
  const today = agencyToday();
  const year = today.getUTCFullYear();
  const [form, account, salaries, otherOwners] = await Promise.all([
    loadMyForm(viewer.id),
    db.person.findUniqueOrThrow({ where: { id: viewer.id }, select: { email: true, role: true, title: true, joinedOn: true } }),
    loadSalaries([viewer.id], today),
    viewer.role === "owner" ? db.person.count({ where: { role: "owner", status: "active", id: { not: viewer.id } } }) : Promise.resolve(0),
  ]);
  const onPayRun = salaries.has(viewer.id);
  const leave: LeaveYear | null = onPayRun ? ((await loadLeaveBalances([viewer.id], year, today)).get(viewer.id) ?? null) : null;
  const { updatedById: _, ...rest } = form;
  return { form: rest, account: { ...account, leave }, otherOwners };
}
