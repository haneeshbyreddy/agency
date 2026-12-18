import "server-only";
import type { Adapter, AdapterSession, AdapterUser } from "@auth/core/adapters";
import { db } from "../db";

// Auth.js's view of our tables. Person is the user and Person.googleSub is the
// linked Google account, so there is no Account or VerificationToken table:
// Google is the only way in, one account per person, and there are no email
// links. Invite-only, so this adapter never creates anyone: the sign-in check
// in src/auth.ts lets in only addresses already on the list, and links the
// Google account (googleSub) before Auth.js asks for it.

type PersonRow = { id: string; name: string; email: string | null; googleImage: string | null; firstSignInAt: Date | null };
const personFields = { id: true, name: true, email: true, googleImage: true, firstSignInAt: true } as const;

const asUser = (p: PersonRow): AdapterUser => ({
  id: p.id,
  name: p.name,
  email: p.email ?? "",
  image: p.googleImage,
  emailVerified: p.firstSignInAt,
});

const asSession = (s: { sessionToken: string; personId: string; expires: Date }): AdapterSession => ({
  sessionToken: s.sessionToken,
  userId: s.personId,
  expires: s.expires,
});

export function personAdapter(): Adapter {
  return {
    async createUser() {
      // Never reached: anyone not on the list is turned away first.
      throw new Error("Nobody is created by signing in. An owner adds people in People.");
    },
    async getUser(id) {
      const p = await db.person.findFirst({ where: { id, status: { not: "closed" } }, select: personFields });
      return p ? asUser(p) : null;
    },
    async getUserByEmail(email) {
      const p = await db.person.findFirst({ where: { email: email.toLowerCase(), status: { not: "closed" } }, select: personFields });
      return p ? asUser(p) : null;
    },
    async getUserByAccount({ provider, providerAccountId }) {
      if (provider !== "google") return null;
      const p = await db.person.findFirst({ where: { googleSub: providerAccountId, status: { not: "closed" } }, select: personFields });
      return p ? asUser(p) : null;
    },
    async updateUser(user) {
      const p = await db.person.findUniqueOrThrow({ where: { id: user.id }, select: personFields });
      return asUser(p);
    },
    async linkAccount(account) {
      // The sign-in check links the account already; this keeps the two in step if Auth.js links again.
      if (account.provider !== "google") return;
      await db.person.update({ where: { id: account.userId }, data: { googleSub: account.providerAccountId } });
    },
    async createSession({ sessionToken, userId, expires }) {
      const s = await db.session.create({ data: { sessionToken, personId: userId, expires } });
      return asSession(s);
    },
    async getSessionAndUser(sessionToken) {
      const s = await db.session.findUnique({
        where: { sessionToken },
        select: { sessionToken: true, personId: true, expires: true, person: { select: { ...personFields, status: true } } },
      });
      if (!s || s.expires <= new Date() || s.person.status !== "active") return null;
      return { session: asSession(s), user: asUser(s.person) };
    },
    async updateSession({ sessionToken, expires }) {
      const s = await db.session.update({ where: { sessionToken }, data: expires ? { expires } : {} }).catch(() => null);
      return s ? asSession(s) : null;
    },
    async deleteSession(sessionToken) {
      await db.session.deleteMany({ where: { sessionToken } });
    },
  };
}
