"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CONTACT_MAX, KIND_MAX } from "@/lib/clients";
import { agencyToday } from "@/lib/dates";
import { db } from "@/lib/db";
import { CLIENT_MAX, tidy } from "@/lib/jobFields";
import { requireUser } from "@/lib/viewer";

/** Refused: why, and, when the name is taken, the client who has it (so the form can link to them). */
export type NewClientResult = { ok: false; reason: string; existing?: { id: string; name: string } } | null;

const field = (form: FormData, key: string) => tidy(String(form.get(key) ?? ""));

/** The client with this name, ignoring case and spacing, as the database's unique index does. */
async function clientNamed(name: string): Promise<{ id: string; name: string } | null> {
  const [found] = await db.$queryRaw<{ id: string; name: string }[]>`
    SELECT id, name FROM "Client"
    WHERE lower(regexp_replace(btrim(name), '[[:space:]]+', ' ', 'g')) = lower(${name})
    LIMIT 1`;
  return found ?? null;
}

const taken = (existing: { id: string; name: string }): NewClientResult => ({
  ok: false,
  reason: `There's already a client called ${existing.name}.`,
  existing,
});

/**
 * New client, from the Clients page. Anyone can add one (anyone can already
 * add one through New job). Only the name is needed; what kind of business and
 * who to talk to help the team, so they're asked for, never required. It
 * takes you to the client's own page, where its first job can start.
 */
export async function createClient(_: NewClientResult, form: FormData): Promise<NewClientResult> {
  await requireUser();
  const name = field(form, "name");
  const kind = field(form, "kind");
  const contact = field(form, "contact");

  if (!name) return { ok: false, reason: "Give the client a name." };
  if (name.length > CLIENT_MAX) return { ok: false, reason: `Keep the name under ${CLIENT_MAX} characters.` };
  if (kind.length > KIND_MAX) return { ok: false, reason: `Keep the kind of business under ${KIND_MAX} characters.` };
  if (contact.length > CONTACT_MAX) return { ok: false, reason: `Keep who to talk to under ${CONTACT_MAX} characters.` };

  const existing = await clientNamed(name);
  if (existing) return taken(existing);

  let id: string;
  try {
    ({ id } = await db.client.create({ data: { name, kind, contact, since: agencyToday() }, select: { id: true } }));
  } catch {
    // Someone added the same name a moment ago: Client_name_lower_key refused the second one.
    const theirs = await clientNamed(name);
    return theirs ? taken(theirs) : { ok: false, reason: "Couldn't add the client. Try again." };
  }

  revalidatePath("/", "layout");
  redirect(`/clients/${id}`);
}
