"use server";

import { revalidatePath } from "next/cache";
import { readOwnProfile } from "@/components/settings/me/meRules";
import { db } from "@/lib/db";
import { updateProfile } from "@/lib/identity";
import { requireUser } from "@/lib/viewer";
import { loadMyForm, type MeForm } from "./loadMe";

export type MeOutcome =
  | { ok: true; form: MeForm }
  | { ok: false; problem: string; field?: string }
  /** Someone saved first: nothing was written. `you` when it was this person in another tab; `latest` is theirs. */
  | { ok: false; problem: string; conflict: { by: string; at: string }; you: boolean; latest: MeForm };

/**
 * "Save changes" on Me. Anyone may, for themselves only: the person is
 * whoever is signed in, never an id from the form, and only the full name,
 * the name on chips, the phone and the avatar choice are taken (anything
 * else is refused). `was` is their updatedAt when the page opened: a save
 * over someone else's newer one is refused, and theirs is sent back.
 */
export async function saveMyProfile(input: unknown, was: unknown): Promise<MeOutcome> {
  const viewer = await requireUser();
  const read = readOwnProfile(input);
  if (!read.ok) return read;
  if (typeof was !== "string" || Number.isNaN(Date.parse(was))) return { ok: false, problem: "Reload the page and try again." };

  if (read.value.avatarMode === "google") {
    const me = await db.person.findUnique({ where: { id: viewer.id }, select: { googleImage: true } });
    if (!me?.googleImage) return { ok: false, problem: "Sign in with Google once, and your photo can show here.", field: "avatarMode" };
  }

  const saved = await updateProfile(viewer, viewer.id, read.value, was);
  if (saved.ok) {
    // The header's avatar, Home's rows and every chip read the new name, initials or photo on their next view.
    revalidatePath("/", "layout");
    const { updatedById: _, ...form } = await loadMyForm(viewer.id);
    return { ok: true, form };
  }
  if ("conflict" in saved) {
    const { updatedById, ...latest } = await loadMyForm(viewer.id);
    const you = updatedById === viewer.id;
    return { ok: false, problem: saved.problem, conflict: { by: you ? "You" : (saved.conflict.by ?? "Someone"), at: saved.conflict.at }, you, latest };
  }
  return { ok: false, problem: saved.problem, field: saved.field };
}
