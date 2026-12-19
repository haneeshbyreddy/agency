import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/cookie";

// The cheap check only: no session cookie at all means straight to the door.
// Whether the cookie is any good, and who it belongs to, is decided on the
// server for every page and action (requireUser, requireOwner): never here.

export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  return NextResponse.redirect(new URL("/signin", request.url));
}

export const config = {
  // Everything but the door itself, the privacy page Google links to, Auth.js, Next's own files, the tab's icon and the public folder.
  matcher: ["/((?!signin|privacy|api/auth|_next/|favicon\\.ico|icon\\.svg|stickers/|fonts/|robots\\.txt).*)"],
};
