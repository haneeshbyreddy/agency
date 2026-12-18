// What someone can type for a job's name, client, deadline and agreed amount.
// The New job form and the edits on a job's page use the same rules, and the
// server checks them again. Nothing here touches the database.

import { isoDay, parseIsoDay } from "./dates";

export const TITLE_MAX = 100;
export const CLIENT_MAX = 100;
/** The same ceiling as a payment: past this, someone has typed a zero too many. */
export const RUPEES_MAX = 100_000_000;

export type Parsed<T> = { ok: true; value: T } | { ok: false; reason: string };
const ok = <T>(value: T): Parsed<T> => ({ ok: true, value });
const no = <T>(reason: string): Parsed<T> => ({ ok: false, reason });

/** Runs of spaces become one; nothing at either end. */
export const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

export function parseTitle(raw: string): Parsed<string> {
  const title = tidy(raw);
  if (!title) return no("Give the job a name.");
  if (title.length > TITLE_MAX) return no(`Keep the name under ${TITLE_MAX} characters.`);
  return ok(title);
}

export function parseClientName(raw: string): Parsed<string> {
  const name = tidy(raw);
  if (!name) return no("Pick a client, or type a new one.");
  if (name.length > CLIENT_MAX) return no(`Keep the client's name under ${CLIENT_MAX} characters.`);
  return ok(name);
}

/** Two client names are the same client if they match ignoring case and spacing (as the database index does). */
export const sameClient = (a: string, b: string) => tidy(a).toLowerCase() === tidy(b).toLowerCase();

/** Empty means no deadline. Anything else must be a real date, between 2000 and 2099. */
export function parseDeadline(raw: string): Parsed<Date | null> {
  const text = raw.trim();
  if (!text) return ok(null);
  const date = parseIsoDay(text);
  if (!date) return no("Pick the deadline from the calendar.");
  const year = date.getUTCFullYear();
  if (year < 2000 || year > 2099) return no("That date looks wrong. Check the year.");
  return ok(date);
}

/** Whole rupees, written any way people write them: "85000", "85,000", "₹ 85,000". Zero is allowed. */
export function parseRupees(raw: string): Parsed<number> {
  const digits = raw.replace(/[₹,\s]/g, "");
  if (!/^\d+$/.test(digits)) return no("Write the amount in whole rupees.");
  const amount = Number(digits);
  if (!Number.isSafeInteger(amount) || amount > RUPEES_MAX) return no("That amount looks too big. Check the zeros.");
  return ok(amount);
}

/** How a deadline is kept in the history, and given to a date input. */
export const deadlineText = (deadline: Date | null) => (deadline ? isoDay(deadline) : null);
