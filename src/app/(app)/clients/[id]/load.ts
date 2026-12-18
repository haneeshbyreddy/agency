import "server-only";
import { cache } from "react";
import type { FileKind, PaymentMethod } from "@/generated/prisma/enums";
import {
  countJobs,
  deadlineCell,
  filesCount,
  groupOf,
  isEarlierYear,
  jobsMeta,
  lastInto,
  overdueSummary,
  paymentChoices,
  shortDate,
  sinceTag,
  sortJobs,
  stageNote,
  titleSentence,
  type JobFacts,
  type JobMoneyLine,
  type PaymentChoice,
} from "@/lib/client";
import { agencyDateOf, agencyToday, isoDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { balance, clientMoney, isOverdue } from "@/lib/derive";
import type { StageTone } from "@/lib/stages";
import type { Viewer } from "@/lib/viewer";

// The loader for a client's own page. The rules it applies are plain
// functions in src/lib/client.ts (tested there); this file only reads the
// database. Money is read only for the owner: for staff no amount, balance or
// payment is selected at all, so none can reach a staff browser.

export type ClientJobRow = {
  id: string;
  title: string;
  stage: StageTone;
  /** "3 days · round 2", "12 Nov", "3 Nov · in Making". */
  note: string | null;
  done: boolean;
  /** "Anjali", or "Anjali (you)" for the viewer. */
  lead: string;
  deadline: { text: string; soft: boolean };
  /** A done job from an earlier year, folded away under the table. */
  earlier: boolean;
  /** Owner only. Never set for staff. */
  money?: { agreed: number; balance: number; overdue: boolean; counted: boolean };
};

export type ClientFile = {
  id: string;
  name: string;
  href: string | null;
  kind: FileKind;
  isFinal: boolean;
  jobId: string;
  jobTitle: string;
  /** "12 Nov" */
  on: string;
};

export type ClientPayment = { id: string; on: string; jobId: string; jobTitle: string; method: string; amount: number; note: string };

/** The owner's strip, payments and Record payment form. Only ever built for the owner. */
export type ClientMoneyView = {
  billed: number;
  received: number;
  due: number;
  /** Jobs whose money counts (not parked). */
  counted: number;
  parked: number;
  /** "12 Dec": the latest payment on any of their jobs. */
  lastPaid: string | null;
  overdue: { amount: number; on: string } | null;
  payments: ClientPayment[];
  choices: PaymentChoice[];
  /** "2026-12-18", the latest date a payment can have. */
  today: string;
};

export type ClientPageData = {
  id: string;
  name: string;
  kind: string;
  contact: string;
  tag: string;
  sentence: string;
  jobsMeta: string;
  jobs: ClientJobRow[];
  files: {
    count: string;
    total: number;
    /** The Final of each job, newest first; or, when no job has one yet, the newest files. */
    shown: ClientFile[];
    showingFinals: boolean;
    /** Finals beyond the ones shown. */
    moreFinals: number;
  };
  /** Only ever set for the owner, and only once the client has a job. */
  money: ClientMoneyView | null;
};

const METHOD_LABEL: Record<PaymentMethod, string> = { upi: "UPI", bank: "Bank", cheque: "Cheque", cash: "Cash" };

/** How many Finals the Files panel lists before pointing to the Files page. */
const FINALS_SHOWN = 5;

/** Just the name, for the browser tab. */
export const findClientName = cache(async (id: string) => {
  const client = await db.client.findUnique({ where: { id }, select: { name: true } });
  return client?.name ?? null;
});

export async function loadClient(viewer: Viewer, id: string): Promise<ClientPageData | null> {
  const today = agencyToday();
  const owner = viewer.role === "owner";
  const fileWhere = { job: { clientId: id } };
  const fileSelect = {
    id: true,
    name: true,
    kind: true,
    url: true,
    isFinal: true,
    at: true,
    job: { select: { id: true, title: true } },
  } as const;

  // No money in here: amounts and payments are read below, for the owner only.
  const [client, fileTotal, filedJobs, finals, newest] = await Promise.all([
    db.client.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        kind: true,
        contact: true,
        since: true,
        jobs: {
          select: {
            id: true,
            title: true,
            stage: true,
            deadline: true,
            parkedAt: true,
            lead: { select: { id: true, name: true } },
            stageEvents: { select: { to: true, at: true } },
          },
        },
      },
    }),
    db.file.count({ where: fileWhere }),
    db.file.findMany({ where: fileWhere, distinct: ["jobId"], select: { jobId: true } }),
    db.file.findMany({ where: { ...fileWhere, isFinal: true }, orderBy: { at: "desc" }, select: fileSelect }),
    db.file.findMany({ where: fileWhere, orderBy: { at: "desc" }, take: 3, select: fileSelect }),
  ]);
  if (!client) return null;

  const jobs = sortJobs(client.jobs.map((j) => ({ ...j, events: j.stageEvents })));
  // A client with no jobs has no money to show: nothing billed, nothing to record a payment against.
  const money = owner && jobs.length > 0 ? await loadMoney(id, jobs, today) : null;
  const owing = new Map(money?.lines.map((l) => [l.id, l]) ?? []);

  const rows: ClientJobRow[] = jobs.map((j) => {
    const line = owing.get(j.id);
    return {
      id: j.id,
      title: j.title,
      stage: j.parkedAt ? "parked" : j.stage,
      note: stageNote(j, today),
      done: groupOf(j) === "done",
      lead: j.lead.id === viewer.id ? `${j.lead.name} (you)` : j.lead.name,
      deadline: deadlineCell(j, today),
      // An old job still owing stays in view for the owner. Staff fold by year
      // alone, so which rows fold says nothing to them about money.
      earlier: isEarlierYear(j, today) && !(line && line.balance > 0),
      ...(line && {
        money: { agreed: line.agreed, balance: line.balance, overdue: line.overdue, counted: !line.parked },
      }),
    };
  });

  const counts = countJobs(jobs, today);
  const file = (f: (typeof finals)[number]): ClientFile => ({
    id: f.id,
    name: f.name,
    href: f.url,
    kind: f.kind,
    isFinal: f.isFinal,
    jobId: f.job.id,
    jobTitle: f.job.title,
    on: shortDate(agencyDateOf(f.at), today),
  });

  return {
    id: client.id,
    name: client.name,
    kind: client.kind,
    contact: client.contact,
    tag: sinceTag(client.since),
    sentence: titleSentence({ kind: client.kind, contact: client.contact, counts }),
    jobsMeta: jobsMeta(counts),
    jobs: rows,
    files: {
      count: filesCount(fileTotal, filedJobs.length),
      total: fileTotal,
      shown: finals.length > 0 ? finals.slice(0, FINALS_SHOWN).map(file) : newest.map(file),
      showingFinals: finals.length > 0,
      moreFinals: Math.max(0, finals.length - FINALS_SHOWN),
    },
    money: money?.view ?? null,
  };
}

