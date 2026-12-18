import { NextResponse, type NextRequest } from "next/server";
import { doorPath } from "@/lib/auth/door";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { db } from "@/lib/db";

// Where requireUser() sends a session that has ended: its login was closed,
// or it simply ran out. Clears it and sends them to the door with the reason.
// A session that is still good is left alone (so a link here can't sign
// anyone out) and goes Home.

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token
    ? await db.session.findUnique({ where: { sessionToken: token }, select: { expires: true, person: { select: { status: true, email: true } } } })
    : null;
  if (session && session.expires > new Date() && session.person.status === "active") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  if (token) await db.session.deleteMany({ where: { sessionToken: token } });
  const closed = session?.person.status === "closed" && session.person.email;
  const to = closed ? doorPath({ kind: "closed", email: session.person.email! }) : "/signin";
  const response = NextResponse.redirect(new URL(to, request.url));
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return response;
}
