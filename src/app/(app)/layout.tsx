import { AppHeader } from "@/components/AppHeader";
import { getViewer } from "@/lib/viewer";
import styles from "./layout.module.css";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  return (
    <div className={styles.page}>
      <AppHeader viewer={viewer} />
      <main className={styles.main}>{children}</main>
    </div>
  );
}
