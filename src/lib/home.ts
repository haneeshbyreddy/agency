import "server-only";
import type { JobChipData } from "@/components/JobChip";
import type { PersonRowData } from "@/components/PersonRow";
import { db } from "./db";
import { agencyDateOf, agencyToday, dueWords, formatClock, formatDayMonth, formatDayRange, formatLongDay, isoDay, plural } from "./dates";
import { balance, daysWithClient, isOverdue, revisionRound } from "./derive";
import { STAGE_LABEL } from "./stages";
import type { Viewer } from "./viewer";
import { onTheList, onTheTeam } from "./team";

export type YouToday =
  | { status: "not_marked" }
  | { status: "in"; at: string }
  | { status: "on_leave" };

export type OwnerSummary = {
  due: number;
  overdue: number;
  waitingJobs: number;
  longestWaitDays: number;
  pendingLeave: number;
};

/** What the New job form offers: every client by name, and everyone who can lead. */
export type NewJobChoices = {
  clients: string[];
  team: { id: string; name: string; title: string; isYou: boolean }[];
  /** "2026-12-18": the earliest deadline the date picker offers. */
  today: string;
};

/** The viewer's own leave, as Home shows it under Mark in. Staff only: the owner doesn't ask. */
export type MyLeave = {
  canAsk: boolean;
  /** "2026-12-18": the earliest day the form offers. */
  today: string;
  /** Upcoming requests, soonest first, in words: "You asked for 2 to 3 Jan. Waiting for Ravi." */
  lines: { id: string; status: "pending" | "approved" | "declined"; words: string }[];
};

export type HomeData = {
  todayLabel: string;
  you: YouToday;
  leave: MyLeave;
  /** Who answers leave requests: "Ravi". */
  ownerName: string;
  peopleCount: number;
  jobsMoving: number;
  rows: PersonRowData[];
  parked: JobChipData[];
  newJob: NewJobChoices;
  /** Only ever set for the owner. Staff never receive these numbers. */
  owner: OwnerSummary | null;
};

const andList = new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" });

