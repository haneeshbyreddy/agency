// The monthly restore drill's check (docs/hosting.md): point it at the scratch
// database a backup was restored into, and it says whether the backup holds a
// working agency: the migrations it has, how many of everything, and the
// latest day of real work. Read-only: it never writes.
//
//   RESTORE_URL="postgresql://…/agency_restore" npm run check:restore

import "dotenv/config";
import pg from "pg";

const url = process.env.RESTORE_URL;
if (!url) {
  console.error('Set RESTORE_URL to the scratch database the backup went into, e.g. RESTORE_URL="postgresql://you@localhost:5432/agency_restore".');
  process.exit(1);
}
if (url === process.env.DATABASE_URL || url === process.env.DIRECT_URL) {
  console.error("RESTORE_URL is the live database. Restore into a scratch one instead.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });

async function one<T>(sql: string): Promise<T> {
  return (await client.query(sql)).rows[0] as T;
}

async function main() {
  await client.connect();
  await client.query("SET default_transaction_read_only = on");
  const migrations = await one<{ n: string; last: string }>(
    `SELECT count(*) AS n, max(migration_name) AS last FROM "_prisma_migrations" WHERE finished_at IS NOT NULL`,
  );
  const counts = await one<Record<string, string>>(`SELECT
    (SELECT count(*) FROM "Person" WHERE status <> 'closed') AS "people on the list",
    (SELECT count(*) FROM "Person" WHERE role = 'owner' AND status = 'active') AS "active owners",
    (SELECT count(*) FROM "Client") AS clients,
    (SELECT count(*) FROM "Job") AS jobs,
    (SELECT count(*) FROM "File") AS files,
    (SELECT count(*) FROM "Payment") AS payments,
    (SELECT count(*) FROM "Attendance") AS "attendance marks",
    (SELECT count(*) FROM "SalaryChange") AS "salary changes"`);
  const latest = await one<Record<string, string | null>>(`SELECT
    (SELECT to_char(max(date), 'YYYY-MM-DD') FROM "Attendance") AS "last attendance day",
    (SELECT to_char(max("at") AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') FROM "StageEvent") AS "last stage move",
    (SELECT to_char(max(month), 'YYYY-MM') FROM "PayRun" WHERE "confirmedAt" IS NOT NULL) AS "last confirmed pay month"`);

  console.log(`Migrations: ${migrations.n}, the last one ${migrations.last}`);
  for (const [k, v] of Object.entries(counts)) console.log(`${k}: ${v}`);
  for (const [k, v] of Object.entries(latest)) console.log(`${k}: ${v ?? "none"}`);

  const problems: string[] = [];
  if (Number(counts["active owners"]) < 1) problems.push("No active owner: nobody could sign in to fix anything.");
  if (Number(counts["people on the list"]) < 1) problems.push("Nobody is on the list.");
  console.log(
    problems.length
      ? `\nNot a good backup:\n${problems.join("\n")}`
      : "\nLooks whole. Compare these numbers and dates with the live app (People, Office, a client's page), then drop the scratch database.",
  );
  if (problems.length) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => client.end());
