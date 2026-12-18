// The rules behind src/lib/identity.ts, pure so they are tested on their own.

import type { Role, Stage } from "@/generated/prisma/enums";

/** Jobs still moving: not done. (Parked jobs keep their lead.) */
export const MOVING_STAGES: Stage[] = ["brief", "making", "with_client"];

/** "Neha P" → "NP", "Anjali" → "AN". */
export function initialsOf(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.length === 1 ? words[0].slice(0, 2) : `${words[0][0]}${words[words.length - 1][0]}`;
  return letters.toUpperCase();
}

/**
 * Why a role change can't happen, or null if it can. There must always be an
 * active owner (one who has signed in: an invited owner may never come), and
 * nobody demotes themselves (another owner does it, so nobody locks the
 * agency out by accident). `activeOwners` counts this person if they are one.
 */
export function roleProblem(c: { from: Role; to: Role; status: "invited" | "active" | "closed"; activeOwners: number; isYou: boolean }): string | null {
  if (c.from === c.to) return null;
  if (c.status === "closed") return "Reopen the login first.";
  if (c.from === "owner" && c.to === "staff") {
    if (c.status === "active" && c.activeOwners <= 1) return "You're the only owner. Make someone else an owner first.";
    if (c.isYou) return "Another owner can make you staff. You can't do it yourself.";
  }
  return null;
}

export type CloseCheck = {
  isYou: boolean;
  status: "invited" | "active" | "closed";
  role: Role;
  /** Active owners, this person included if they are one. */
  activeOwners: number;
  /** Moving jobs they lead. */
  leads: { id: string; title: string }[];
  /** Job id → who takes it. */
  handovers: Record<string, string>;
  /** People who can take a job: on the team, not this person. */
  takers: Set<string>;
  lastWorkingDay: Date;
  joinedOn: Date;
};

/** Why a login can't be closed yet, or null if it can. */
export function closeProblem(c: CloseCheck): { problem: string; field?: string } | null {
  if (c.status === "closed") return { problem: "This login is already closed." };
  if (c.isYou) return { problem: "Another owner can close your login. You can't close it yourself." };
  if (c.role === "owner" && c.status === "active" && c.activeOwners <= 1) return { problem: "They're the only owner. Make someone else an owner first." };
  for (const job of c.leads) {
    const to = c.handovers[job.id];
    if (!to || !c.takers.has(to)) return { problem: `Pick a lead for ${job.title} first.`, field: job.id };
  }
  if (c.lastWorkingDay < c.joinedOn) return { problem: "Their last day can't come before they joined.", field: "lastWorkingDay" };
  return null;
}
