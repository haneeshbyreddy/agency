import "server-only";
import { cache } from "react";
import type { TrackStep } from "@/components/StageTrack";
import type { FileKind, PaymentMethod } from "@/generated/prisma/enums";
import { describeChange, OWNER_ONLY_FIELDS } from "./changes";
import { db } from "./db";
import { agencyDateOf, agencyToday, daysBetween, dueWords, formatDayMonth, isoDay, plural } from "./dates";
import { balance, daysWithClient, isOverdue, revisionRound } from "./derive";
import { KIND_LABEL, sourceOf } from "./files";
import { describeMoves, NEXT_MOVES, STAGE_LABEL, STAGE_ORDER, type Move, type Stage, type StageTone } from "./stages";
import type { Viewer } from "./viewer";

export type JobPerson = { id: string; name: string; initials: string; title: string; isYou: boolean };

export type JobFile = {
  id: string;
  name: string;
  href: string | null;
  kind: FileKind;
  isFinal: boolean;
  /** "Video · Drive link · 15 Dec · Karthik" */
  meta: string[];
};

export type NextStep = {
  /** The sentence, with the one part worth reading first in bold. */
  text: { before: string; strong?: string; after?: string };
  moves: Move[];
  hint: string | null;
};

export type JobMoney = {
  agreed: number;
  received: number;
  balance: number;
  /** Share of the agreed amount received, 0–100. */
  percent: number;
  /** Set when a balance is left more than 30 days after Done. */
  overdueDays: number | null;
  payments: { id: string; on: string; method: string; amount: number; note: string }[];
};

/** One line of "How it moved". A stage move carries its stage's pastel; any other change doesn't. */
export type HistoryLine = { id: string; on: string; stage: Stage | null; words: string };

export type JobData = {
  id: string;
  title: string;
  /** "2026-12-19", for the date input; null when there's no deadline. */
  deadline: string | null;
  clientId: string;
  clientName: string;
  stage: Stage;
  parked: boolean;
  tag: { label: string; stage: StageTone };
  /** "due Tue 22", "done 6 Dec", "parked 3 Nov". */
  when: { words: string; needsYou: boolean };
  track: { steps: TrackStep[]; loopBack: string | null };
  next: NextStep;
  /** The Final first, then newest first. */
  files: JobFile[];
  hasFinal: boolean;
  brief: string;
  /** Stage moves and every other change, oldest first. Money changes only for the owner. */
  history: HistoryLine[];
  lead: JobPerson;
  helpers: JobPerson[];
  /** Everyone who can be put on the job. */
  team: { id: string; name: string; title: string; isYou: boolean }[];
  /** Only ever set for the owner. Staff never receive these numbers. */
  money: JobMoney | null;
};

const METHOD_LABEL: Record<PaymentMethod, string> = { upi: "UPI", bank: "Bank", cheque: "Cheque", cash: "Cash" };

/** Just the title, for the browser tab. */
export const findJobTitle = cache(async (id: string) => {
  const job = await db.job.findUnique({ where: { id }, select: { title: true } });
  return job?.title ?? null;
});

