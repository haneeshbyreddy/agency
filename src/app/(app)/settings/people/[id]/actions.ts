"use server";

import { revalidatePath } from "next/cache";
import type { Role } from "@/generated/prisma/enums";
import { agencyToday, parseIsoDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { normalizeEmail } from "@/lib/email";
import { addressTaken, changeEmail, changeRole, closeLogin, reopenLogin, updateProfile } from "@/lib/identity";
import { addLeaveAdjustment, addSalaryChange, parseAdjustDays, parseAdjustReason, parseSalary, parseStartMonth, type Outcome } from "@/lib/person";
import { loadFirstOpenMonth } from "@/lib/rules";
import { requireOwner, type Viewer } from "@/lib/viewer";

// Owner only, every one: requireOwner() refuses anyone else before anything
// is read. Each answers in the shape useSave reads: ok, a problem in words
// (with the field it is about), or who changed it first.

/** `updatedAt`: the person's new stamp, for the profile form's next `was`, when something about them was written. */
export type Answer =
  | { ok: true; updatedAt?: string }
  | { ok: false; problem: string; field?: string; conflict?: { by: string; at: string }; updatedAt?: string };

const refuse = (problem: string, field?: string): Answer => ({ ok: false, problem, field });

/** "You" when it was you in another tab; "Someone" when the app did it. */
const byWords = (by: string | null, viewer: Viewer) => (by === null ? "Someone" : by === viewer.name ? "You" : by);

function answer(viewer: Viewer, outcome: Outcome | { ok: false; problem: string; field?: string; conflict?: { by: string | null; at: string } }): Answer {
  if (outcome.ok) return { ok: true };
  if ("conflict" in outcome && outcome.conflict) return { ok: false, problem: outcome.problem, conflict: { by: byWords(outcome.conflict.by, viewer), at: outcome.conflict.at } };
  return refuse(outcome.problem, "field" in outcome ? outcome.field : undefined);
}

const stampOf = async (id: string) => (await db.person.findUnique({ where: { id }, select: { updatedAt: true } }))?.updatedAt.toISOString();

/** Names show on Home, every job, Clients and Office; pay and leave on Office and People. */
const refresh = () => revalidatePath("/", "layout");

// ── Profile ──────────────────────────────────────────────

export type ProfileValues = { fullName: string; name: string; title: string; email: string; joinedOn: string; phone: string };

const TITLE_MAX = 60;

/**
 * Who they are to the team, and the Google address they sign in with. `was`
 * is their updatedAt when the form opened: if anyone saved since, nothing is
 * written and the page offers theirs. A new address goes last, through
 * changeEmail: it ends every session they have.
 */
export async function saveProfile(personId: string, values: ProfileValues, was: string): Promise<Answer> {
  const viewer = await requireOwner();
  const joinedOn = parseIsoDay(String(values.joinedOn ?? ""));
  if (!joinedOn || joinedOn.getUTCFullYear() < 1990 || joinedOn.getUTCFullYear() > 2099) return refuse("Pick the day they joined from the calendar.", "joinedOn");
  const title = String(values.title ?? "").replace(/\s+/g, " ").trim();
  if (title.length > TITLE_MAX) return refuse(`Keep the title under ${TITLE_MAX} characters.`, "title");
  const email = normalizeEmail(String(values.email ?? ""));
  if (!email) return refuse("That doesn't look like an email address.", "email");

  const current = await db.person.findUnique({ where: { id: personId }, select: { email: true, updatedAt: true, updatedBy: { select: { name: true } } } });
  if (!current) return refuse("That person isn't on the list.");
  if (current.updatedAt.toISOString() !== was) {
    return { ok: false, problem: "Someone else changed this since you opened it.", conflict: { by: byWords(current.updatedBy?.name ?? null, viewer), at: current.updatedAt.toISOString() } };
  }
  const newAddress = email !== current.email;
  if (newAddress) {
    // Asked first, so a taken address refuses the whole save and nothing is half written.
    const taken = await addressTaken(db, email, personId);
    if (taken) return refuse(taken, "email");
  }

  const saved = await updateProfile(
    viewer,
    personId,
    { fullName: String(values.fullName ?? ""), name: String(values.name ?? ""), title, phone: String(values.phone ?? ""), joinedOn },
    was,
  );
  if (!saved.ok) return answer(viewer, saved);
  if (newAddress) {
    const moved = await changeEmail(viewer, personId, email);
    // Taken in the moment since the check above: the rest is saved, the address isn't.
    if (!moved.ok) {
      refresh();
      return { ok: false, problem: moved.problem, field: "email", updatedAt: await stampOf(personId) };
    }
  }
  refresh();
  return { ok: true, updatedAt: await stampOf(personId) };
}

/** "Show the latest": the profile as it is now. */
export async function latestProfile(personId: string): Promise<(ProfileValues & { updatedAt: string }) | null> {
  await requireOwner();
  const p = await db.person.findUnique({
    where: { id: personId },
    select: { fullName: true, name: true, title: true, email: true, joinedOn: true, phone: true, updatedAt: true },
  });
  if (!p) return null;
  return {
    fullName: p.fullName || p.name,
    name: p.name,
    title: p.title,
    email: p.email ?? "",
    joinedOn: p.joinedOn.toISOString().slice(0, 10),
    phone: p.phone,
    updatedAt: p.updatedAt.toISOString(),
  };
}

// ── What they can see ────────────────────────────────────

export async function saveRole(personId: string, role: Role): Promise<Answer> {
  const viewer = await requireOwner();
  if (role !== "owner" && role !== "staff") return refuse("Pick Staff or Owner.", "role");
  const outcome = await changeRole(viewer, personId, role);
  if (!outcome.ok) return refuse(outcome.problem, outcome.field);
  refresh();
  return { ok: true, updatedAt: await stampOf(personId) };
}

// ── Pay ──────────────────────────────────────────────────

/** A new monthly salary from a month on. `was` is their newest salary change when the form opened. */
export async function saveSalary(personId: string, input: { amount: string; month: string }, was: string): Promise<Answer> {
  const viewer = await requireOwner();
  const amount = parseSalary(String(input.amount ?? ""));
  if (!amount.ok) return refuse(amount.reason, "amount");
  const month = parseStartMonth(String(input.month ?? ""), await loadFirstOpenMonth());
  if (!month.ok) return refuse(month.reason, "month");
  const outcome = await addSalaryChange(db, viewer, personId, { amount: amount.value, month: month.value }, String(was ?? ""));
  if (outcome.ok) refresh();
  return answer(viewer, outcome);
}

// ── Paid leave ───────────────────────────────────────────

/** Days added or taken away for this year, with why. `was` is this year's newest adjustment when the form opened. */
export async function saveLeaveAdjustment(personId: string, input: { direction: "add" | "take"; days: string; reason: string }, was: string): Promise<Answer> {
  const viewer = await requireOwner();
  const days = parseAdjustDays(String(input.days ?? ""), input.direction === "take" ? "take" : "add");
  if (!days.ok) return refuse(days.reason, "days");
  const reason = parseAdjustReason(String(input.reason ?? ""));
  if (!reason.ok) return refuse(reason.reason, "reason");
  const year = agencyToday().getUTCFullYear();
  const outcome = await addLeaveAdjustment(db, viewer, personId, { days: days.value, reason: reason.value, year }, String(was ?? ""));
  if (outcome.ok) refresh();
  return answer(viewer, outcome);
}

// ── Closing and reopening the login ──────────────────────

export async function closePersonLogin(personId: string, input: { handovers: Record<string, string>; lastWorkingDay: string }): Promise<Answer> {
  const viewer = await requireOwner();
  const lastWorkingDay = parseIsoDay(String(input.lastWorkingDay ?? ""));
  if (!lastWorkingDay) return refuse("Pick their last working day from the calendar.", "lastWorkingDay");
  const handovers: Record<string, string> = {};
  for (const [job, to] of Object.entries(input.handovers ?? {})) if (typeof to === "string" && to) handovers[String(job)] = to;
  const outcome = await closeLogin(viewer, personId, { handovers, lastWorkingDay });
  if (!outcome.ok) return refuse(outcome.problem, outcome.field);
  refresh();
  return { ok: true, updatedAt: await stampOf(personId) };
}

export async function reopenPersonLogin(personId: string): Promise<Answer> {
  const viewer = await requireOwner();
  const outcome = await reopenLogin(viewer, personId);
  if (!outcome.ok) return refuse(outcome.problem, outcome.field);
  refresh();
  return { ok: true, updatedAt: await stampOf(personId) };
}
