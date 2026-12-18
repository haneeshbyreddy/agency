import "server-only";
import type { Metadata } from "next";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { lookUpToken, type Look, type Viewer } from "./auth/look";
import { currentToken } from "./auth/session";

// Who is looking, read fresh from the database on every request. Role and
// status come from Person, never from the cookie: a change an owner makes
// (a new role, a closed login) works on that person's next click.
//
// requireUser() for every page and action; requireOwner() for owner-only ones.

export type { Look, Viewer };

/** This request's session, looked up once per render. */
export const lookUp = cache(async (): Promise<Look> => lookUpToken(await currentToken()));

/** The signed-in person, or null. For pages that work either way (sign-in). */
export async function findViewer(): Promise<Viewer | null> {
  const look = await lookUp();
  return look.kind === "in" ? look.viewer : null;
}

/**
 * The signed-in person. Anyone else goes to the door: with no session, to
 * sign-in; with one that has ended (closed, expired), through /signin/end,
 * which clears it and says why.
 */
export async function requireUser(): Promise<Viewer> {
  const look = await lookUp();
  if (look.kind === "in") return look.viewer;
  redirect(look.kind === "ended" ? "/signin/end" : "/signin");
}

/**
 * The signed-in owner. For staff, owner pages are "Lost." (a 404, the same as
 * any wrong address, so they aren't even hinted at), and owner actions throw.
 */
export async function requireOwner(): Promise<Viewer> {
  const viewer = await requireUser();
  if (viewer.role !== "owner") notFound();
  return viewer;
}

export const isOwner = (viewer: Viewer) => viewer.role === "owner";

/** The tab's title on a page staff can't see: "Lost." is what they get, so the tab says "Not here", as for any wrong address. */
export const LOST_TITLE = "Not here";

/** An owner page's tab title: its own for an owner, "Not here" for anyone else. */
export async function ownerPageMetadata(title: string): Promise<Metadata> {
  const viewer = await findViewer();
  return { title: viewer?.role === "owner" ? title : LOST_TITLE };
}
