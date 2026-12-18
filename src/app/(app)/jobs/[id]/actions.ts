"use server";

import { revalidatePath } from "next/cache";
import { FileKind, PaymentMethod, Stage } from "@/generated/prisma/enums";
import { agencyToday } from "@/lib/dates";
import { db } from "@/lib/db";
import { guessKind, parseLink } from "@/lib/files";
import { canMove } from "@/lib/stages";
import { getViewer } from "@/lib/viewer";

// Every action checks who is asking on the server, whatever the page showed.

export type ActionResult = { ok: true } | { ok: false; reason: string } | null;

const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const oneOf = <T extends string>(values: Record<string, T>, raw: string): T | null =>
  (Object.values(values) as string[]).includes(raw) ? (raw as T) : null;
const fail = (reason: string): ActionResult => ({ ok: false, reason });
const GONE = "This job isn't here any more.";

/** The job's page and Home both show what changed. */
function changed(jobId: string): ActionResult {
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/");
  return { ok: true };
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

/** Only one Final per job: the database refuses a second, so swap in one transaction. */
export async function makeFinal(_: ActionResult, form: FormData): Promise<ActionResult> {
  await getViewer();
  const jobId = field(form, "jobId");
  const fileId = field(form, "fileId");
  const file = await db.file.findFirst({ where: { id: fileId, jobId }, select: { id: true } });
  if (!file) return fail("That file isn't on this job any more.");
  try {
    await db.$transaction([
      db.file.updateMany({ where: { jobId, isFinal: true, NOT: { id: fileId } }, data: { isFinal: false } }),
      db.file.update({ where: { id: fileId }, data: { isFinal: true } }),
    ]);
  } catch {
    return fail("Someone else picked a Final just now. Try again.");
  }
  return changed(jobId);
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
  await db.file.create({ data: { jobId, name, kind, url, addedById: viewer.id } });
  return changed(jobId);
}

export async function saveBrief(_: ActionResult, form: FormData): Promise<ActionResult> {
  await getViewer();
  const jobId = field(form, "jobId");
  const brief = field(form, "brief");
  if (brief.length > 4000) return fail("Keep the brief under 4,000 characters. Long documents go in Files.");
  const { count } = await db.job.updateMany({ where: { id: jobId }, data: { brief } });
  if (count === 0) return fail(GONE);
  return changed(jobId);
}

/** One lead, any number of helpers. The lead is never also a helper. */
export async function savePeople(_: ActionResult, form: FormData): Promise<ActionResult> {
  await getViewer();
  const jobId = field(form, "jobId");
  const leadId = field(form, "leadId");
  const helperIds = [...new Set(form.getAll("helpers").map(String))].filter((id) => id !== leadId);

  const people = await db.person.findMany({ where: { id: { in: [leadId, ...helperIds] }, active: true }, select: { id: true } });
  const known = new Set(people.map((p) => p.id));
  if (!known.has(leadId)) return fail("Pick someone to lead it.");
  if (helperIds.some((id) => !known.has(id))) return fail("Someone on that list has left. Refresh and try again.");

  const job = await db.job.findUnique({ where: { id: jobId }, select: { id: true } });
  if (!job) return fail(GONE);
  await db.$transaction([
    db.job.update({ where: { id: jobId }, data: { leadId } }),
    db.jobHelper.deleteMany({ where: { jobId, personId: { notIn: helperIds } } }),
    db.jobHelper.createMany({ data: helperIds.map((personId) => ({ jobId, personId })), skipDuplicates: true }),
  ]);
  return changed(jobId);
}

/** Parking takes a job out of everyone's rows without changing its stage. */
export async function setParked(_: ActionResult, form: FormData): Promise<ActionResult> {
  await getViewer();
  const jobId = field(form, "jobId");
  const park = field(form, "park") === "1";
  const job = await db.job.findUnique({ where: { id: jobId }, select: { stage: true } });
  if (!job) return fail(GONE);
  if (park && job.stage === "done") return fail("A Done job doesn't need parking.");
  await db.job.update({ where: { id: jobId }, data: { parkedAt: park ? new Date() : null } });
  return changed(jobId);
}

/** Owner only, checked here and not just hidden: amount, date and mode. */
export async function recordPayment(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await getViewer();
  if (viewer.role !== "owner") return fail("Only the owner records payments.");

  const jobId = field(form, "jobId");
  const digits = field(form, "amount").replace(/[₹,\s]/g, "");
  const amount = /^\d+$/.test(digits) ? Number(digits) : NaN;
  const method = oneOf(PaymentMethod, field(form, "method"));
  const dateText = field(form, "date");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateText) ? new Date(`${dateText}T00:00:00Z`) : null;
  const note = field(form, "note").slice(0, 200);

  if (!Number.isSafeInteger(amount) || amount <= 0) return fail("Write the amount in whole rupees.");
  if (amount > 100_000_000) return fail("That amount looks too big. Check the zeros.");
  if (!method) return fail("Pick how it was paid.");
  if (!date || Number.isNaN(date.getTime())) return fail("Pick the date it came in.");
  if (date > agencyToday()) return fail("That date hasn't happened yet.");

  const job = await db.job.findUnique({ where: { id: jobId }, select: { clientId: true } });
  if (!job) return fail(GONE);
  await db.payment.create({ data: { jobId, clientId: job.clientId, amount, method, date, note } });
  return changed(jobId);
}
