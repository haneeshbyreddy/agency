"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/app/(app)/jobs/[id]/actions";
import { parseClientDetails, sameDetails } from "@/lib/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/viewer";

const field = (form: FormData, key: string) => String(form.get(key) ?? "");
const fail = (reason: string): ActionResult => ({ ok: false, reason });
const taken = (name: string) => fail(`There's already a client called ${name}. Pick another name, or use that one.`);

/**
 * "Edit details": a client's name, what they are and who to talk to. Anyone
 * may. Names stay unique ignoring case (Client_name_lower_key), as in New
 * job. Compare and set: if someone changed the details a moment ago, say so
 * and show theirs instead of writing over them. Client edits are not a job's
 * history, so no JobChange is written.
 */
export async function saveClientDetails(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireUser();
  const id = field(form, "clientId");
  const next = parseClientDetails({ name: field(form, "name"), kind: field(form, "kind"), contact: field(form, "contact") });
  if (!next.ok) return fail(next.reason);
  const was = { name: field(form, "wasName"), kind: field(form, "wasKind"), contact: field(form, "wasContact") };
  // An edit that changes nothing writes nothing.
  if (sameDetails(was, next.value)) return { ok: true };

  const [clash] = await db.$queryRaw<{ name: string }[]>`
    SELECT name FROM "Client" WHERE lower(name) = lower(${next.value.name}) AND id <> ${id} LIMIT 1`;
  if (clash) return taken(clash.name);

  let count: number;
  try {
    ({ count } = await db.client.updateMany({ where: { id, ...was }, data: next.value }));
  } catch {
    // The index refused it: someone gave another client this name a moment ago.
    return taken(next.value.name);
  }
  if (count === 0) {
    const still = await db.client.findUnique({ where: { id }, select: { id: true } });
    if (!still) return fail("This client isn't here any more.");
    revalidatePath("/", "layout");
    return fail("Someone changed these a moment ago. This is what they say now.");
  }

  // The name shows on Home's chips, every job's page, Clients and Files.
  revalidatePath("/", "layout");
  return { ok: true };
}
