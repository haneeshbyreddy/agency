"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { invitePerson, reopenLogin } from "@/lib/identity";
import { appUrlFrom, parseInvite, welcomeNote, whatsAppLink, type InviteFields } from "@/lib/people";
import { requireOwner } from "@/lib/viewer";

// Owner only, checked here on every call (requireOwner throws for staff), not
// just by the pages that show these buttons.

/** Added: who, and the note to share. Refused: why, under the field it is about. */
export type InviteResult =
  | { ok: true; added: { name: string; email: string; note: string; whatsApp: string } }
  | { ok: false; problem: string; field?: string };

const text = (form: FormData, key: keyof InviteFields) => {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
};

/** Adds someone to the list, as invited. The app sends nothing: the owner shares the note. */
export async function invite(form: FormData): Promise<InviteResult> {
  const viewer = await requireOwner();
  const parsed = parseInvite({
    fullName: text(form, "fullName"),
    title: text(form, "title"),
    email: text(form, "email"),
    joinedOn: text(form, "joinedOn"),
    salary: text(form, "salary"),
    role: text(form, "role"),
  });
  if (!parsed.ok) return parsed;

  const outcome = await invitePerson(viewer, parsed.value);
  if (!outcome.ok) return { ok: false, problem: outcome.problem, field: outcome.field };

  revalidatePath("/settings/people");
  const { name, email } = outcome.value;
  const note = welcomeNote({ name, email, appUrl: appUrlFrom(process.env.AUTH_URL, await headers()) });
  return { ok: true, added: { name, email, note, whatsApp: whatsAppLink(note) } };
}

/** Null until pressed; a refusal in words otherwise. */
export type ReopenState = { problem: string } | null;

/** Reopens a closed login: active again if they ever signed in, invited if they never did. */
export async function reopen(_: ReopenState, form: FormData): Promise<ReopenState> {
  const viewer = await requireOwner();
  const personId = form.get("personId");
  if (typeof personId !== "string" || !personId) return { problem: "That person isn't on the list." };
  const outcome = await reopenLogin(viewer, personId);
  if (!outcome.ok) return { problem: outcome.problem };
  revalidatePath("/settings/people");
  return null;
}
