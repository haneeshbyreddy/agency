import "server-only";
import { cache } from "react";
import { agencyToday, dueWords, formatDeadline, isoDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { defaultLastDay, loadHandover } from "@/lib/identity";
import { closeProblem, MOVING_STAGES, roleProblem } from "@/lib/identityRules";
import {
  adjustmentLines,
  lastInWords,
  latestStamp,
  leaveHeadline,
  leaveHint,
  leftPercent,
  monthKey,
  nextSalaryWords,
  salaryHeadline,
  salaryLines,
  salaryNow,
  startMonths,
  statusSentence,
  statusWords,
  tagWords,
  whoWords,
  workWords,
} from "@/lib/person";
import { rulesFor } from "@/lib/history";
import { loadFirstOpenMonth, loadLeaveBalances, loadRulesLog, loadSalaryHistory } from "@/lib/rules";
import { STAGE_LABEL } from "@/lib/stages";
import type { Viewer } from "@/lib/viewer";

/** The name in the browser tab. Owners only (the caller checks). Cached: the layout's 404 check reads the same row. */
export const findPersonName = cache(async (id: string): Promise<string | null> => {
  const p = await db.person.findUnique({ where: { id }, select: { name: true, fullName: true } });
  return p ? p.fullName || p.name : null;
});

/**
 * Everything one person's page shows. Owner only: salaries are here, so the
 * caller must have checked requireOwner(). Null if there is nobody with this id.
 */
export async function loadPersonPage(viewer: Viewer, id: string) {
  const today = agencyToday();
  const year = today.getUTCFullYear();
  const person = await db.person.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      fullName: true,
      title: true,
      role: true,
      status: true,
      email: true,
      phone: true,
      joinedOn: true,
      invitedAt: true,
      firstSignInAt: true,
      closedAt: true,
      lastWorkingDay: true,
      updatedAt: true,
      invitedBy: { select: { id: true, name: true } },
      closedBy: { select: { id: true, name: true } },
    },
  });
  if (!person) return null;

  const moving = { stage: { in: MOVING_STAGES }, parkedAt: null };
  const [leads, helps, lastMark, salaries, firstOpen, balances, adjustments, log, activeOwners, handover] = await Promise.all([
    db.job.count({ where: { leadId: id, ...moving } }),
    db.jobHelper.count({ where: { personId: id, job: moving } }),
    db.attendance.findFirst({
      where: { personId: id, status: { in: ["in", "half"] }, date: { lte: today } },
      orderBy: { date: "desc" },
      select: { date: true, markedAt: true },
    }),
    loadSalaryHistory([id]),
    loadFirstOpenMonth(today),
    loadLeaveBalances([id], year, today),
    db.leaveAdjustment.findMany({
      where: { personId: id, year },
      orderBy: { createdAt: "desc" },
      select: { id: true, days: true, reason: true, createdAt: true, createdBy: { select: { id: true, name: true } } },
    }),
    // Only January's rules are needed (the year's paid leave), not its holidays.
    loadRulesLog(),
    db.person.count({ where: { role: "owner", status: "active" } }),
    loadHandover(id),
  ]);

  const isYou = viewer.id === id;
  const name = person.name;
  const fullName = person.fullName || person.name;
  const status = person.status;
  const leave = balances.get(id)!;
  const now = salaryNow(salaries, today);
  const adjustmentRows = adjustments.map((a) => ({ ...a, days: Number(a.days) }));
  const perYear = rulesFor(log, new Date(Date.UTC(year, 0, 1))).paidLeaveDaysPerYear;

  // Problems known before anyone presses anything: shown instead of the choice.
  const staffProblem = roleProblem({ from: person.role, to: "staff", status, activeOwners, isYou });
  const ownerProblem = roleProblem({ from: person.role, to: "owner", status, activeOwners, isYou });
  const cantClose =
    status === "closed"
      ? null
      : closeProblem({
          isYou,
          status,
          role: person.role,
          activeOwners,
          leads: [],
          handovers: {},
          takers: new Set(),
          lastWorkingDay: person.joinedOn,
          joinedOn: person.joinedOn,
        });

  return {
    id,
    isYou,
    name,
    fullName,
    status,
    tag: tagWords({ role: person.role, title: person.title, joinedOn: person.joinedOn, status, lastWorkingDay: person.lastWorkingDay }, today),
    sentence: statusSentence({ name, status }),
    side:
      status === "active"
        ? workWords({ leads, helps, lastIn: lastInWords(lastMark, today), joinedOn: person.joinedOn }, today)
        : [
            statusWords(
              {
                status,
                invitedAt: person.invitedAt,
                invitedBy: whoWords(person.invitedBy, viewer.id),
                closedAt: person.closedAt,
                closedBy: whoWords(person.closedBy, viewer.id),
                lastWorkingDay: person.lastWorkingDay,
              },
              today,
            ),
            status === "invited" && person.joinedOn > today ? `starts ${formatDeadline(person.joinedOn, today)}` : null,
          ]
            .filter(Boolean)
            .join(" · "),

    profile: {
      fullName,
      name,
      title: person.title,
      email: person.email ?? "",
      joinedOn: isoDay(person.joinedOn),
      phone: person.phone,
      updatedAt: person.updatedAt.toISOString(),
    },

    role: {
      value: person.role,
      // Staff can't be chosen for the only owner, or by an owner for themselves; nothing can be chosen for a closed login.
      problem: person.role === "owner" ? staffProblem : ownerProblem,
    },

    pay: {
      ...salaryHeadline(now, status === "closed" ? { lastWorkingDay: person.lastWorkingDay, today } : undefined),
      // A closed login is off the pay run whatever its history says is coming.
      next: status === "closed" ? null : nextSalaryWords(now.next),
      lines: salaryLines(salaries, viewer.id, today),
      // The pure history the form needs to explain a month it starts from.
      rows: salaries.map((s) => ({ monthlyAmount: s.monthlyAmount, effectiveMonth: s.effectiveMonth.toISOString(), createdAt: s.createdAt.toISOString() })),
      firstOpen: monthKey(firstOpen),
      months: startMonths(firstOpen),
      was: latestStamp(salaries),
    },

    leave: {
      year,
      // Before the year they join there is nothing to count: one line says when it starts.
      ...(person.joinedOn.getUTCFullYear() > year
        ? { figure: null, caption: leaveHint(leave, perYear, { name, joinedOn: person.joinedOn }), hint: null }
        : { ...leaveHeadline(leave), hint: leaveHint(leave, perYear, { name, joinedOn: person.joinedOn }) }),
      percent: leftPercent(leave),
      hasBar: leave.total > 0,
      lines: adjustmentLines(adjustmentRows, viewer.id, today),
      was: latestStamp(adjustmentRows),
    },

    login: {
      cantClose: cantClose?.problem ?? null,
      email: person.email ?? "",
      neverSignedIn: !person.firstSignInAt,
      leads: handover.leads.map((j) => ({
        id: j.id,
        title: j.title,
        about: [j.client.name, STAGE_LABEL[j.stage], j.deadline ? dueWords(j.deadline, today) : null].filter(Boolean).join(" · "),
      })),
      helps: handover.helps.length,
      team: handover.team.map((t) => ({ id: t.id, label: t.id === viewer.id ? `${t.name} (you)` : t.name })),
      // Today, or their first day if that hasn't come: a last day can't come before it.
      lastDay: isoDay(person.joinedOn > defaultLastDay() ? person.joinedOn : defaultLastDay()),
      firstDay: isoDay(person.joinedOn),
    },
  };
}

export type PersonPage = NonNullable<Awaited<ReturnType<typeof loadPersonPage>>>;
