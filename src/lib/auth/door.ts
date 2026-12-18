import "server-only";
import { db } from "../db";
import { normalizeEmail } from "../email";
import { doorAnswer, doorPath } from "./doorRules";

export { doorAnswer, doorPath };

// The door: who Google may let in. The People list is the guest list. An
// address gets in only if it's on the list and its login isn't closed.

/**
 * Auth.js's sign-in check for Google. Returns true to let them in, or the
 * sign-in page to send them to. On the way in it links their Google account
 * (googleSub), keeps their photo fresh and, the first time, marks them active.
 */
export async function checkGoogleSignIn(profile: { email?: string | null; email_verified?: boolean | null; sub?: string | null; picture?: string | null }): Promise<true | string> {
  const email = normalizeEmail(profile.email ?? "") ?? "";
  const person = email
    ? await db.person.findUnique({ where: { email }, select: { id: true, status: true, googleSub: true, firstSignInAt: true } })
    : null;
  const answer = doorAnswer(email, profile.email_verified === true && !!profile.sub, person);
  if (answer.kind !== "in") return doorPath(answer);

  const sub = profile.sub!;
  const now = new Date();
  await db.$transaction(async (tx) => {
    // A Google account belongs to one person: if an owner moved this address
    // here from someone else, that old link goes.
    await tx.person.updateMany({ where: { googleSub: sub, id: { not: person!.id } }, data: { googleSub: null } });
    await tx.person.update({
      where: { id: person!.id },
      data: {
        googleSub: sub,
        googleImage: profile.picture ?? null,
        status: "active",
        firstSignInAt: person!.firstSignInAt ?? now,
      },
    });
    if (person!.status === "invited") {
      await tx.personChange.create({ data: { personId: person!.id, field: "status", from: "invited", to: "active", at: now, byId: person!.id } });
    }
  });
  return true;
}
