import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "./db";

export type Viewer = {
  id: string;
  name: string;
  initials: string;
  role: "owner" | "staff";
};

/** The signed-in person, read fresh from the database, or null. */
export const findViewer = cache(async (): Promise<Viewer | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return db.person.findFirst({
    where: { id, active: true },
    select: { id: true, name: true, initials: true, role: true },
  });
});

/** The signed-in person. Redirects to sign-in if there isn't one. */
export async function getViewer(): Promise<Viewer> {
  const viewer = await findViewer();
  if (!viewer) redirect("/signin");
  return viewer;
}

export const isOwner = (viewer: Viewer) => viewer.role === "owner";
