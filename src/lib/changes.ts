// The history of everything about a job that isn't a stage move: one JobChange
// per change, written in the same transaction as the change. Here they become
// sentences for "How it moved". Nothing here touches the database.

import type { JobField } from "@/generated/prisma/enums";
import { formatDeadline, parseIsoDay } from "./dates";
import { formatRupees } from "./money";

export type { JobField };

/** Money is the owner's alone: these entries are never read for staff. */
export const OWNER_ONLY_FIELDS: JobField[] = ["amount", "payment"];

export type ChangeRecord = { field: JobField; from: string | null; to: string | null; byId: string };

export type ChangeContext = {
  viewerId: string;
  today: Date;
  personName: (id: string) => string | undefined;
  fileName: (id: string) => string | undefined;
};

/** Helpers are kept as their ids, sorted, joined by commas. */
export const idList = (ids: Iterable<string>) => [...ids].sort().join(",") || null;
const ids = (text: string | null) => (text ? text.split(",") : []);

const andList = new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" });
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One line of history: "Karthik moved the deadline from Sat 19 to Tue 22". People read their own name as "you". */
export function describeChange({ field, from, to, byId }: ChangeRecord, ctx: ChangeContext): string {
  const who = (id: string) => (id === ctx.viewerId ? "you" : (ctx.personName(id) ?? "someone"));
  // In a list of people, the person making the change.
  const named = (id: string) => (id !== byId ? who(id) : byId === ctx.viewerId ? "yourself" : "themselves");
  const day = (text: string | null) => {
    const date = text ? parseIsoDay(text) : null;
    return date ? formatDeadline(date, ctx.today) : "a date";
  };
  const rupees = (text: string | null) => formatRupees(Number(text ?? 0));
  const file = (id: string | null) => (id && ctx.fileName(id)) || "a file";

  const sentence = ((): string => {
    switch (field) {
      case "title":
        return from ? `renamed it from “${from}”` : `named it “${to}”`;
      case "deadline":
        if (!to) return "took the deadline off";
        return from ? `moved the deadline from ${day(from)} to ${day(to)}` : `set the deadline for ${day(to)}`;
      case "amount":
        if (!Number(to)) return "took the agreed amount off";
        return Number(from) ? `changed the agreed amount from ${rupees(from)} to ${rupees(to)}` : `set the agreed amount at ${rupees(to)}`;
      case "brief":
        return !from ? "wrote the brief" : !to ? "cleared the brief" : "edited the brief";
      case "lead":
        return to === byId ? "took the lead" : `made ${who(to ?? "")} the lead`;
      case "helpers": {
        const before = new Set(ids(from));
        const after = new Set(ids(to));
        const added = [...after].filter((id) => !before.has(id));
        const removed = [...before].filter((id) => !after.has(id));
        if (added.length === 1 && added[0] === byId && removed.length === 0) return "joined to help";
        if (removed.length === 1 && removed[0] === byId && added.length === 0) return "stopped helping";
        const parts = [
          added.length > 0 && `added ${andList.format(added.map(named))} to help`,
          removed.length > 0 && `took ${andList.format(removed.map(named))} off it`,
        ].filter(Boolean);
        return parts.length ? parts.join(" and ") : "changed who's helping";
      }
      case "parked":
        return to ? "parked it" : "took it off hold";
      case "final":
        return `made ${file(to)} the Final`;
      case "file":
        return `added ${file(to)}`;
      case "payment":
        return `recorded a payment of ${rupees(to)}`;
    }
  })();
  return capitalise(`${who(byId)} ${sentence}`);
}
