import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { personAdapter } from "@/lib/auth/adapter";
import { checkGoogleSignIn } from "@/lib/auth/door";
import { SESSION_COOKIE, SESSION_SECONDS, newSessionToken, sessionCookieOptions } from "@/lib/auth/session";

// Sign in with Google, invite-only. Auth.js does the round trip to Google and
// writes a Session row; who may come in is decided in checkGoogleSignIn, and
// what they may see is decided on every request by requireUser() and
// requireOwner() (src/lib/viewer.ts), from the database, never from the cookie.

/**
 * The development "sign in as" picker: only outside production, and only with
 * AUTH_DEV_LOGIN=1. With AUTH_DEV_LOGIN set in production the app refuses to
 * start (src/instrumentation.ts, next.config.ts).
 */
export const devLoginEnabled = process.env.AUTH_DEV_LOGIN === "1" && process.env.NODE_ENV !== "production";

export const { handlers, signIn } = NextAuth({
  adapter: personAdapter(),
  session: { strategy: "database", maxAge: SESSION_SECONDS, generateSessionToken: newSessionToken },
  cookies: { sessionToken: { name: SESSION_COOKIE, options: sessionCookieOptions } },
  // Any trouble with Google lands on the sign-in page as "Stuck." (it reads ?error=).
  pages: { signIn: "/signin", error: "/signin" },
  providers: [
    Google({
      // Only who they are: no calendar, no drive, no tokens kept.
      authorization: { params: { scope: "openid email profile", prompt: "select_account" } },
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google" || !profile) return "/signin?state=stuck";
      return checkGoogleSignIn(profile);
    },
  },
});
