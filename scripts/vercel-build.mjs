// The build Vercel runs (vercel.json). On a production deployment it first
// applies any new migrations to the production database over DIRECT_URL, so the
// code and the schema always go out together; preview builds never touch it.
// Then the usual `next build`. See docs/hosting.md.

import { spawnSync } from "node:child_process";

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", env: process.env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (process.env.VERCEL_ENV === "production") {
  if (!process.env.DIRECT_URL) {
    console.error("DIRECT_URL is not set for Production in Vercel. Migrations need the direct connection (docs/hosting.md).");
    process.exit(1);
  }
  run("npx", ["prisma", "migrate", "deploy"]);
} else {
  console.log(`Skipping migrations: this is a ${process.env.VERCEL_ENV ?? "local"} build, not production.`);
}

run("npx", ["next", "build"]);
