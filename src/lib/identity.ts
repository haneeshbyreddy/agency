import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import { agencyToday, isoDay } from "./dates";
import { db } from "./db";
import { normalizeEmail } from "./email";
import { monthOf } from "./history";
import { closeProblem, initialsOf, MOVING_STAGES, roleProblem } from "./identityRules";
import { loadFirstOpenMonth } from "./rules";
import type { Viewer } from "./viewer";

// Changes to who is on the list: invite, role, address, close and reopen, and
// a person's profile. Every one runs in a transaction that also writes its
// history (PersonChange, JobChange), and anything that could leave the agency
// without an owner takes the same lock first and counts.
//
// Callers check who may do it (requireOwner, or "it's you"); these check what
// may be done.

export type Outcome<T = undefined> = { ok: true; value: T } | { ok: false; problem: string; field?: string };

const ok = <T>(value: T): Outcome<T> => ({ ok: true, value });
const no = (problem: string, field?: string): Outcome<never> => ({ ok: false, problem, field });

type Tx = Prisma.TransactionClient;

/** One owner-affecting change at a time, across every server: then counting owners can't race. */
const OWNERS_LOCK = 7_310_001;
const lockOwners = (tx: Tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(${OWNERS_LOCK})`;
const countActiveOwners = (tx: Tx) => tx.person.count({ where: { role: "owner", status: "active" } });

/** Who already has this address: "Karthik already signs in with this address." */
export async function addressTaken(tx: Tx | typeof db, email: string, except?: string): Promise<string | null> {
  const holder = await tx.person.findFirst({ where: { email, id: except ? { not: except } : undefined }, select: { name: true, status: true } });
  if (!holder) return null;
  return holder.status === "closed"
    ? `${holder.name}'s closed login uses this address. Reopen it instead.`
    : `${holder.name} already signs in with this address.`;
}

// ── Invite ────────────────────────────────────────────────

export type InviteInput = {
  fullName: string;
  /** The name on chips; the first word of the full name if left out. */
  name?: string;
  title: string;
  email: string;
  joinedOn: Date;
  /** Whole rupees a month, or null: not on the pay run. */
  salary: number | null;
  role: Role;
};

/** Adds someone to the list, as invited. Their salary (if any) starts the month they join, or the first open month. */
export async function invitePerson(by: Viewer, input: InviteInput): Promise<Outcome<{ id: string; name: string; email: string }>> {
  const fullName = input.fullName.trim().replace(/\s+/g, " ");
  if (!fullName) return no("Write their name.", "fullName");
  const email = normalizeEmail(input.email);
  if (!email) return no("That doesn't look like an email address.", "email");
  if (input.salary !== null && (!Number.isInteger(input.salary) || input.salary < 0)) return no("Write the salary in whole rupees.", "salary");
  const name = (input.name?.trim() || fullName.split(" ")[0]).slice(0, 40);
  const firstOpen = await loadFirstOpenMonth();
  const startMonth = monthOf(input.joinedOn) > firstOpen ? monthOf(input.joinedOn) : firstOpen;

  try {
    return await db.$transaction(async (tx) => {
      const taken = await addressTaken(tx, email);
      if (taken) return no(taken, "email");
      const now = new Date();
      const person = await tx.person.create({
        data: {
          name,
          fullName,
          initials: initialsOf(fullName),
          title: input.title.trim(),
          email,
          role: input.role,
          status: "invited",
          joinedOn: input.joinedOn,
          invitedAt: now,
          invitedById: by.id,
          updatedById: by.id,
        },
        select: { id: true, name: true },
      });
      await tx.personChange.create({ data: { personId: person.id, field: "invited", to: email, at: now, byId: by.id } });
      if (input.salary) {
        await tx.salaryChange.create({
          data: { personId: person.id, monthlyAmount: input.salary, effectiveMonth: startMonth, note: "When they joined", createdById: by.id, createdAt: now },
        });
      }
      return ok({ id: person.id, name: person.name, email });
    });
  } catch (error) {
    // Two owners adding the same address at once: the unique index says no.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return no("Someone already signs in with this address.", "email");
    throw error;
  }
}

// ── Role ──────────────────────────────────────────────────

/** Staff ↔ owner. Never leaves the agency without an active owner. Works on their next click. */
export async function changeRole(by: Viewer, personId: string, role: Role): Promise<Outcome> {
  return db.$transaction(async (tx) => {
    await lockOwners(tx);
    const person = await tx.person.findUnique({ where: { id: personId }, select: { role: true, status: true } });
    if (!person) return no("That person isn't on the list.");
    if (person.role === role) return ok(undefined);
    const problem = roleProblem({ from: person.role, to: role, status: person.status, activeOwners: await countActiveOwners(tx), isYou: by.id === personId });
    if (problem) return no(problem, "role");
    await tx.person.update({ where: { id: personId }, data: { role, updatedById: by.id } });
    await tx.personChange.create({ data: { personId, field: "role", from: person.role, to: role, byId: by.id } });
    return ok(undefined);
  });
}

