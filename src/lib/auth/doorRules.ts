// The door's rules, pure (src/lib/auth/door.ts applies them to Google's answer).

import { sealNote } from "./note";

export type DoorAnswer =
  /** In. On the first sign-in the Google account is linked and they become active. */
  | { kind: "in" }
  /** Google didn't vouch for the address, or something went wrong. */
  | { kind: "stuck" }
  | { kind: "not-listed"; email: string }
  | { kind: "closed"; email: string };

/** Pure: what the door says to an address and the person (if any) it belongs to. */
export function doorAnswer(email: string, verified: boolean, person: { status: "invited" | "active" | "closed" } | null): DoorAnswer {
  if (!verified || !email) return { kind: "stuck" };
  if (!person) return { kind: "not-listed", email };
  if (person.status === "closed") return { kind: "closed", email };
  return { kind: "in" };
}

/** Where the sign-in page shows an answer that isn't "in". */
export function doorPath(answer: Exclude<DoorAnswer, { kind: "in" }>): string {
  if (answer.kind === "stuck") return "/signin?state=stuck";
  return `/signin?state=${answer.kind}&note=${sealNote(answer.email)}`;
}