export async function loadJob(viewer: Viewer, id: string): Promise<JobData | null> {
  const today = agencyToday();

  // No money here: the agreed amount and payments are read only for the owner,
  // below, and so are the history entries about money.
  const [job, people] = await Promise.all([
    db.job.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        stage: true,
        deadline: true,
        parkedAt: true,
        brief: true,
        client: { select: { id: true, name: true } },
        lead: { select: { id: true, name: true, initials: true, title: true } },
        helpers: {
          select: { person: { select: { id: true, name: true, initials: true, title: true, createdAt: true } } },
        },
        stageEvents: { orderBy: { at: "asc" }, select: { id: true, from: true, to: true, at: true } },
        changes: {
          where: viewer.role === "owner" ? {} : { field: { notIn: OWNER_ONLY_FIELDS } },
          orderBy: { at: "asc" },
          select: { id: true, field: true, from: true, to: true, at: true, byId: true },
        },
        files: {
          orderBy: { at: "desc" },
          select: {
            id: true,
            name: true,
            kind: true,
            url: true,
            storageKey: true,
            isFinal: true,
            at: true,
            addedBy: { select: { id: true, name: true } },
          },
        },
      },
    }),
    // Everyone, including people who have left, so old history still has their names.
    db.person.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, title: true, status: true } }),
  ]);
  if (!job) return null;
  const team = people.filter((p) => p.status !== "closed").map(({ id, name, title }) => ({ id, name, title }));

  const events = job.stageEvents;
  const day = (at: Date) => formatDayMonth(agencyDateOf(at));
  const who = (p: { id: string; name: string }) => (p.id === viewer.id ? "you" : p.name);
  const firstInto = (s: Stage) => events.find((e) => e.to === s);
  const lastInto = (s: Stage) => events.findLast((e) => e.to === s);
  // In a sentence: "today", or "on 15 Dec" / "15 Dec".
  const isToday = (at: Date) => agencyDateOf(at).getTime() === today.getTime();
  const onDay = (at: Date) => (isToday(at) ? "today" : `on ${day(at)}`);
  const plainDay = (at: Date) => (isToday(at) ? "today" : day(at));

  const parked = !!job.parkedAt;
  const round = revisionRound(events);
  const waited = daysWithClient(events, today);
  const onJob = job.lead.id === viewer.id || job.helpers.some((h) => h.person.id === viewer.id);

  // The title's tag and the sentence under it.
  const tag: JobData["tag"] = parked
    ? { label: STAGE_LABEL.parked, stage: "parked" }
    : job.stage === "with_client"
      ? { label: `With client · ${waited === 0 ? "sent today" : `day ${waited}`}`, stage: "with_client" }
      : { label: STAGE_LABEL[job.stage], stage: job.stage };

  const doneAt = lastInto("done")?.at;
  const dueOrLate = !!job.deadline && daysBetween(today, job.deadline) <= 0;
  const when: JobData["when"] = parked
    ? { words: `parked ${plainDay(job.parkedAt!)}`, needsYou: false }
    : job.stage === "done"
      ? { words: doneAt ? `done ${plainDay(doneAt)}` : "done", needsYou: false }
      : {
          words: job.deadline ? dueWords(job.deadline, today) : "no deadline yet",
          // Pink only when it is on the viewer: their job, due today or late, and not waiting on the client.
          needsYou: onJob && dueOrLate && job.stage !== "with_client",
        };

  // Brief → Making → With client → Done.
  const current = STAGE_ORDER.indexOf(job.stage);
  const steps: TrackStep[] = STAGE_ORDER.map((stage, i) => {
    if (i < current) return { stage, state: "past", note: firstInto(stage) ? day(firstInto(stage)!.at) : "" };
    if (i > current) return { stage, state: "ahead", note: "Not yet" };
    const note = parked
      ? "On hold"
      : stage === "with_client"
        ? `Now · round ${round}`
        : stage === "done"
          ? doneAt
            ? day(doneAt)
            : "Now"
          : "Now";
    return { stage, state: "current", note };
  });

  const changes = events.filter((e) => e.from === "with_client" && e.to === "making");
  const lastChange = changes.at(-1);
  const loopBack = lastChange
    ? changes.length === 1
      ? `Changes asked on ${day(lastChange.at)} sent it back once`
      : `Changes asked ${changes.length === 2 ? "twice" : `${changes.length} times`}, last on ${day(lastChange.at)}`
    : null;

  const next = nextStep({
    stage: job.stage,
    parkedOn: parked ? onDay(job.parkedAt!) : null,
    client: job.client.name,
    round,
    waited,
    cameFrom: (s: Stage) => lastInto(s)?.from ?? null,
    enteredOn: (s: Stage) => {
      const e = lastInto(s);
      return e ? onDay(e.at) : null;
    },
  });

  const files: JobFile[] = [...job.files]
    .sort((a, b) => Number(b.isFinal) - Number(a.isFinal) || b.at.getTime() - a.at.getTime())
    .map((f) => ({
      id: f.id,
      name: f.name,
      href: f.url,
      kind: f.kind,
      isFinal: f.isFinal,
      meta: [KIND_LABEL[f.kind], sourceOf(f.url, f.storageKey), day(f.at), who(f.addedBy)],
    }));

  const words = describeMoves(events);
  const names = new Map(people.map((p) => [p.id, p.name]));
  const fileNames = new Map(job.files.map((f) => [f.id, f.name]));
  const context = { viewerId: viewer.id, today, personName: (id: string) => names.get(id), fileName: (id: string) => fileNames.get(id) };
  const history: HistoryLine[] = [
    ...events.map((e, i) => ({ at: e.at, line: { id: e.id, on: day(e.at), stage: e.to, words: words[i] } })),
    ...job.changes.map((c) => ({ at: c.at, line: { id: c.id, on: day(c.at), stage: null, words: describeChange(c, context) } })),
  ]
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .map((h) => h.line);

  const person = (p: { id: string; name: string; initials: string; title: string }): JobPerson => ({
    id: p.id,
    name: p.name,
    initials: p.initials,
    title: p.title,
    isYou: p.id === viewer.id,
  });
  const helpers = job.helpers
    .map((h) => h.person)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map(person);

  return {
    id: job.id,
    title: job.title,
    deadline: job.deadline ? isoDay(job.deadline) : null,
    clientId: job.client.id,
    clientName: job.client.name,
    stage: job.stage,
    parked,
    tag,
    when,
    track: { steps, loopBack },
    next,
    files,
    hasFinal: files.some((f) => f.isFinal),
    brief: job.brief,
    history,
    lead: person(job.lead),
    helpers,
    team: team.map((p) => ({ ...p, isYou: p.id === viewer.id })),
    money: viewer.role === "owner" ? await loadJobMoney(job.id, today) : null,
  };
}

