import Form from "next/form";
import Link from "next/link";
import type { ClientPageData } from "@/app/(app)/clients/[id]/load";
import { EmptyState } from "@/components/EmptyState";
import { fieldStyles } from "@/components/Field";
import { FileRow } from "@/components/FileRow";
import { Panel, PanelLabel } from "@/components/Panel";
import { Sticker } from "@/components/Sticker";
import { KIND_LABEL } from "@/lib/files";
import styles from "./client.module.css";

/**
 * "Where is that file": a search that looks only through this client's files
 * (on the Files page), and the Final of each job, newest first, one click
 * from opening.
 */
export function ClientFiles({ clientId, name, files }: { clientId: string; name: string; files: ClientPageData["files"] }) {
  const all = `/files?client=${encodeURIComponent(clientId)}`;
  return (
    <Panel as="section" padded aria-labelledby="client-files-title">
      <Sticker name="folder" tilt={9} className={styles.corner} style={{ right: -16, top: -34 }} />
      <div className={styles.panelHead}>
        <PanelLabel id="client-files-title">Files</PanelLabel>
        {files.total > 0 && <span className={styles.count}>{files.count}</span>}
      </div>

      {files.total === 0 ? (
        <div className={styles.filesEmpty}>
          <EmptyState bare>
            No files yet. Files live on each job: open one and paste a Drive or Figma link, and it shows up here.
          </EmptyState>
        </div>
      ) : (
        <>
          <Form action="/files" role="search" className={styles.search}>
            <input type="hidden" name="client" value={clientId} />
            <label htmlFor="client-file-search" className="visually-hidden">
              Search the files for {name}
            </label>
            <input
              id="client-file-search"
              type="search"
              name="q"
              autoComplete="off"
              placeholder="Search this client's files"
              className={`${fieldStyles.input} ${styles.searchInput}`}
            />
          </Form>

          <p className={styles.listLabel}>{files.showingFinals ? "The Final file of each job" : "The newest files. No job has a Final yet."}</p>
          <ul className={styles.fileList}>
            {files.shown.map((f) => (
              <FileRow
                key={f.id}
                name={f.name}
                href={f.href}
                kind={f.kind}
                isFinal={f.isFinal}
                meta={[
                  <Link key="job" href={`/jobs/${f.jobId}`} className={styles.metaLink}>
                    {f.jobTitle}
                  </Link>,
                  KIND_LABEL[f.kind],
                  f.on,
                ]}
              />
            ))}
          </ul>

          <div className={styles.filesFoot}>
            <Link href={all} className={styles.footLink}>
              {files.total === 1 ? "See it in Files" : `See all ${files.total} files`}
            </Link>
            {files.moreFinals > 0 && (
              <Link href={`${all}&final=1`} className={styles.footLink}>
                Every Final ({files.moreFinals} more)
              </Link>
            )}
          </div>
        </>
      )}
    </Panel>
  );
}
