"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Not a motion: how stale Home may be before coming back to it fetches it again. */
const AT_MOST_EVERY_MS = 30_000;

/**
 * Home is the page people leave open. Coming back to its tab fetches it again,
 * so it shows what changed while you were away: the chips slide to their new
 * places (PersonRow's FLIP keys), a changed stage crossfades, a changed figure
 * slides. At most once every 30 seconds, so flicking between tabs costs nothing.
 * Draws nothing.
 */
export function HomeRefresh() {
  const router = useRouter();

  useEffect(() => {
    let last = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < AT_MOST_EVERY_MS) return;
      last = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  return null;
}
