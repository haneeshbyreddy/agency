import Link from "next/link";
import type { JobData } from "@/lib/job";
import { EditableHero } from "./EditableHero";
import styles from "./job.module.css";

/** Where you are, the job's name, its stage and when it's due. The name and deadline are edited in place. */
export function JobHero({ job }: { job: JobData }) {
  const clientHref = `/clients/${job.clientId}`;
  return (
    <>
      <nav aria-label="Where you are" className={styles.crumbs}>
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href={clientHref}>{job.clientName}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{job.title}</span>
      </nav>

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
