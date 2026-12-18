import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/Crumbs";
import { Divider } from "@/components/Divider";
import { OwnerOnly } from "@/components/OwnerOnly";
import { ClientFiles } from "@/components/client/ClientFiles";
import { ClientForms } from "@/components/client/ClientForms";
import { ClientHero } from "@/components/client/ClientHero";
import { JobsTable } from "@/components/client/JobsTable";
import { MoneyStrip } from "@/components/client/MoneyStrip";
import { PaymentsPanel } from "@/components/client/PaymentsPanel";
import styles from "@/components/client/client.module.css";
import { loadNewJobChoices } from "@/lib/home";
import { findViewer, getViewer } from "@/lib/viewer";
import { findClientName, loadClient } from "./load";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  // No client names for anyone who isn't signed in.
  if (!(await findViewer())) return { title: "Client" };
  return { title: (await findClientName(id)) ?? "Not here" };
}

/**
 * One client: who they are and who to talk to, what we're making for them,
 * their files, and (for the owner alone, filtered in the loader) what they've
 * been billed, what they've paid and what is still due.
 */
export default async function ClientPage({ params }: Props) {
  const { id } = await params;
  const viewer = await getViewer();
  const [client, newJob] = await Promise.all([loadClient(viewer, id), loadNewJobChoices(viewer)]);
  if (!client) notFound();
  const { money } = client;
  // Only what the hero shows: it is a client component, so its props travel to the browser.
  const hero = { id: client.id, name: client.name, kind: client.kind, contact: client.contact, tag: client.tag, sentence: client.sentence };

  return (
    <ClientForms>
      <Crumbs trail={[{ href: "/clients", label: "Clients" }]} here={client.name} />
      <ClientHero client={hero} newJob={newJob} isOwner={viewer.role === "owner"} />

      <Divider />
      <OwnerOnly viewer={viewer}>
        {money && (
          <>
            <MoneyStrip money={money} />
            <Divider />
          </>
        )}
      </OwnerOnly>

      <JobsTable
        name={client.name}
        jobs={client.jobs}
        meta={client.jobsMeta}
        money={money && { billed: money.billed, due: money.due, parked: money.parked }}
      />

      <Divider />
      <div className={styles.bottom}>
        <ClientFiles clientId={client.id} name={client.name} files={client.files} />
        <OwnerOnly viewer={viewer}>{money && <PaymentsPanel payments={money.payments} />}</OwnerOnly>
      </div>
    </ClientForms>
  );
}
