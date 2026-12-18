import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/viewer";
import styles from "./layout.module.css";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireUser();
  return (
    <div className={styles.page}>
      <AppHeader viewer={viewer} />
      <main id="main" className={styles.main}>
        {children}
      </main>
    </div>
  );
}
