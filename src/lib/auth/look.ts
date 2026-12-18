import "server-only";
import { db } from "../db";

// Who a session token belongs to, without the request around it (so it is
// tested on its own). src/lib/viewer.ts asks this on every request.

export type Viewer = {
  id: string;
  /** The short name on rows and chips. */
  name: string;
  fullName: string;
  initials: string;
  /** Their job title: "Designer". */
  title: string;
  role: "owner" | "staff";
  /** Their Google photo when they chose it, else null (initials). */
  image: string | null;
};

export type Look =
  | { kind: "in"; viewer: Viewer }
  /** No cookie, or a token we don't know. */
  | { kind: "out" }
  /** A session that has ended: expired, or its login was closed or isn't active. */
  | { kind: "ended" };

/** Who a session token belongs to, read fresh from the database. */
export async function lookUpToken(token: string | null, now = new Date()): Promise<Look> {
  if (!token) return { kind: "out" };
  const session = await db.session.findUnique({
    where: { sessionToken: token },
    select: {
      expires: true,
      person: {
        select: { id: true, name: true, fullName: true, initials: true, title: true, role: true, status: true, avatarMode: true, googleImage: true },
      },
    },
  });
  if (!session) return { kind: "out" };
  const p = session.person;
  if (session.expires <= now || p.status !== "active") return { kind: "ended" };
  return {
    kind: "in",
    viewer: {
      id: p.id,
      name: p.name,
      fullName: p.fullName || p.name,
      initials: p.initials,
      title: p.title,
      role: p.role,
      image: p.avatarMode === "google" ? p.googleImage : null,
    },
  };
}
