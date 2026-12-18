// Asking for leave, from Home. Nothing here touches the database, so the form
// and its tests can use it too.

import { daysBetween, parseIsoDay } from "./dates";

/** Longer than this is a conversation with the owner, not a form. */
export const LEAVE_MAX_DAYS = 30;
export const REASON_MAX = 120;

type Parsed = { ok: true; from: Date; to: Date } | { ok: false; reason: string };

/** The dates someone typed, checked: real days, from today on, in order, not too long. */
export function parseLeaveDates(fromText: string, toText: string, today: Date): Parsed {
  const from = parseIsoDay(fromText);
  const to = toText ? parseIsoDay(toText) : from;
  if (!from) return { ok: false, reason: "Pick the first day you'll be away." };
  if (!to) return { ok: false, reason: "Pick the last day you'll be away." };
  if (from < today) return { ok: false, reason: "Leave starts today or later. For a day that's gone, talk to the owner." };
  if (to < from) return { ok: false, reason: "The last day comes after the first." };
  if (daysBetween(from, to) + 1 > LEAVE_MAX_DAYS) return { ok: false, reason: `Ask for at most ${LEAVE_MAX_DAYS} days at a time.` };
  return { ok: true, from, to };
}

/** Two date ranges share at least one day. */
export function overlaps(a: { from: Date; to: Date }, b: { from: Date; to: Date }): boolean {
  return a.from <= b.to && b.from <= a.to;
}
