import "server-only";
import type { ReactNode } from "react";
import type { Viewer } from "@/lib/viewer";

/**
 * Renders nothing for staff. This only hides markup: the data behind it must
 * also be filtered on the server (loaders return null for staff), so it never
 * reaches a staff browser at all.
 */
export function OwnerOnly({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  return viewer.role === "owner" ? <>{children}</> : null;
}
