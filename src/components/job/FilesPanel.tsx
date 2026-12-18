import { FileRow } from "@/components/FileRow";
import { Panel, PanelLabel } from "@/components/Panel";
import { Sticker } from "@/components/Sticker";
import { plural } from "@/lib/dates";
import type { JobData, JobFile } from "@/lib/job";
import { AddFileLink } from "./AddFileLink";
import { MakeFinal } from "./MakeFinal";
import styles from "./job.module.css";

/** How many of the newest files show before the rest fold away. */
const LATEST = 5;

/**
 * The page's first job: the Final and the latest files, found in seconds.
 * The Final is pinned on top; the rest are newest first.
 */
export function FilesPanel({ job }: { job: JobData }) {
  const final = job.files.find((f) => f.isFinal);
  const rest = job.files.filter((f) => !f.isFinal);
  const latest = rest.slice(0, LATEST);
  const older = rest.slice(LATEST);
  const count =
    job.files.length === 0
      ? "Nothing here yet"
      : `${plural(job.files.length, "file")} · ${final ? "one is Final" : "no Final yet"}`;

  const row = (f: JobFile) => (
    <FileRow key={f.id} {...f} action={<MakeFinal jobId={job.id} fileId={f.id} name={f.name} />} />
  );

  return (
    <Panel as="section" padded aria-labelledby="files-title">
      <Sticker name="folder" tilt={9} className={styles.corner} style={{ right: -16, top: -34 }} />
      <div className={styles.panelHead}>
        <PanelLabel id="files-title">Files</PanelLabel>
        <span className={styles.count}>{count}</span>
      </div>

      {job.files.length > 0 && (
        <ul className={styles.fileList}>
          {final && row(final)}
          {latest.map(row)}
        </ul>
      )}

      {older.length > 0 && (
        <details className={styles.older}>
          <summary className={styles.olderSummary}>Show {plural(older.length, "older file")}</summary>
          <ul className={styles.fileList}>{older.map(row)}</ul>
        </details>
      )}

      <AddFileLink jobId={job.id} />
    </Panel>
  );
}
