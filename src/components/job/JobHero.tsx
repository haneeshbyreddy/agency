import { Crumbs } from "@/components/Crumbs";
import type { JobData } from "@/lib/job";
import { EditableHero } from "./EditableHero";

/** Where you are, the job's name, its stage and when it's due. The name and deadline are edited in place. */
export function JobHero({ job }: { job: JobData }) {
  const clientHref = `/clients/${job.clientId}`;
  return (
    <>
      <Crumbs
        trail={[
          { href: "/", label: "Home" },
          { href: clientHref, label: job.clientName },
        ]}
        here={job.title}
      />

      <EditableHero
        jobId={job.id}
        title={job.title}
        deadline={job.deadline}
        clientHref={clientHref}
        clientName={job.clientName}
        tag={job.tag}
        when={job.when}
        canPark={!job.parked && job.stage !== "done"}
        // A Done job's sentence says when it was done, not when it's due.
        canChangeDeadline={job.stage !== "done"}
      />
    </>
  );
}
