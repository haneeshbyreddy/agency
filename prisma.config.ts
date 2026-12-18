import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // The command line (migrations) uses the direct connection; the app itself
  // uses the pooled DATABASE_URL through its adapter (src/lib/db.ts). Locally
  // both are the same database, and DIRECT_URL may be left out.
  datasource: {
    url: process.env.DIRECT_URL || env("DATABASE_URL"),
  },
});
