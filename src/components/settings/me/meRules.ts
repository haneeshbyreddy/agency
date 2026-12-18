// The rules behind Me, pure so they are tested on their own: what a person
// may change about themselves, and how their account reads. The page and its
// action (src/app/(app)/settings/me) use these.

import { halves } from "@/lib/attendance";

export type AvatarMode = "initials" | "google";

/** The four things a person may change about themselves. Title, address, role and joining day are an owner's. */
export type OwnProfile = { fullName: string; name: string; phone: string; avatarMode: AvatarMode };

const OWN_FIELDS = ["fullName", "name", "phone", "avatarMode"] as const;

/** Spaces tidied the way updateProfile saves them, so "Anjali  Rao " is no change from "Anjali Rao". */
export function tidyProfile(p: OwnProfile): OwnProfile {
  return { fullName: p.fullName.trim().replace(/\s+/g, " "), name: p.name.trim(), phone: p.phone.trim(), avatarMode: p.avatarMode };
}

/** Nothing worth saving between the two: Save changes stays asleep. */
export function sameProfile(a: OwnProfile, b: OwnProfile): boolean {
  const x = tidyProfile(a);
  const y = tidyProfile(b);
  return x.fullName === y.fullName && x.name === y.name && x.phone === y.phone && x.avatarMode === y.avatarMode;
}

type Read = { ok: true; value: OwnProfile } | { ok: false; problem: string; field?: string };

/**
 * What Me sends, checked on the server. Only the four fields of OwnProfile,
 * all four, as text: anything else (a title, a role, an address) is refused
 * outright rather than quietly dropped, since the form never sends it.
 */
export function readOwnProfile(input: unknown): Read {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return { ok: false, problem: "That didn't arrive as a profile. Reload the page and try again." };
  const entries = input as Record<string, unknown>;
  const others = Object.keys(entries).filter((k) => !(OWN_FIELDS as readonly string[]).includes(k));
  if (others.length) return { ok: false, problem: "Only an owner can change your title, address, role or joining day." };
  for (const key of OWN_FIELDS) {
    if (typeof entries[key] !== "string") return { ok: false, problem: "That didn't arrive as a profile. Reload the page and try again.", field: key };
  }
  const avatarMode = entries.avatarMode;
  if (avatarMode !== "initials" && avatarMode !== "google") return { ok: false, problem: "Pick initials or your Google photo.", field: "avatarMode" };
  return {
    ok: true,
    value: tidyProfile({ fullName: entries.fullName as string, name: entries.name as string, phone: entries.phone as string, avatarMode }),
  };
}

/** "March 2024" */
export function joinedWords(joinedOn: Date): string {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(joinedOn);
}

/** "1 day", "½ day", "0 days", "6½ days". */
const days = (n: number) => (n > 0 && n <= 1 ? "day" : "days");

/**
 * Paid leave as Me says it: "7 of 12" in the big figure, "days left in 2026"
 * beside it (the noun goes with the 12), and how full the bar is (what's
 * left, of the year's total).
 * Half days are ½, never decimals. Taking more than the year's days reads as
 * none left, and how many over.
 */
export function leaveWords(b: { year: number; left: number; total: number }): { figure: string; caption: string; percent: number } {
  const left = Math.max(b.left, 0);
  const over = b.left < 0 ? `, ${halves(-b.left)} ${days(-b.left)} over` : "";
  const percent = b.total > 0 ? Math.round(Math.min(100, (left / b.total) * 100)) : 0;
  return { figure: `${halves(left)} of ${halves(Math.max(b.total, 0))}`, caption: `${days(b.total)} left in ${b.year}${over}`, percent };
}

/** The role pill and the title beside it. An owner whose title is "Owner" gets the pill alone. */
export function roleWords(role: "owner" | "staff", title: string): { pill: string; title: string | null } {
  const pill = role === "owner" ? "Owner" : "Staff";
  const t = title.trim();
  return { pill, title: t && t.toLowerCase() !== pill.toLowerCase() ? t : null };
}
