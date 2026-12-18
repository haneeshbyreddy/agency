import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/lib/db";

// Roles live on Person in the database and are read fresh on every request
// (see lib/viewer.ts), so a session only carries who you are.
//
// The only provider for now is a development "sign in as" picker. Add the
// agency's real provider (Google, email link) before this goes live.

export const devLoginEnabled = process.env.AUTH_DEV_LOGIN === "1" && process.env.NODE_ENV !== "production";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/signin" },
  providers: [
    Credentials({
      id: "dev",
      name: "Sign in as (development only)",
      credentials: { personId: {} },
      async authorize(credentials) {
        if (!devLoginEnabled) return null;
        const personId = typeof credentials?.personId === "string" ? credentials.personId : "";
        if (!personId) return null;
        const person = await db.person.findFirst({ where: { id: personId, active: true } });
        return person ? { id: person.id, name: person.name } : null;
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
