import { AppHeader } from "@/components/AppHeader";
import { ButtonLink } from "@/components/Button";
import { PageTitle } from "@/components/PageTitle";
import { findViewer } from "@/lib/viewer";
import layout from "./(app)/layout.module.css";
import styles from "./not-found.module.css";

export const metadata = { title: "Not here" };

export default async function NotFound() {
  const viewer = await findViewer();
  return (
    <div className={layout.page}>
      {viewer && <AppHeader viewer={viewer} />}
      <main className={`${layout.main} ${styles.main}`}>
        <PageTitle title="Lost." tag="Nothing at this address" tagAt={1.2}>
          It may have moved, or it isn&apos;t built yet.
        </PageTitle>
        <ButtonLink href="/" variant="primary" className={styles.back}>
          Back to Today
        </ButtonLink>
      </main>
    </div>
  );
}
