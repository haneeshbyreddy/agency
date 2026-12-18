import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "../db";
import { SESSION_COOKIE } from "./cookie";

export { SESSION_COOKIE };

// Our side of sessions. Auth.js writes a Session row after Google says yes;
// the dev picker writes one itself. Either way the browser holds only the
// token, and requireUser() (src/lib/viewer.ts) reads the person behind it
// fresh on every request.

/** "Signed in for 30 days on that laptop" (the Flows board). Fixed, not sliding. */
export const SESSION_DAYS = 30;
export const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;

/** Secure cookies wherever the app is served over HTTPS (production on Vercel). */
export const secureCookies = process.env.NODE_ENV === "production";

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: secureCookies,
};

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Starts a session for someone already allowed in (the dev picker). Sets the cookie. */
export async function startSession(personId: string): Promise<void> {
  const sessionToken = newSessionToken();
  const expires = new Date(Date.now() + SESSION_SECONDS * 1000);
  await db.session.create({ data: { sessionToken, personId, expires } });
  (await cookies()).set(SESSION_COOKIE, sessionToken, { ...sessionCookieOptions, expires });
}

/** The token this browser holds, if any. */
export async function currentToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/** Ends this browser's session: its row and its cookie. Only in a server action or route handler. */
export async function endThisSession(): Promise<void> {
  const token = await currentToken();
  if (token) await db.session.deleteMany({ where: { sessionToken: token } });
  (await cookies()).delete(SESSION_COOKIE);
}
