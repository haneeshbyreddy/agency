// For the few tests that need a real database: a throwaway one beside the dev
// database ("agency_test"), created if missing and migrated with the real
// migrations, so it is exactly what production runs. Call useTestDatabase()
// before importing anything that reads the database, then empty it per test.
//
// Only one test file may use it (src/lib/identity.db.test.ts): test files run
// at the same time, and they would empty it under each other.

import "dotenv/config";
import { spawnSync } from "node:child_process";
import pg from "pg";

export async function useTestDatabase(): Promise<string> {
  const devUrl = process.env.DATABASE_URL;
  if (!devUrl) throw new Error("DATABASE_URL is not set");
  const url = new URL(devUrl);
  const name = `${url.pathname.slice(1)}_test`;
  const testUrl = new URL(devUrl);
  testUrl.pathname = `/${name}`;

  const admin = new pg.Client({ connectionString: devUrl });
  await admin.connect();
  const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
  if (!rowCount) await admin.query(`CREATE DATABASE "${name.replace(/"/g, "")}"`);
  await admin.end();

  const migrate = spawnSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    encoding: "utf8",
  });
  if (migrate.status !== 0) throw new Error(`Migrating the test database failed:\n${migrate.stdout}\n${migrate.stderr}`);

  process.env.DATABASE_URL = testUrl.toString();
  return testUrl.toString();
}

/** Every table emptied, the migrations' own rows (agency rules) put back. */
export async function emptyTestDatabase(url: string): Promise<void> {
  if (!/_test(\?|$)/.test(new URL(url).pathname)) throw new Error("Refusing to empty a database that isn't a test one.");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const { rows } = await client.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'",
  );
  await client.query(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} CASCADE`);
  await client.query(`INSERT INTO "AgencySettings" ("id", "updatedAt") VALUES (1, now())`);
  await client.end();
}
