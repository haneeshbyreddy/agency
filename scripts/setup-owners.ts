// Makes the first owners: everyone in OWNER_EMAILS goes on the list as an
// owner, invited until they first sign in with Google. Safe to run any number
// of times: someone already there keeps everything and is made an owner; a
// closed login is left closed (reopen it in People).
//
//   npm run setup:owners
//
// In production, run it once against the production database (docs/hosting.md).

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { agencyToday } from "../src/lib/dates";
import { parseOwnerEmails } from "../src/lib/ownerEmails";

const { owners, problems } = parseOwnerEmails(process.env.OWNER_EMAILS);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
if (owners.length === 0) {
  console.error('OWNER_EMAILS is empty. Set it to the owners\' Google addresses, e.g. OWNER_EMAILS="Your Name <you@gmail.com>".');
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  for (const owner of owners) {
    const outcome = await db.$transaction(async (tx) => {
      const existing = await tx.person.findUnique({ where: { email: owner.email }, select: { id: true, name: true, role: true, status: true } });
      if (!existing) {
        const created = await tx.person.create({
          data: { ...owner, role: "owner", status: "invited", joinedOn: agencyToday(), invitedAt: new Date() },
          select: { id: true },
        });
        await tx.personChange.create({ data: { personId: created.id, field: "invited", to: owner.email, byId: null } });
        return `${owner.email}: added as an owner, invited until they sign in.`;
      }
      if (existing.status === "closed") return `${owner.email}: ${existing.name}'s login is closed. Left alone: reopen it in People.`;
      if (existing.role === "owner") return `${owner.email}: already an owner. Nothing to do.`;
      await tx.person.update({ where: { id: existing.id }, data: { role: "owner" } });
      await tx.personChange.create({ data: { personId: existing.id, field: "role", from: existing.role, to: "owner", byId: null } });
      return `${owner.email}: ${existing.name} is an owner now.`;
    });
    console.log(outcome);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
