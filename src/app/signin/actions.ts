"use server";

import { redirect } from "next/navigation";
import { devLoginEnabled, signIn } from "@/auth";
import { endThisSession, startSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { endAllSessions } from "@/lib/identity";
import { requireUser } from "@/lib/viewer";

// The door's actions. Shared by the sign-in page, Me and the avatar menu.

/** "Continue with Google". Any session this browser still holds ends first, so a new account never lands on an old one. */
export async function continueWithGoogle(): Promise<void> {
  await endThisSession();
  await signIn("google", { redirectTo: "/signin/welcome" });
}

/** Development only: sign in as anyone on the team, without Google. */
export async function signInAs(formData: FormData): Promise<void> {
  if (!devLoginEnabled) throw new Error("The development sign-in is off.");
  const personId = String(formData.get("personId") ?? "");
  const person = await db.person.findFirst({ where: { id: personId, status: { not: "closed" } }, select: { id: true, status: true } });
  if (!person) throw new Error("That person can't sign in.");
  // Signing in counts as a first sign-in, as with Google.
  if (person.status === "invited") await db.person.update({ where: { id: person.id }, data: { status: "active", firstSignInAt: new Date() } });
  await endThisSession();
  await startSession(person.id);
  redirect(formData.get("welcome") === "1" ? "/signin/welcome" : "/");
}

/** Sign out on this laptop. */
export async function signOut(): Promise<void> {
  await endThisSession();
  redirect("/signin?state=signed-out");
}

/** "Sign out on every device": every session of yours ends, this one included. */
export async function signOutEverywhere(): Promise<void> {
  const viewer = await requireUser();
  await endAllSessions(viewer.id);
  await endThisSession();
  redirect("/signin?state=signed-out");
}
