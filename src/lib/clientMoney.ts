import "server-only";
import { db } from "./db";
import { agencyToday } from "./dates";
import { clientMoney, type ClientMoney } from "./derive";
import type { Viewer } from "./viewer";

export type { ClientMoney };

/**
 * Money per client, by the rules in derive.ts. Owner only: for staff this
 * reads nothing from the database and returns null, so no figure can reach a
 * staff browser. Pass ids to read only some clients.
 */
export async function loadClientMoney(viewer: Viewer, clientIds?: string[]): Promise<Map<string, ClientMoney> | null> {
  if (viewer.role !== "owner") return null;
  const today = agencyToday();
  const jobs = await db.job.findMany({
    where: clientIds ? { clientId: { in: clientIds } } : {},
    select: {
      clientId: true,
      stage: true,
      parkedAt: true,
      agreedAmount: true,
      payments: { select: { amount: true, date: true } },
      stageEvents: { where: { to: "done" }, select: { to: true, at: true } },
    },
  });
  const byClient = new Map<string, Parameters<typeof clientMoney>[0]>();
  for (const j of jobs) {
    const list = byClient.get(j.clientId) ?? [];
    list.push({ stage: j.stage, parked: !!j.parkedAt, agreed: j.agreedAmount, payments: j.payments, events: j.stageEvents });
    byClient.set(j.clientId, list);
  }
  const ids = clientIds ?? [...byClient.keys()];
  return new Map(ids.map((id) => [id, clientMoney(byClient.get(id) ?? [], today)]));
}
