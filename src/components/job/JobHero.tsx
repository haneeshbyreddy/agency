import Link from "next/link";
import { Highlight } from "@/components/Highlight";
import { PageTitle } from "@/components/PageTitle";
import type { JobData } from "@/lib/job";
import { ParkForm } from "./ParkForm";
import styles from "./job.module.css";

/** "Today.", "Clients.": page titles end in a full stop. A job's name does too. */
const withStop = (title: string) => (/[.!?]$/.test(title) ? title : `${title}.`);

/** Where you are, the job's name, its stage and when it's due. */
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

      <section className={styles.hero} aria-label="This job">
        <PageTitle
          title={withStop(job.title)}
          long
          tag={job.tag.label}
          tagStage={job.tag.stage}
          tagAt={0.06}
          className={styles.heroTitle}
        >
          For{" "}
          <Link href={clientHref} className={styles.clientLink}>
            {job.clientName}
          </Link>
          , {job.when.needsYou ? <Highlight>{job.when.words}</Highlight> : job.when.words}.
        </PageTitle>

        {!job.parked && job.stage !== "done" && (
          <div className={styles.heroSide}>
            <ParkForm jobId={job.id} park />
          </div>
        )}
      </section>
    </>
  );
}