export async function loadHome(viewer: Viewer): Promise<HomeData> {
  const today = agencyToday();

  const [people, jobs, marks, approvedLeave, clients, myLeave, owners] = await Promise.all([
    db.person.findMany({
      where: onTheTeam(today),
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, initials: true, title: true },
    }),
    db.job.findMany({
      where: { OR: [{ parkedAt: { not: null } }, { stage: { not: "done" } }] },
      select: {
        id: true,
        title: true,
        stage: true,
        deadline: true,
        parkedAt: true,
        leadId: true,
        lead: { select: { name: true } },
        client: { select: { name: true } },
        helpers: { select: { personId: true, person: { select: { name: true } } } },
        stageEvents: { where: { to: "with_client" }, select: { to: true, at: true } },
      },
    }),
    // Home shows who is on leave, never who marked in: only the viewer's own
    // mark is read, plus leave marks.
    db.attendance.findMany({
      where: { date: today, OR: [{ personId: viewer.id }, { status: "leave" }] },
      select: { personId: true, status: true, markedAt: true },
    }),
    db.leaveRequest.findMany({
      where: { status: "approved", from: { lte: today }, to: { gte: today } },
      select: { personId: true },
    }),
    db.client.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
    // The viewer's own requests that haven't ended yet, answered or not.
    db.leaveRequest.findMany({
      where: { personId: viewer.id, to: { gte: today } },
      orderBy: { from: "asc" },
      select: { id: true, from: true, to: true, status: true },
    }),
    db.person.findMany({ where: { role: "owner", status: "active" }, orderBy: { createdAt: "asc" }, select: { name: true } }),
  ]);

  const ownerName = owners[0]?.name ?? "the owner";
  const leave: MyLeave = {
    canAsk: viewer.role === "staff",
    today: isoDay(today),
    lines: myLeave
      // Today's leave already reads "You're on leave today" in the title.
      .filter((l) => !(l.status === "approved" && l.from <= today))
      .map((l) => {
        const when = formatDayRange(l.from, l.to);
        const words =
          l.status === "pending"
            ? `You asked for ${when}. Waiting for ${ownerName}.`
            : l.status === "approved"
              ? `You're off ${when}.`
              : `${ownerName} said no to ${when}.`;
        return { id: l.id, status: l.status, words };
      }),
  };

  const onLeave = new Set([
    ...approvedLeave.map((l) => l.personId),
    ...marks.filter((m) => m.status === "leave").map((m) => m.personId),
  ]);

  const mine = marks.find((m) => m.personId === viewer.id);
  const you: YouToday = onLeave.has(viewer.id)
    ? { status: "on_leave" }
    : mine && (mine.status === "in" || mine.status === "half") && mine.markedAt
      ? { status: "in", at: formatClock(mine.markedAt) }
      : { status: "not_marked" };

  const active = jobs.filter((j) => !j.parkedAt);
  const waitDays = new Map(active.map((j) => [j.id, daysWithClient(j.stageEvents, today)]));

  type J = (typeof jobs)[number];
  const byDeadline = (a: J, b: J) =>
    (a.deadline?.getTime() ?? Infinity) - (b.deadline?.getTime() ?? Infinity) || a.title.localeCompare(b.title);
  // The viewer reads their own name as "you".
  const who = (id: string, name: string) => (id === viewer.id ? "you" : name);
  const leadName = (j: J) => who(j.leadId, j.lead.name);
  const team = (j: J) => {
    const helpers = [...j.helpers]
      .sort((a, b) => Number(b.personId === viewer.id) - Number(a.personId === viewer.id))
      .map((h) => who(h.personId, h.person.name));
    return `Led by ${leadName(j)}${helpers.length ? `, with ${andList.format(helpers)}` : ""}`;
  };
  const due = (j: J) => (j.deadline ? dueWords(j.deadline, today) : "no deadline");
  const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const helps = (j: J, personId: string) => j.helpers.some((h) => h.personId === personId);

  const workingChip = (j: J, variant: "lead" | "help"): JobChipData => ({
    jobId: j.id,
    variant,
    leads: variant === "lead",
    title: j.title,
    tag: { label: STAGE_LABEL[j.stage], stage: j.stage },
    sub: variant === "lead" ? `${j.client.name} · ${due(j)}` : `Helping ${leadName(j)} · ${due(j)}`,
    peek: {
      stage: j.stage,
      title: j.title,
      client: j.client.name,
      lines: [capitalise(due(j)), team(j)],
    },
  });

  const waitingChip = (j: J, personId: string): JobChipData => {
    const days = waitDays.get(j.id) ?? 0;
    const round = revisionRound(j.stageEvents);
    return {
      jobId: j.id,
      variant: "wait",
      leads: j.leadId === personId,
      round,
      title: j.title,
      tag: { label: days === 0 ? "Today" : plural(days, "day"), stage: "with_client" },
      sub: j.leadId === personId ? `Revision round ${round}` : `Helping ${leadName(j)} · round ${round}`,
      peek: {
        stage: "with_client",
        title: j.title,
        client: j.client.name,
        lines: [`${days === 0 ? "Sent today" : `Sent ${plural(days, "day")} ago`} · round ${round}`, team(j)],
      },
    };
  };

  const working = active.filter((j) => j.stage === "brief" || j.stage === "making").sort(byDeadline);
  const waiting = active
    .filter((j) => j.stage === "with_client")
    .sort((a, b) => (waitDays.get(b.id) ?? 0) - (waitDays.get(a.id) ?? 0));

  // The viewer's own row first, then everyone in the order they joined.
  const ordered = [...people.filter((p) => p.id === viewer.id), ...people.filter((p) => p.id !== viewer.id)];
  const rows: PersonRowData[] = ordered.map((p) => ({
    id: p.id,
    name: p.name,
    title: p.title,
    initials: p.initials,
    isYou: p.id === viewer.id,
    onLeave: onLeave.has(p.id),
    chips: [
      ...working.filter((j) => j.leadId === p.id).map((j) => workingChip(j, "lead")),
      ...working.filter((j) => helps(j, p.id)).map((j) => workingChip(j, "help")),
      ...waiting.filter((j) => j.leadId === p.id || helps(j, p.id)).map((j) => waitingChip(j, p.id)),
    ],
  }));

  const parked: JobChipData[] = jobs
    .filter((j) => j.parkedAt)
    .sort((a, b) => a.parkedAt!.getTime() - b.parkedAt!.getTime())
    .map((j) => ({
      jobId: j.id,
      variant: "parked",
      leads: false,
      title: j.title,
      sub: `${j.client.name} · parked ${formatDayMonth(agencyDateOf(j.parkedAt!))}`,
    }));

  return {
    todayLabel: formatLongDay(today),
    you,
    leave,
    ownerName,
    peopleCount: people.length,
    jobsMoving: active.length,
    rows,
    parked,
    newJob: {
      clients: clients.map((c) => c.name),
      // You first, so you are the lead unless you pick someone else.
      team: ordered.map((p) => ({ id: p.id, name: p.name, title: p.title, isYou: p.id === viewer.id })),
      today: isoDay(today),
    },
    owner:
      viewer.role === "owner"
        ? await loadOwnerSummary(today, waiting.length, Math.max(0, ...waiting.map((j) => waitDays.get(j.id) ?? 0)))
        : null,
  };
}

/** Owner-only numbers. Called only after the role check above. */
async function loadOwnerSummary(today: Date, waitingJobs: number, longestWaitDays: number): Promise<OwnerSummary> {
  const [moneyJobs, pendingLeave] = await Promise.all([
    db.job.findMany({
      where: { parkedAt: null },
      select: {
        stage: true,
        agreedAmount: true,
        payments: { select: { amount: true } },
        stageEvents: { where: { to: "done" }, select: { to: true, at: true } },
      },
    }),
    db.leaveRequest.count({ where: { status: "pending" } }),
  ]);

  let due = 0;
  let overdue = 0;
  for (const j of moneyJobs) {
    const bal = balance(j.agreedAmount, j.payments);
    if (bal > 0) due += bal;
    if (isOverdue(j.stage, j.stageEvents, bal, today)) overdue += bal;
  }

  return { due, overdue, waitingJobs, longestWaitDays, pendingLeave };
}

/** What the New job form needs, for a page other than Home (a client's page). */
export async function loadNewJobChoices(viewer: Viewer): Promise<NewJobChoices> {
  const [people, clients] = await Promise.all([
    db.person.findMany({ where: onTheList, orderBy: { createdAt: "asc" }, select: { id: true, name: true, title: true } }),
    db.client.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
  ]);
  const ordered = [...people.filter((p) => p.id === viewer.id), ...people.filter((p) => p.id !== viewer.id)];
  return {
    clients: clients.map((c) => c.name),
    team: ordered.map((p) => ({ ...p, isYou: p.id === viewer.id })),
    today: isoDay(agencyToday()),
  };
}
