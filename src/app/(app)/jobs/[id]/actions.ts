"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { FileKind, PaymentMethod, Stage, type JobField } from "@/generated/prisma/enums";
import { idList } from "@/lib/changes";
import { agencyToday, parseIsoDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { guessKind, parseLink } from "@/lib/files";
import { deadlineText, parseDeadline, parseRupees, parseTitle } from "@/lib/jobFields";
import { canMove } from "@/lib/stages";
import { getViewer } from "@/lib/viewer";

// Every action checks who is asking on the server, whatever the page showed.
// Every change to a job writes its history in the same transaction: a
// StageEvent for a stage move, a JobChange for anything else.

export type ActionResult = { ok: true } | { ok: false; reason: string } | null;

const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const oneOf = <T extends string>(values: Record<string, T>, raw: string): T | null =>
  (Object.values(values) as string[]).includes(raw) ? (raw as T) : null;
const fail = (reason: string): ActionResult => ({ ok: false, reason });
const GONE = "This job isn't here any more.";
const RACED = "Someone changed this a moment ago. This is what it says now.";

/**
 * A job shows up on Home, its own page, its client's page, Clients, Files and
 * Office (money). Refresh them all: they read the same rows.
 */
function changed(_jobId: string): ActionResult {
  revalidatePath("/", "layout");
  return { ok: true };
}

type Tx = Prisma.TransactionClient;
type Change = { field: JobField; from: string | null; to: string | null };

/** The history entry for one change. Call it in the same transaction as the change. */
const logChange = (tx: Tx, jobId: string, byId: string, change: Change) =>
  tx.jobChange.create({ data: { jobId, byId, ...change } });

/** Why an edit didn't happen, or that it did. */
type Outcome = "done" | "same" | "gone" | "raced";

function settle(jobId: string, outcome: Outcome): ActionResult {
  if (outcome === "gone") return fail(GONE);
  if (outcome === "raced") {
    changed(jobId);
    return fail(RACED);
  }
  return changed(jobId);
}

/** A job's own text, date and number fields, and how each is kept in the history. */
type Editable = {
  title: string;
  deadline: Date | null;
  agreedAmount: number;
  brief: string;
};
const AS_TEXT: { [K in keyof Editable]: { field: JobField; text: (value: Editable[K]) => string | null } } = {
  title: { field: "title", text: (v) => v },
  deadline: { field: "deadline", text: deadlineText },
  agreedAmount: { field: "amount", text: (v) => String(v) },
  brief: { field: "brief", text: (v) => v || null },
};

/**
 * What the form showed when it opened, as the history writes it ("" for
 * none). Every edit form sends it as `was`.
 */
const wasIn = (form: FormData) => (form.has("was") ? field(form, "was") : undefined);

/**
 * Change one of a job's own fields and write its history entry. If someone
 * changed the field since the form opened (`was`), or a moment ago, say so
 * and show theirs instead of writing over it.
 */
async function editJob<K extends keyof Editable>(
  jobId: string,
  byId: string,
  key: K,
  next: Editable[K],
  was: string | undefined,
): Promise<ActionResult> {
  const { field: historyField, text } = AS_TEXT[key];
  const outcome = await db.$transaction(async (tx): Promise<Outcome> => {
    const job = await tx.job.findUnique({ where: { id: jobId }, select: { [key]: true } as Record<K, true> });
    if (!job) return "gone";
    const current = (job as unknown as Editable)[key];
    const before = text(current);
    const after = text(next);
    if (before === after) return "same";
    if (was !== undefined && (before ?? "").trim() !== was) return "raced";
    const { count } = await tx.job.updateMany({
      where: { id: jobId, [key]: current } as Prisma.JobWhereInput,
      data: { [key]: next } as Prisma.JobUpdateManyMutationInput,
    });
    if (count === 0) return "raced";
    await logChange(tx, jobId, byId, { field: historyField, from: before, to: after });
    return "done";
  });
  return settle(jobId, outcome);
}

/** The one next action. Never changes the stage without writing a StageEvent. */
export async function moveStage(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  const jobId = field(form, "jobId");
  const from = oneOf(Stage, field(form, "from"));
  const to = oneOf(Stage, field(form, "to"));
  if (!from || !to || !canMove(from, to)) return fail("That move isn't possible from here.");

  const job = await db.job.findUnique({ where: { id: jobId }, select: { stage: true, parkedAt: true } });
  if (!job) return fail(GONE);
  if (job.parkedAt) return fail("It's parked. Take it off hold first.");

  // Compare and set: if someone moved it a moment ago, don't move it twice.
  const moved = await db.$transaction(async (tx) => {
    const { count } = await tx.job.updateMany({ where: { id: jobId, stage: from, parkedAt: null }, data: { stage: to } });
    if (count === 0) return false;
    await tx.stageEvent.create({ data: { jobId, from, to, byId: viewer.id } });
    return true;
  });
  if (!moved) {
    changed(jobId);
    return fail("Someone moved this job a moment ago. This is where it is now.");
  }
  return changed(jobId);
}

export async function renameJob(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  const title = parseTitle(field(form, "title"));
  if (!title.ok) return fail(title.reason);
  return editJob(field(form, "jobId"), viewer.id, "title", title.value, wasIn(form));
}

/** A new date, or none ("No deadline"). */
export async function changeDeadline(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  const deadline = field(form, "clear") === "1" ? ({ ok: true, value: null } as const) : parseDeadline(field(form, "deadline"));
  if (!deadline.ok) return fail(deadline.reason);
  return editJob(field(form, "jobId"), viewer.id, "deadline", deadline.value, wasIn(form));
}

/** Owner only, checked here and not just hidden. */
export async function changeAgreedAmount(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.role !== "owner") return fail("Only the owner changes the agreed amount.");
  const amount = parseRupees(field(form, "amount"));
  if (!amount.ok) return fail(amount.reason);
  return editJob(field(form, "jobId"), viewer.id, "agreedAmount", amount.value, wasIn(form));
}