function nextStep({
  stage,
  parkedOn,
  client,
  round,
  waited,
  cameFrom,
  enteredOn,
}: {
  stage: Stage;
  /** "today" or "on 3 Nov". */
  parkedOn: string | null;
  client: string;
  round: number;
  waited: number;
  /** Where it was before it last entered a stage. */
  cameFrom: (s: Stage) => Stage | null;
  /** When it last entered a stage: "today" or "on 15 Dec". */
  enteredOn: (s: Stage) => string | null;
}): NextStep {
  if (parkedOn) {
    return { text: { before: `Parked ${parkedOn}, so it is out of everyone's rows.` }, moves: [], hint: null };
  }
  const since = (s: Stage) => (enteredOn(s) ? ` ${enteredOn(s)}` : "");
  switch (stage) {
    case "brief":
      return { text: { before: `The brief came in${since("brief")}.` }, moves: NEXT_MOVES.brief, hint: null };
    case "making": {
      const from = cameFrom("making");
      const before =
        from === "with_client"
          ? `Back in Making${since("making")}, after changes in round ${round}.`
          : from === "done"
            ? `Reopened${since("making")}, back in Making.`
            : enteredOn("making")
              ? `Making started ${enteredOn("making")}.`
              : "Being made now.";
      return {
        text: { before },
        moves: NEXT_MOVES.making,
        hint: round > 0 ? `Sending it again starts round ${round + 1}.` : null,
      };
    }
    case "with_client":
      return {
        text:
          waited === 0
            ? { before: `Sent to ${client} today, revision round ${round}.` }
            : { before: `Sent to ${client}${since("with_client")}. Waiting `, strong: plural(waited, "day"), after: `, revision round ${round}.` },
        moves: NEXT_MOVES.with_client,
        hint: `Asked for changes moves it back to Making; sending it again starts round ${round + 1}.`,
      };
    case "done":
      return {
        text: { before: `Done${since("done")}${round > 0 ? `, after ${plural(round, "round")} with the client` : ""}.` },
        moves: NEXT_MOVES.done,
        hint: null,
      };
  }
}

/** Owner-only numbers. Called only after the role check above. */
async function loadJobMoney(jobId: string, today: Date): Promise<JobMoney> {
  const job = await db.job.findUniqueOrThrow({
    where: { id: jobId },
    select: {
      stage: true,
      agreedAmount: true,
      payments: { orderBy: [{ date: "desc" }, { id: "desc" }], select: { id: true, amount: true, method: true, date: true, note: true } },
      stageEvents: { where: { to: "done" }, select: { to: true, at: true } },
    },
  });
  const bal = balance(job.agreedAmount, job.payments);
  const received = job.agreedAmount - bal;
  const lastDone = job.stageEvents.reduce<Date | null>((last, e) => (!last || e.at > last ? e.at : last), null);
  return {
    agreed: job.agreedAmount,
    received,
    balance: bal,
    percent: job.agreedAmount > 0 ? Math.max(0, Math.min(100, Math.round((received / job.agreedAmount) * 100))) : 0,
    overdueDays:
      isOverdue(job.stage, job.stageEvents, bal, today) && lastDone ? daysBetween(agencyDateOf(lastDone), today) : null,
    payments: job.payments.map((p) => ({
      id: p.id,
      on: formatDayMonth(p.date),
      method: METHOD_LABEL[p.method],
      amount: p.amount,
      note: p.note,
    })),
  };
}
