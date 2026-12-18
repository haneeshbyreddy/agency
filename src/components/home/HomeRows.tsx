"use client";

import type { ReactNode } from "react";
import { RiseOnce } from "@/components/RiseOnce";

/**
 * Home's rows: they rise once per visit, and when Home refreshes, the chips
 * slide to their new places (FLIP, keyed in PersonRow). useFlip measures a
 * row that is still rising where it will land, so a refresh soon after
 * arriving doesn't slide everything by the rise.
 */
export function HomeRows({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <RiseOnce name="home" flip className={className} aria-label="Who's doing what">
      {children}
    </RiseOnce>
  );
}
