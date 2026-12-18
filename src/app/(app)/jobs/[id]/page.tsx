import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Divider } from "@/components/Divider";
import { OwnerOnly } from "@/components/OwnerOnly";
import { BriefPanel } from "@/components/job/BriefPanel";
import { FilesPanel } from "@/components/job/FilesPanel";
import { HistoryPanel } from "@/components/job/HistoryPanel";
import { JobHero } from "@/components/job/JobHero";
import { MoneyPanel } from "@/components/job/MoneyPanel";
import { PeoplePanel } from "@/components/job/PeoplePanel";
import { StagePanel } from "@/components/job/StagePanel";
import styles from "@/components/job/job.module.css";
import { findJobTitle, loadJob } from "@/lib/job";
import { findViewer, getViewer } from "@/lib/viewer";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  // No job names for anyone who isn't signed in.
  if (!(await findViewer())) return { title: "Job" };
  return { title: (await findJobTitle(id)) ?? "Not here" };
}

/**
 * A job's own page. Its first job: find the Final and the latest files in
 * seconds. Then where it is and what's next; then the brief, how it moved and
 * who's on it. Money is the owner's alone, filtered in the loader.
 */
export default async function JobPage({ params }: Props) {
  const { id } = await params;
  const viewer = await getViewer();
  const job = await loadJob(viewer, id);
  if (!job) notFound();

  return (
    <>
      <JobHero job={job} />
      <Divider />
      <div className={styles.columns}>
        <div className={styles.main}>
          <FilesPanel job={job} />
          <StagePanel job={job} />
          <div className={styles.pair}>
            <BriefPanel jobId={job.id} brief={job.brief} />
            <HistoryPanel history={job.history} />
          </div>
        </div>
        <div className={styles.side}>
          <PeoplePanel jobId={job.id} lead={job.lead} helpers={job.helpers} team={job.team} />
          <OwnerOnly viewer={viewer}>{job.money && <MoneyPanel jobId={job.id} money={job.money} />}</OwnerOnly>
        </div>
      </div>
    </>
  );
}
