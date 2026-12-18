"use client";

import type { KeyboardEvent } from "react";
import { saveClientDetails } from "@/app/(app)/clients/[id]/actions";
import { Button, LinkButton } from "@/components/Button";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { HeightTween } from "@/components/HeightTween";
import { PageTitle } from "@/components/PageTitle";
import { Panel, PanelLabel } from "@/components/Panel";
import { NewJobForm } from "@/components/home/NewJob";
import { useJobForm } from "@/components/job/useJobForm";
import { CONTACT_MAX, KIND_MAX } from "@/lib/client";
import type { NewJobChoices } from "@/lib/home";
import { CLIENT_MAX } from "@/lib/jobFields";
import { FORM_ID, NewJobButton, useClientForms } from "./ClientForms";
import styles from "./client.module.css";

type Details = { id: string; name: string; kind: string; contact: string };

type Props = {
  client: Details & { tag: string; sentence: string };
  newJob: NewJobChoices;
  isOwner: boolean;
};

/** "Lost.", "Stuck.": big titles end in a full stop. A client's name does too. */
const withStop = (title: string) => (/[.!?]$/.test(title) ? title : `${title}.`);

/**
 * The client's name, since when, what they are and who to talk to. On the
 * right, the one large button: New job, for this client. "Edit details"
 * opens their name, kind and contact in place. Both forms open under the title.
 */
export function ClientHero({ client, newJob, isOwner }: Props) {
  const forms = useClientForms();
  const editing = forms.open === "details";

  return (
    <>
      <section className={styles.hero} aria-label="This client">
        <PageTitle title={withStop(client.name)} long tag={client.tag} tagAt={0.06} className={styles.heroTitle}>
          {client.sentence}
        </PageTitle>
        <div className={styles.heroSide}>
          <LinkButton
            aria-expanded={editing}
            aria-controls={FORM_ID.details}
            onClick={(e) => (editing ? forms.close() : forms.show("details", e.currentTarget))}
          >
            Edit details
          </LinkButton>
          <NewJobButton large />
        </div>
      </section>

      {/* What's below makes room as a form opens under the title, rather than jumping. */}
      <HeightTween value={forms.open ?? "shut"}>
        {forms.open === "newJob" && (
          <div className={styles.formSlot}>
            <NewJobForm id={FORM_ID.newJob} choices={newJob} isOwner={isOwner} onClose={forms.close} fixedClient={{ id: client.id, name: client.name }} />
          </div>
        )}
        {editing && <DetailsForm client={client} onClose={forms.close} />}
      </HeightTween>
    </>
  );
}

/** Name, what they are, who to talk to. Anyone may change them; the name stays unique ignoring case. */
function DetailsForm({ client, onClose }: { client: Details; onClose: () => void }) {
  const { onSubmit, pending, error, label } = useJobForm(saveClientDetails, onClose);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <Panel
      as="section"
      padded
      id={FORM_ID.details}
      aria-labelledby={`${FORM_ID.details}-title`}
      className={`${fieldStyles.reveal} ${styles.formSlot}`}
    >
      <PanelLabel id={`${FORM_ID.details}-title`}>Their details</PanelLabel>
      <form onSubmit={onSubmit} onKeyDown={onKeyDown} className={styles.form}>
        <input type="hidden" name="clientId" value={client.id} />
        {/* What the details said when the form opened: if someone else changes them meanwhile, the save is refused. */}
        <input type="hidden" name="wasName" value={client.name} />
        <input type="hidden" name="wasKind" value={client.kind} />
        <input type="hidden" name="wasContact" value={client.contact} />
        <div className={fieldStyles.row}>
          <Field label="Name" grow>
            <input name="name" defaultValue={client.name} required maxLength={CLIENT_MAX} autoComplete="off" autoFocus className={fieldStyles.input} />
          </Field>
          <Field label="What they are" grow>
            <input name="kind" defaultValue={client.kind} maxLength={KIND_MAX} autoComplete="off" placeholder="Jewellery shop" className={fieldStyles.input} />
          </Field>
          <Field label="Who to talk to" grow>
            <input
              name="contact"
              defaultValue={client.contact}
              maxLength={CONTACT_MAX}
              autoComplete="off"
              placeholder="Venkatesh, owner"
              className={fieldStyles.input}
            />
          </Field>
        </div>
        <div className={fieldStyles.actions}>
          <Button type="submit" variant="primary" disabled={pending} aria-busy={pending}>
            {label("Save details")}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <span className={styles.formHint}>Who to talk to shows under their name, so anyone can pick up the phone.</span>
        </div>
        <FormError>{error}</FormError>
      </form>
    </Panel>
  );
}
