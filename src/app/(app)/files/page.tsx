import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { PageHead, pageHeadStyles } from "@/components/PageHead";
import { FileSearch } from "@/components/files/FileSearch";
import styles from "@/components/files/files.module.css";
import { kindsOnOffer, readFilters, tagWords } from "@/lib/fileSearch";
import { requireUser } from "@/lib/viewer";
import { findClient, loadFiles } from "./loadFiles";

export const metadata = { title: "Files" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * Every file on every job, found in seconds by its name, its job or its
 * client. The address carries the search (`/files?q=launch`), so the header's
 * search box and a link from WhatsApp both open straight onto the results.
 */
export default async function FilesPage({ searchParams }: Props) {
  const viewer = await requireUser();
  const [params, files] = await Promise.all([searchParams, loadFiles(viewer)]);
  const kinds = kindsOnOffer(files);
  const asked = readFilters(params, kinds);
  // A client link that names no client is dropped, not shown as an empty filter.
  const client = asked.clientId ? await findClient(asked.clientId) : null;
  const initial = { ...asked, clientId: client?.id ?? null };
  const finals = files.filter((f) => f.isFinal).length;

  return (
    <>
      <section className={pageHeadStyles.row} aria-label="Files">
        <PageHead name="Files" tag={tagWords(files.length, finals)} sticker="folder">
          Every file on every job, in one search.
        </PageHead>
      </section>

      {files.length === 0 ? (
        <div className={styles.empty}>
          <EmptyState action={<ButtonLink href="/">Back to Today</ButtonLink>}>
            No files yet. Each job keeps its own: open a job and paste its Drive or Figma link there.
          </EmptyState>
        </div>
      ) : (
        <FileSearch files={files} kinds={kinds} initial={initial} clientName={client?.name ?? null} />
      )}

      <p className={styles.footnote}>Heavy video stays in Drive. The job keeps the link, so search still finds it.</p>
    </>
  );
}
