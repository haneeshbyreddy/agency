import { LoadingPanel, LoadingShape, PageLoading } from "@/components/PageLoading";
import styles from "@/components/home/home.module.css";
import { findViewer } from "@/lib/viewer";

/**
 * Home's loading state: a still headline, the owner's money strip (owners
 * only), then "Who's doing what" and its rows' panel, each where it will be.
 * Home sits in its own group, (home), so this wraps Home alone: at the top of
 * (app) it would stand in while any other page loads. The viewer is already
 * read for the header, so asking again costs nothing.
 */
export default async function Loading() {
  const viewer = await findViewer();
  return (
    <PageLoading head="headline" side={viewer?.role === "owner" ? [56, 15] : [26, 15, 15, 15]} label="Loading Today…">
      {viewer?.role === "owner" && (
        <div className={styles.ownerStrip}>
          <LoadingShape kind="bubble" />
          <div className={styles.cards}>
            <LoadingPanel height={136} />
            <LoadingPanel height={136} />
            <LoadingPanel height={136} />
          </div>
        </div>
      )}
      <div className={styles.who}>
        <LoadingShape kind="section" />
        <LoadingPanel rows={6} className={styles.rows} />
      </div>
    </PageLoading>
  );
}
