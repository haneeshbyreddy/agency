"use client";

import PageError from "./(app)/error";
import layout from "./(app)/layout.module.css";

/**
 * A failure above the app's pages, such as reading who is signed in: the same
 * "Stuck." with Try again and Back to Today, on the page's own frame. There
 * is no header, since it needs the very read that failed.
 */
export default function RootError(props: { error: unknown; retry: () => void }) {
  return (
    <div className={layout.page}>
      <main className={layout.main}>
        <PageError {...props} />
      </main>
    </div>
  );
}