export async function saveBrief(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  const brief = field(form, "brief");
  if (brief.length > 4000) return fail("Keep the brief under 4,000 characters. Long documents go in Files.");
  return editJob(field(form, "jobId"), viewer.id, "brief", brief, wasIn(form));
}

/** Only one Final per job: the database refuses a second, so swap in one transaction. */
export async function makeFinal(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  const jobId = field(form, "jobId");
  const fileId = field(form, "fileId");
  const file = await db.file.findFirst({ where: { id: fileId, jobId }, select: { id: true } });
  if (!file) return fail("That file isn't on this job any more.");
  try {
    const outcome = await db.$transaction(async (tx): Promise<Outcome> => {
      const was = await tx.file.findFirst({ where: { jobId, isFinal: true }, select: { id: true } });
      if (was?.id === fileId) return "same";
      await tx.file.updateMany({ where: { jobId, isFinal: true }, data: { isFinal: false } });
      await tx.file.update({ where: { id: fileId }, data: { isFinal: true } });
      await logChange(tx, jobId, viewer.id, { field: "final", from: was?.id ?? null, to: fileId });
      return "done";
    });
    return settle(jobId, outcome);
  } catch {
    return fail("Someone else picked a Final just now. Try again.");
  }
}

/** A pasted Drive, Figma or other link. Uploads come later. */
export async function addFileLink(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  const jobId = field(form, "jobId");
  const url = parseLink(field(form, "link"));
  const name = field(form, "name").replace(/\s+/g, " ");
  if (!url) return fail("Paste the whole link, starting with https://");
  if (!name) return fail("Give it a name people will recognise.");
  if (name.length > 200) return fail("That name is too long.");
  const kind = oneOf(FileKind, field(form, "kind")) ?? guessKind(name, url);

  const job = await db.job.findUnique({ where: { id: jobId }, select: { id: true } });
  if (!job) return fail(GONE);
  await db.$transaction(async (tx) => {
    const file = await tx.file.create({ data: { jobId, name, kind, url, addedById: viewer.id } });
    await logChange(tx, jobId, viewer.id, { field: "file", from: null, to: file.id });
  });
  return changed(jobId);
}

