import { EmptyState } from "@/components/EmptyState";
import { FileRow } from "@/components/FileRow";
import { Fold } from "@/components/Fold";
import { Panel, PanelLabel } from "@/components/Panel";
import { Sticker } from "@/components/Sticker";
import { plural } from "@/lib/dates";
import type { JobData, JobFile } from "@/lib/job";
import { AddFileLink } from "./AddFileLink";
import { FileFlip } from "./FileFlip";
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
  const shown = final ? [final, ...latest] : latest;

  const row = (f: JobFile) => (
    <FileRow key={f.id} {...f} action={<MakeFinal jobId={job.id} fileId={f.id} name={f.name} />} />
  );

  return (
    <Panel as="section" padded aria-labelledby="files-title">
      <Sticker name="folder" tilt={9} className={styles.corner} style={{ right: -16, top: -34 }} />
      <div className={styles.panelHead}>
        <PanelLabel id="files-title">Files</PanelLabel>
        {job.files.length > 0 && (
          <span className={styles.count}>
            {plural(job.files.length, "file")} · {final ? "one is Final" : "no Final yet"}
          </span>
        )}
      </div>

      {/* Always there, so the first file in fades in like any other. */}
      <FileFlip order={[...shown, ...older].map((f) => f.id)} finalId={final?.id ?? null}>
        {job.files.length === 0 ? (
          <EmptyState inline>No files yet. Links you paste below land here, newest first.</EmptyState>
        ) : (
          <ul className={styles.fileList}>{shown.map(row)}</ul>
        )}

        {older.length > 0 && (
          <Fold label={`Show ${plural(older.length, "older file")}`} className={styles.older}>
            <ul className={styles.fileList}>{older.map(row)}</ul>
          </Fold>
        )}
      </FileFlip>

      <AddFileLink jobId={job.id} />
    </Panel>
  );
}
