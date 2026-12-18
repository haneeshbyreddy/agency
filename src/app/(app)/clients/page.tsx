import type { Metadata } from "next";
import { Divider } from "@/components/Divider";
import { EmptyState } from "@/components/EmptyState";
import { Highlight } from "@/components/Highlight";
import { PageTitle } from "@/components/PageTitle";
import { ClientCard } from "@/components/clients/ClientCard";
import { ClientGrid } from "@/components/clients/ClientGrid";
import { NewClient } from "@/components/clients/NewClient";
import styles from "@/components/clients/clients.module.css";
import { loadClientMoney } from "@/lib/clientMoney";
import { buildClientsPage, type ClientRow, type ClientsSentence } from "@/lib/clients";
import { agencyToday } from "@/lib/dates";
import { db } from "@/lib/db";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Clients" };

/**
 * Every client as a card: who leads their work, where it is, and for the
 * owner what they owe. The page reads only names, jobs and people; money
 * comes from loadClientMoney, which reads nothing at all for staff. All the
 * shaping and sorting is in src/lib/clients.ts, where it is tested.
 */
export default async function ClientsPage() {
  const viewer = await getViewer();
  const [rows, money] = await Promise.all([
    db.client.findMany({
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
            leadId: true,
            lead: { select: { name: true, initials: true } },
            helpers: { select: { personId: true } },
            // Only the moves into Done: "Last done 12 Nov" on a quiet client's card.
            stageEvents: { where: { to: "done" }, select: { at: true } },
          },
        },
      },
    }) satisfies Promise<ClientRow[]>,
    loadClientMoney(viewer),
  ]);
  const page = buildClientsPage(rows, money, viewer, agencyToday());

  return (
    <>
      <NewClient
        title={
          <PageTitle title="Clients." tag={page.tag} tagAt={2}>
            <Sentence sentence={page.sentence} />
          </PageTitle>
        }
        hint={viewer.role === "owner" ? "Money lines show only for you" : null}
        existing={rows.map((r) => ({ id: r.id, name: r.name }))}
      />

      <Divider />
      {page.cards.length > 0 ? (
        <ClientGrid orders={page.orders} items={page.cards.map((card) => ({ id: card.id, card: <ClientCard card={card} /> }))} />
      ) : (
        <div className={styles.empty}>
          <EmptyState>No clients yet. Add the first with New client, or name one when you start a job.</EmptyState>
        </div>
      )}
    </>
  );
}

/** Pink only on the overdue part, and only when something is overdue. */
function Sentence({ sentence }: { sentence: ClientsSentence }) {
  if (sentence.kind === "yours") return sentence.text;
  if (sentence.kind === "nothing-due") return "Nothing is due from anyone.";
  return (
    <>
      {sentence.due} due,{" "}
      {sentence.overdue ? (
        <Highlight dot draw>
          {sentence.overdue} of it overdue
        </Highlight>
      ) : (
        "none of it overdue"
      )}
      .
    </>
  );
}