/** Owner-only numbers. Called only after the role check above. */
async function loadMoney(clientId: string, jobs: JobFacts[], today: Date) {
  const rows = await db.job.findMany({
    where: { clientId },
    select: {
      id: true,
      agreedAmount: true,
      payments: { select: { id: true, amount: true, method: true, date: true, note: true } },
    },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));

  // In table order, so the payment form's choices break ties the same way.
  const lines = jobs.map((j) => {
    const row = byId.get(j.id)!;
    const bal = balance(row.agreedAmount, row.payments);
    const doneAt = lastInto("done", j.events);
    return {
      id: j.id,
      title: j.title,
      agreed: row.agreedAmount,
      balance: bal,
      overdue: !j.parkedAt && isOverdue(j.stage, j.events, bal, today),
      doneAt,
      parked: !!j.parkedAt,
    } satisfies JobMoneyLine & { agreed: number };
  });

  // The strip's figures use the same rule as Home and Clients, so they always agree.
  const totals = clientMoney(
    jobs.map((j) => {
      const row = byId.get(j.id)!;
      return { stage: j.stage, parked: !!j.parkedAt, agreed: row.agreedAmount, payments: row.payments, events: j.events };
    }),
    today,
  );

  const titles = new Map(jobs.map((j) => [j.id, j.title]));
  const payments: ClientPayment[] = rows
    .flatMap((r) => r.payments.map((p) => ({ ...p, jobId: r.id, jobTitle: titles.get(r.id) ?? "" })))
    .sort((a, b) => b.date.getTime() - a.date.getTime() || b.id.localeCompare(a.id))
    .map((p) => ({
      id: p.id,
      on: shortDate(p.date, today),
      jobId: p.jobId,
      jobTitle: p.jobTitle,
      method: METHOD_LABEL[p.method],
      amount: p.amount,
      note: p.note,
    }));

  const view: ClientMoneyView = {
    billed: totals.billed,
    received: totals.received,
    due: totals.due,
    counted: totals.jobs,
    parked: jobs.filter((j) => j.parkedAt).length,
    lastPaid: totals.lastPaid ? shortDate(totals.lastPaid, today) : null,
    overdue: overdueSummary(lines),
    payments,
    choices: paymentChoices(lines),
    today: isoDay(today),
  };
  return { lines, view };
}
