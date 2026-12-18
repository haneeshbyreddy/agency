// Two database rules that Prisma's schema can't say are hand-written indexes in
// the migrations (CLAUDE.md §6). `prisma migrate dev` doesn't know them, so a
// generated migration could drop one without anyone noticing. These tests fail
// if a migration drops either, or the database doesn't have it.

import "dotenv/config";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const GUARDED = [
  {
    name: "File_one_final_per_job",
    why: "only one Final per job",
    table: "File",
    created: /CREATE\s+UNIQUE\s+INDEX\s+"File_one_final_per_job"\s+ON\s+"File"\s*\(\s*"jobId"\s*\)\s+WHERE\s+"isFinal"/i,
    inDatabase: /^CREATE UNIQUE INDEX "File_one_final_per_job" ON (public\.)?"File" USING btree \("jobId"\) WHERE "isFinal"$/,
  },
  {
    name: "Client_name_lower_key",
    why: "client names unique ignoring case",
    table: "Client",
    created: /CREATE\s+UNIQUE\s+INDEX\s+"Client_name_lower_key"\s+ON\s+"Client"\s*\(\s*lower\(\s*"?name"?\s*\)\s*\)/i,
    inDatabase: /^CREATE UNIQUE INDEX "Client_name_lower_key" ON (public\.)?"Client" USING btree \(lower\(name\)\)$/,
  },
];
type Guarded = (typeof GUARDED)[number];

/** Whether the index is there after running these migrations, oldest first. */
function standsAfter(migrations: string[], index: Guarded): boolean {
  const removed = [
    new RegExp(`DROP\\s+INDEX\\s+(CONCURRENTLY\\s+)?(IF\\s+EXISTS\\s+)?("?public"?\\.)?"${index.name}"`, "i"),
    new RegExp(`ALTER\\s+INDEX\\s+(IF\\s+EXISTS\\s+)?("?public"?\\.)?"${index.name}"\\s+RENAME`, "i"),
    new RegExp(`DROP\\s+TABLE\\s+(IF\\s+EXISTS\\s+)?("?public"?\\.)?"${index.table}"`, "i"),
  ];
  let stands = false;
  for (const sql of migrations) {
    for (const statement of sql.replace(/--.*$/gm, "").split(";")) {
      if (index.created.test(statement)) stands = true;
      else if (removed.some((r) => r.test(statement))) stands = false;
    }
  }
  return stands;
}

const MIGRATIONS = join(import.meta.dirname, "../../prisma/migrations");
const migrations = readdirSync(MIGRATIONS, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort()
  .map((dir) => readFileSync(join(MIGRATIONS, dir, "migration.sql"), "utf8"));

describe("hand-written indexes in the migrations", () => {
  for (const index of GUARDED) {
    it(`keep ${index.name} (${index.why})`, () => {
      assert.ok(standsAfter(migrations, index), `${index.name} is missing or dropped by a later migration in prisma/migrations`);
    });
  }

  it("notice a later migration that drops one", () => {
    const [final, client] = GUARDED;
    const create = `CREATE UNIQUE INDEX "File_one_final_per_job" ON "File"("jobId") WHERE "isFinal";`;
    assert.equal(standsAfter([create], final), true);
    assert.equal(standsAfter([create, `-- DropIndex\nDROP INDEX "File_one_final_per_job";`], final), false);
    assert.equal(standsAfter([create, `ALTER INDEX "File_one_final_per_job" RENAME TO "x";`], final), false);
    assert.equal(standsAfter([`CREATE UNIQUE INDEX "Client_name_key" ON "Client"("name");`], client), false);
  });
});

describe("hand-written indexes in the database", { skip: process.env.DATABASE_URL ? false : "DATABASE_URL is not set" }, () => {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? "" }) });
  after(() => db.$disconnect());

  for (const index of GUARDED) {
    it(`has ${index.name} (${index.why})`, async () => {
      const rows = await db.$queryRaw<{ indexdef: string }[]>`
        SELECT indexdef FROM pg_indexes WHERE schemaname = current_schema() AND indexname = ${index.name}`;
      assert.equal(rows.length, 1, `${index.name} is missing from the database. Run the migrations (npm run db:migrate).`);
      assert.match(rows[0].indexdef, index.inDatabase, `${index.name} isn't the index it should be: ${rows[0].indexdef}`);
    });
  }
});
