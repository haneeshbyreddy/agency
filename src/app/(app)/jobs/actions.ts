"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@/generated/prisma/client";
import { agencyToday } from "@/lib/dates";
import { db } from "@/lib/db";
import { parseClientName, parseDeadline, parseTitle } from "@/lib/jobFields";
import { requireUser } from "@/lib/viewer";
import type { ActionResult } from "./[id]/actions";
import { onTheList } from "@/lib/team";

const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const fail = (reason: string): ActionResult => ({ ok: false, reason });

/** The client with this name, ignoring case, or a new one from today. */
async function clientNamed(tx: Prisma.TransactionClient, name: string): Promise<string> {
  const [existing] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Client" WHERE lower(name) = lower(${name}) LIMIT 1`;
  if (existing) return existing.id;
  const client = await tx.client.create({ data: { name, since: agencyToday() }, select: { id: true } });
  return client.id;
}

/**
 * The New job form, on Home and on a client's page. Only a name, a client and
 * a lead are needed; it starts in Brief. The brief, helpers, files and money
 * are added on the job's own page, which is where this goes next. On a
 * client's page the client comes by id, so a rename a moment earlier can't
 * make a second client under the old name.
 */
export async function createJob(_: ActionResult, form: FormData): Promise<ActionResult> {
  const viewer = await requireUser();
  const title = parseTitle(field(form, "title"));
  const fixedClientId = field(form, "clientId");
  const client = fixedClientId ? ({ ok: true, value: "" } as const) : parseClientName(field(form, "client"));
  const leadId = field(form, "leadId");
  const deadline = parseDeadline(field(form, "deadline"));

  if (!title.ok) return fail(title.reason);
  if (!client.ok) return fail(client.reason);
  if (!deadline.ok) return fail(deadline.reason);
  const lead = await db.person.findFirst({ where: { id: leadId, ...onTheList }, select: { id: true } });
  if (!lead) return fail("Pick someone to lead it.");
  if (fixedClientId && !(await db.client.findUnique({ where: { id: fixedClientId }, select: { id: true } }))) {
    return fail("That client isn't here any more. Go back to Clients.");
  }

  const create = () =>
    db.$transaction(async (tx) => {
      const clientId = fixedClientId || (await clientNamed(tx, client.value));
      const job = await tx.job.create({
        data: {
          title: title.value,
          clientId,
          leadId,
          deadline: deadline.value,
          stage: "brief",
          // The first line of its history: "Brief came in".
          stageEvents: { create: { from: null, to: "brief", byId: viewer.id } },
        },
        select: { id: true },
      });
      return job.id;
    });

  let jobId: string;
  try {
    jobId = await create();
  } catch {
    // Someone added the same new client a moment ago: use theirs.
    try {
      jobId = await create();
    } catch {
      return fail("Couldn't create the job. Try again.");
    }
  }

  revalidatePath("/", "layout");
  redirect(`/jobs/${jobId}`);
}