// ── Address ───────────────────────────────────────────────

/** A new Google address. The old one stops working at once: their sessions end and their Google link goes. */
export async function changeEmail(by: Viewer, personId: string, text: string): Promise<Outcome<{ email: string }>> {
  const email = normalizeEmail(text);
  if (!email) return no("That doesn't look like an email address.", "email");
  try {
    return await db.$transaction(async (tx) => {
      const person = await tx.person.findUnique({ where: { id: personId }, select: { email: true } });
      if (!person) return no("That person isn't on the list.");
      if (person.email === email) return ok({ email });
      const taken = await addressTaken(tx, email, personId);
      if (taken) return no(taken, "email");
      await tx.person.update({ where: { id: personId }, data: { email, googleSub: null, updatedById: by.id } });
      await tx.session.deleteMany({ where: { personId } });
      await tx.personChange.create({ data: { personId, field: "email", from: person.email, to: email, byId: by.id } });
      return ok({ email });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return no("Someone already signs in with this address.", "email");
    throw error;
  }
}

// ── Profile ───────────────────────────────────────────────

export type ProfileInput = Partial<{ fullName: string; name: string; title: string; phone: string; joinedOn: Date; avatarMode: "initials" | "google" }>;

/**
 * Who someone is to the team. `was` is the person's updatedAt when the form
 * opened: if anyone saved over it since, nothing is written and the caller
 * shows theirs ("Haneesh changed this a minute ago").
 */
export async function updateProfile(
  by: Viewer,
  personId: string,
  input: ProfileInput,
  was: string,
): Promise<Outcome<{ updatedAt: string }> | { ok: false; problem: string; conflict: { by: string | null; at: string } }> {
  const fullName = input.fullName?.trim().replace(/\s+/g, " ");
  const name = input.name?.trim();
  if (fullName !== undefined && !fullName) return no("Write a name.", "fullName");
  if (name !== undefined && !name) return no("Write the name the team knows them by.", "name");
  if (name !== undefined && name.length > 40) return no("Keep the name on chips under 40 letters.", "name");
  const phone = input.phone?.trim();
  if (phone && !/^[+\d][\d\s-]{5,19}$/.test(phone)) return no("Write the number with digits, spaces or a +.", "phone");

  return db.$transaction(async (tx) => {
    const person = await tx.person.findUnique({
      where: { id: personId },
      select: { fullName: true, name: true, title: true, phone: true, joinedOn: true, avatarMode: true, updatedAt: true, updatedBy: { select: { name: true } } },
    });
    if (!person) return no("That person isn't on the list.");
    if (person.updatedAt.toISOString() !== was) {
      return { ok: false as const, problem: "Someone else changed this since you opened it.", conflict: { by: person.updatedBy?.name ?? null, at: person.updatedAt.toISOString() } };
    }
    const changes: { field: "fullName" | "name" | "title" | "phone" | "joinedOn"; from: string | null; to: string | null }[] = [];
    const data: Prisma.PersonUpdateInput = {};
    if (fullName !== undefined && fullName !== person.fullName) {
      data.fullName = fullName;
      data.initials = initialsOf(fullName);
      changes.push({ field: "fullName", from: person.fullName, to: fullName });
    }
    if (name !== undefined && name !== person.name) {
      data.name = name;
      changes.push({ field: "name", from: person.name, to: name });
    }
    if (input.title !== undefined && input.title.trim() !== person.title) {
      data.title = input.title.trim();
      changes.push({ field: "title", from: person.title, to: input.title.trim() });
    }
    if (phone !== undefined && phone !== person.phone) {
      data.phone = phone;
      changes.push({ field: "phone", from: null, to: null });
    }
    if (input.joinedOn && isoDay(input.joinedOn) !== isoDay(person.joinedOn)) {
      data.joinedOn = input.joinedOn;
      changes.push({ field: "joinedOn", from: isoDay(person.joinedOn), to: isoDay(input.joinedOn) });
    }
    if (input.avatarMode && input.avatarMode !== person.avatarMode) data.avatarMode = input.avatarMode;
    // An edit that changes nothing writes nothing.
    if (Object.keys(data).length === 0) return ok({ updatedAt: person.updatedAt.toISOString() });
    const saved = await tx.person.update({ where: { id: personId }, data: { ...data, updatedBy: { connect: { id: by.id } } }, select: { updatedAt: true } });
    if (changes.length) await tx.personChange.createMany({ data: changes.map((c) => ({ personId, ...c, byId: by.id, at: saved.updatedAt })) });
    return ok({ updatedAt: saved.updatedAt.toISOString() });
  });
}

// ── Closing and reopening a login ─────────────────────────

/** The moving jobs someone leads (they need a new lead first) and the ones they help on (they come off). */
export async function loadHandover(personId: string) {
  const [leads, helps, team] = await Promise.all([
    db.job.findMany({
      where: { leadId: personId, stage: { in: MOVING_STAGES }, parkedAt: null },
      orderBy: [{ deadline: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      select: { id: true, title: true, stage: true, deadline: true, client: { select: { name: true } } },
    }),
    db.job.findMany({
      where: { helpers: { some: { personId } }, stage: { in: MOVING_STAGES }, parkedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, title: true },
    }),
    db.person.findMany({ where: { status: { not: "closed" }, id: { not: personId } }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
  ]);
  return { leads, helps, team };
}

/**
 * Closes a login. Every moving job they lead must be handed to someone on
 * the team first; they come off the jobs they help on. Their sessions end at
 * once (and are cleared on their next click, which tells them why). Their
 * jobs, files, attendance and past pay stay, with their name on them.
 */
export async function closeLogin(
  by: Viewer,
  personId: string,
  input: { handovers: Record<string, string>; lastWorkingDay: Date },
): Promise<Outcome> {
  return db.$transaction(async (tx) => {
    await lockOwners(tx);
    const person = await tx.person.findUnique({ where: { id: personId }, select: { role: true, status: true, joinedOn: true } });
    if (!person) return no("That person isn't on the list.");
    const [leads, helps] = await Promise.all([
      tx.job.findMany({ where: { leadId: personId, stage: { in: MOVING_STAGES }, parkedAt: null }, select: { id: true, title: true } }),
      tx.job.findMany({
        where: { helpers: { some: { personId } }, stage: { in: MOVING_STAGES }, parkedAt: null },
        select: { id: true, helpers: { select: { personId: true }, orderBy: { personId: "asc" } } },
      }),
    ]);
    const handTo = [...new Set(Object.values(input.handovers))];
    const takers = await tx.person.findMany({ where: { id: { in: handTo }, status: { not: "closed" } }, select: { id: true } });
    const problem = closeProblem({
      isYou: by.id === personId,
      status: person.status,
      role: person.role,
      activeOwners: await countActiveOwners(tx),
      leads,
      handovers: input.handovers,
      takers: new Set(takers.map((t) => t.id).filter((id) => id !== personId)),
      lastWorkingDay: input.lastWorkingDay,
      joinedOn: person.joinedOn,
    });
    if (problem) return no(problem.problem, problem.field);

    const now = new Date();
    for (const job of leads) {
      const to = input.handovers[job.id];
      await tx.job.update({ where: { id: job.id }, data: { leadId: to } });
      // The new lead may have been helping: they lead it now instead.
      await tx.jobHelper.deleteMany({ where: { jobId: job.id, personId: to } });
      await tx.jobChange.create({ data: { jobId: job.id, field: "lead", from: personId, to, byId: by.id, at: now } });
    }
    for (const job of helps) {
      const before = job.helpers.map((h) => h.personId);
      const after = before.filter((id) => id !== personId);
      await tx.jobHelper.delete({ where: { jobId_personId: { jobId: job.id, personId } } });
      await tx.jobChange.create({ data: { jobId: job.id, field: "helpers", from: before.join(",") || null, to: after.join(",") || null, byId: by.id, at: now } });
    }
    await tx.person.update({
      where: { id: personId },
      data: { status: "closed", closedAt: now, closedById: by.id, lastWorkingDay: input.lastWorkingDay, updatedById: by.id },
    });
    // Ended now; the row goes on their next click (/signin/end), which says "This login is closed."
    await tx.session.updateMany({ where: { personId }, data: { expires: now } });
    await tx.personChange.create({ data: { personId, field: "status", from: person.status, to: "closed", byId: by.id, at: now } });
    return ok(undefined);
  });
}

/** Reopens a closed login: active again if they ever signed in, else invited. They're back on the pay run from their salary history. */
export async function reopenLogin(by: Viewer, personId: string): Promise<Outcome> {
  return db.$transaction(async (tx) => {
    const person = await tx.person.findUnique({ where: { id: personId }, select: { status: true, firstSignInAt: true } });
    if (!person) return no("That person isn't on the list.");
    if (person.status !== "closed") return ok(undefined);
    const status = person.firstSignInAt ? "active" : "invited";
    await tx.person.update({ where: { id: personId }, data: { status, closedAt: null, closedById: null, lastWorkingDay: null, updatedById: by.id } });
    await tx.personChange.create({ data: { personId, field: "status", from: "closed", to: status, byId: by.id } });
    return ok(undefined);
  });
}

// ── Signing out ───────────────────────────────────────────

/** "Sign out on every device": every session they have ends now. */
export async function endAllSessions(personId: string): Promise<void> {
  await db.session.deleteMany({ where: { personId } });
}

/** The day someone stops by default: today. */
export const defaultLastDay = () => agencyToday();
