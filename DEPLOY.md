# Deploy: the demo

A trial copy for the agency owner to try for a week, on free plans. It started
empty (19 December 2026), the way a real install does: Haneesh is the first owner,
fills in the agency so it looks like their own, and invites their owner from
People → Invite someone → Owner. Use realistic figures, not real salaries or
client money: free Supabase keeps no backups. The real launch (Supabase Pro for
backups, the studio's own domain) is in `docs/hosting.md`.

## What lives where

| What | Where |
| --- | --- |
| Code | GitHub, public: `haneeshbyreddy/agency`, branch `main` (no secrets in it, nor in its history) |
| App | Vercel, Hobby plan: project `agency-workspace` in team *haneeshbyreddy-7584's projects*, functions in Mumbai (`bom1`) |
| Live address | https://agency-workspace-rho.vercel.app |
| Database | Supabase, free plan: project `agency-workspace` (ref `kytczgyshlqnncrxscvt`), Mumbai (`ap-south-1`), Postgres 17 |
| Database login | user `prisma` (bypasses row-level security; owns every table). Every table also has row-level security on, so Supabase's public API keys can read nothing |
| Secret values | Only in Vercel's settings and in two local files git ignores: `.env.supabase` (database addresses) and `.env.vercel` (what `scripts/vercel-env-push.sh` sends) |

## Environment variables (Vercel, Production)

| Variable | What it is | Secret |
| --- | --- | --- |
| `DATABASE_URL` | The app's database: Supabase *transaction pooler*, port 6543, `?pgbouncer=true&uselibpqcompat=true&sslmode=require` | Yes |
| `DIRECT_URL` | Migrations at build time: Supabase *session pooler*, port 5432, `?sslmode=require` (works over IPv4, which Vercel's builds need) | Yes |
| `AUTH_SECRET` | Signs sign-in cookies and the sealed notes on the door | Yes |
| `AUTH_GOOGLE_ID` | The Google OAuth client's ID | No |
| `AUTH_GOOGLE_SECRET` | That client's secret | Yes |
| `AUTH_URL` | `https://agency-workspace-rho.vercel.app`: callbacks and the link in invite notes | No |
| `AUTH_TRUST_HOST` | `true` | No |

Never set `AUTH_DEV_LOGIN` here: the app refuses to start in production with it.
`OWNER_EMAILS` isn't needed in Vercel; it's only read by `npm run setup:owners`.

Secrets go in with the Vercel CLI from the local file, never pasted into a chat:

```bash
npx vercel login
```

```bash
bash scripts/vercel-env-push.sh .env.vercel
```

One value by hand (it asks for the value):

```bash
npx vercel env add AUTH_GOOGLE_SECRET --environment production --project agency-workspace --scope haneeshbyreddy-7584s-projects --sensitive --force
```

A changed variable works from the next deploy.

## Google sign-in

Google Cloud project `agency-workspace` (ID `agency-workspace-518206`, no organisation), Google Auth Platform:

- **Branding:** app name `agency.`, Haneesh's Gmail as support and developer contact, home page the live address, privacy policy `/privacy` (Google wouldn't publish without one), authorised domain `agency-workspace-rho.vercel.app`. No logo: a logo would need Google's verification.
- **Audience:** External, *In production* (any Google account can reach the door; the app's own list decides who gets in). Only `openid email profile`, so no verification and no user cap.
- **Client:** `agency-workspace (Vercel)`, type *Web application*, ID `2784652888-bdj13vhgpqj022a43l1hoiksv6a4u0tt.apps.googleusercontent.com` (in Vercel as `AUTH_GOOGLE_ID`; not secret).
  - Authorized JavaScript origin: `https://agency-workspace-rho.vercel.app`
  - Authorized redirect URI: `https://agency-workspace-rho.vercel.app/api/auth/callback/google`
- **Secret:** shown once, on creation; Haneesh put it in Vercel with the command above. To replace it: Clients → the client → Add secret, set the new one in Vercel, redeploy, then disable the old one.
- A new address (the studio's domain) needs its origin and redirect URI added to the client, its domain under Branding, and `AUTH_URL` changed.

## Redeploy

- **New code:** push to `main`. Vercel builds it for Production: `npm run build:vercel` applies new migrations over `DIRECT_URL`, then `next build`.
- **From the Mac, without GitHub** (how the first deploy went out): `npx vercel deploy --prod --yes --project agency-workspace --scope haneeshbyreddy-7584s-projects`. `.vercelignore` keeps every `.env*` file out of the upload.
- **Same code, new settings:** Vercel → `agency-workspace` → Deployments → the latest → ⋯ → Redeploy.
- **Undo a bad deploy:** Deployments → an earlier one → ⋯ → Instant Rollback. Migrations only go forward, so look first if one ran.

## The first owner

Done once (19 December 2026) from the Mac, with `OWNER_EMAILS` from the local `.env`. It's idempotent; to run it again:

```bash
set -a; . ./.env.supabase; set +a; DATABASE_URL="$DIRECT_URL&uselibpqcompat=true" npm run setup:owners
```

Everyone else, the agency's owner included, is added in the app: People → Invite someone.

## The sample agency instead

To show the made-up 10-person agency from `prisma/seed.ts` instead. This **erases everything** in the database, owners included, so run the first-owner step again after:

```bash
set -a; . ./.env.supabase; set +a; DATABASE_URL="$DIRECT_URL&uselibpqcompat=true" SEED_FORCE=1 npx prisma db seed
```

## After a migration that adds a table

Switch row-level security on for it too, in Supabase's SQL editor (this covers every table that lacks it):

```sql
do $$ declare t record; begin for t in select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity loop execute format('alter table public.%I enable row level security', t.relname); end loop; end $$;
```

## Free-plan limits to know

- **Supabase free pauses a project after a week with no visits.** Restore it from the Supabase dashboard; nothing is lost. No backups.
- **Vercel Hobby is for personal, non-commercial use.** Fine for a trial; for the agency's real use, move to Pro (`docs/hosting.md`).
- **TLS to the database is encrypted but not certificate-checked** (`uselibpqcompat=true&sslmode=require`), since Supabase signs with its own CA. Before real data, ship Supabase's CA certificate and switch to `verify-full`.
- **The database password** is the `prisma` user's. To change it: `alter user prisma password '…'` in Supabase's SQL editor, update both files, run the push script, redeploy.