/** One lead, any number of helpers. The lead is never also a helper. */
export async function savePeople(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  const jobId = field(form, "jobId");
  const leadId = field(form, "leadId");
  const helperIds = [...new Set(form.getAll("helpers").map(String))].filter((id) => id !== leadId);

  const people = await db.person.findMany({ where: { id: { in: [leadId, ...helperIds] }, active: true }, select: { id: true } });
  const known = new Set(people.map((p) => p.id));
  if (!known.has(leadId)) return fail("Pick someone to lead it.");
  if (helperIds.some((id) => !known.has(id))) return fail("Someone on that list has left. Refresh and try again.");

  const outcome = await db.$transaction(async (tx): Promise<Outcome> => {
    const job = await tx.job.findUnique({ where: { id: jobId }, select: { leadId: true, helpers: { select: { personId: true } } } });
    if (!job) return "gone";
    const helpersBefore = idList(job.helpers.map((h) => h.personId));
    const helpersAfter = idList(helperIds);
    if (job.leadId === leadId && helpersBefore === helpersAfter) return "same";

    await tx.job.update({ where: { id: jobId }, data: { leadId } });
    await tx.jobHelper.deleteMany({ where: { jobId, personId: { notIn: helperIds } } });
    await tx.jobHelper.createMany({ data: helperIds.map((personId) => ({ jobId, personId })), skipDuplicates: true });
    if (job.leadId !== leadId) await logChange(tx, jobId, viewer.id, { field: "lead", from: job.leadId, to: leadId });
    if (helpersBefore !== helpersAfter) {
      await logChange(tx, jobId, viewer.id, { field: "helpers", from: helpersBefore, to: helpersAfter });
    }
    return "done";
  });
  return settle(jobId, outcome);
}

/** Parking takes a job out of everyone's rows without changing its stage. */
export async function setParked(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  const jobId = field(form, "jobId");
  const park = field(form, "park") === "1";
  const outcome = await db.$transaction(async (tx): Promise<Outcome | "done-job"> => {
    const job = await tx.job.findUnique({ where: { id: jobId }, select: { stage: true, parkedAt: true } });
    if (!job) return "gone";
    if (park && job.stage === "done") return "done-job";
    if (park === !!job.parkedAt) return "same";
    const parkedAt = park ? new Date() : null;
    const { count } = await tx.job.updateMany({ where: { id: jobId, parkedAt: job.parkedAt }, data: { parkedAt } });
    if (count === 0) return "raced";
    await logChange(tx, jobId, viewer.id, {
      field: "parked",
      from: job.parkedAt?.toISOString() ?? null,
      to: parkedAt?.toISOString() ?? null,
    });
    return "done";
  });
  if (outcome === "done-job") return fail("A Done job doesn't need parking.");
  return settle(jobId, outcome);
}

/** Owner only, checked here and not just hidden: amount, date and mode. */
export async function recordPayment(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.role !== "owner") return fail("Only the owner records payments.");

  const jobId = field(form, "jobId");
  const amount = parseRupees(field(form, "amount"));
  const method = oneOf(PaymentMethod, field(form, "method"));
  const date = parseIsoDay(field(form, "date"));
  const note = field(form, "note").slice(0, 200);

  if (!amount.ok) return fail(amount.reason);
  if (amount.value <= 0) return fail("Write the amount in whole rupees.");
  if (!method) return fail("Pick how it was paid.");
  if (!date) return fail("Pick the date it came in.");
  if (date > agencyToday()) return fail("That date hasn't happened yet.");

  const job = await db.job.findUnique({ where: { id: jobId }, select: { clientId: true } });
  if (!job) return fail(GONE);
  await db.$transaction(async (tx) => {
    await tx.payment.create({ data: { jobId, clientId: job.clientId, amount: amount.value, method, date, note } });
    await logChange(tx, jobId, viewer.id, { field: "payment", from: null, to: String(amount.value) });
  });
  return changed(jobId);
}
