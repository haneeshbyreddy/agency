"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/** How long the welcome moment stays before Home opens by itself (the Flows board: about 1.5 seconds). */
const MOMENT_MS = 1500;

/**
 * Opens Home on its own once the welcome moment has played. With Reduce
 * Motion there is no moment: Home opens at once. Without JavaScript the page
 * still works, with its Open Home link.
 */
export function OpenHomeSoon() {
  const router = useRouter();
  useEffect(() => {
    router.prefetch("/");
    const timer = setTimeout(() => router.replace("/"), prefersReducedMotion() ? 0 : MOMENT_MS);
    return () => clearTimeout(timer);
  }, [router]);
  return null;
}
