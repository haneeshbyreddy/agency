import { AGENCY_TZ, agencyDateOf } from "@/lib/dates";

// The door's words, pure, so they are tested on their own
// (doorWords.test.ts). The sign-in page and the welcome moment read them.

/** What the sign-in page is showing. */
export type DoorState = "come-in" | "signed-out" | "not-listed" | "closed" | "stuck";

/**
 * The page's state from its address: `?state=` (the door's answer, or
 * signed-out), and `?error=` from Auth.js, which always means "Stuck.".
 * Anything else is the plain door, "Come on in.".
 */
export function doorStateFrom(params: { state?: string | string[]; error?: string | string[] }): DoorState {
  if (params.error !== undefined) return "stuck";
  const state = typeof params.state === "string" ? params.state : undefined;
  if (state === "signed-out" || state === "not-listed" || state === "closed" || state === "stuck") return state;
  return "come-in";
}

/** A string search param, or null (missing, or given twice). */
export function oneParam(value: string | string[] | undefined): string | null {
  return typeof value === "string" ? value : null;
}

const hourOf = new Intl.DateTimeFormat("en-GB", { timeZone: AGENCY_TZ, hour: "numeric", hourCycle: "h23" });

/** "Morning", "Afternoon" or "Evening", by the agency's clock (India), not the server's. */
export function greetingAt(now: Date): "Morning" | "Afternoon" | "Evening" {
  const hour = Number(hourOf.format(now));
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Closed on 30 November", with the year once it is another year's. Days are the agency's. */
export function closedOnWords(closedAt: Date, now: Date): string {
  const day = agencyDateOf(closedAt);
  const sameYear = day.getUTCFullYear() === agencyDateOf(now).getUTCFullYear();
  return `Closed on ${day.getUTCDate()} ${MONTHS[day.getUTCMonth()]}${sameYear ? "" : ` ${day.getUTCFullYear()}`}`;
}

/** What "Copy a note for the owner" copies. */
export function noteForOwner(email: string): string {
  return `Hi, can you add ${email} to agency.?`;
}

/** How long a session counts as a fresh sign-in, for the welcome moment. */
export const FRESH_SIGN_IN_MS = 2 * 60_000;

/** The welcome moment plays only on a fresh sign-in: a session started in the last two minutes. */
export function isFreshSignIn(sessionCreatedAt: Date | null | undefined, now: Date): boolean {
  if (!sessionCreatedAt) return false;
  const age = now.getTime() - sessionCreatedAt.getTime();
  return age >= 0 && age <= FRESH_SIGN_IN_MS;
}

/**
 * The short name on the name tag steps down a size when it is long, so it
 * stays on the tag: up to 7 letters at the name size, then the headline
 * size, then the figure size.
 */
export function nameTagSize(name: string): "name" | "headline" | "figure" {
  const length = [...name].length;
  if (length <= 7) return "name";
  if (length <= 10) return "headline";
  return "figure";
}
