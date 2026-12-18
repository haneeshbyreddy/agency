import { AppHeader } from "@/components/AppHeader";
import { Lost } from "@/components/Lost";
import { findViewer } from "@/lib/viewer";
import layout from "./(app)/layout.module.css";

export const metadata = { title: "Not here" };

/** An address that matches no page. Pages inside the app use (app)/not-found.tsx, which keeps their layout. */
export default async function NotFound() {
  const viewer = await findViewer();
  return (
    <div className={layout.page}>
      {viewer && <AppHeader viewer={viewer} />}
      <main id="main" className={layout.main}>
        <Lost />
      </main>
    </div>
  );
}
