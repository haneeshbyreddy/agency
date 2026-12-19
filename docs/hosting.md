# Hosting

This is the plan for the real launch. The free trial copy with demo data, which
deploys from GitHub, is in `DEPLOY.md`.

The app runs on Vercel, pinned to Mumbai (`bom1`), with Postgres on Supabase in
Mumbai (`ap-south-1`). The team is in India; the app and its database sit next
to each other so pages stay fast; salary data stays in India; and neither needs
anyone to run a server. Deploys go from the Mac with the Vercel CLI, so no
GitHub is needed.

## Haneesh's steps

Everything else is ready in the code. These need you, in this order:

1. **Accounts.** Make or choose a Vercel account and a Supabase account. Take Supabase's Pro plan: it keeps 7 days of daily backups (the free plan doesn't back up).
2. **The database.** New Supabase project, region *South Asia (Mumbai)*, a strong database password. Copy two connection strings from its Connect panel (below, "Where each value comes from").
3. **The domain.** Pick the address, e.g. `studio.<yourdomain>.in`. You'll add its DNS record in step 6.
4. **Google sign-in.** Make the OAuth client in Google Cloud ("Google sign-in", below) with that address.
5. **Secrets.** Paste every variable in the table below into Vercel yourself (`vercel env add`, below). Never into a file.
6. **First deploy.** Run the first-deploy commands below, then add the domain in Vercel and the DNS record it asks for.
7. **Owners.** Run `npm run setup:owners` once against production (below), then sign in with your Gmail.

## Environment variables

None is ever committed: `.gitignore` covers `.env*` (only `.env.example`, which holds placeholders, is in the repo), and `.vercelignore` keeps them from being uploaded. Production values live only in Vercel's settings.

| Variable | What it is | Where it comes from | Production | Local `.env` |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | The database for the running app, through the pooler | Supabase → Connect → *Transaction pooler* (port 6543), with your database password in it | Yes | Your local Postgres |
| `DIRECT_URL` | The database for migrations and scripts, not pooled | Supabase → Connect → *Session pooler* (port 5432). It works from any network; the plain *Direct connection* needs IPv6 or a paid add-on | Yes | Same as `DATABASE_URL`, or leave out |
| `AUTH_SECRET` | Signs sign-in cookies and the sealed notes on the sign-in page | Run `openssl rand -base64 32` on the Mac and paste the result | Yes | Any long random text |
| `AUTH_GOOGLE_ID` | The Google OAuth client's ID | Google Cloud → Credentials (below) | Yes | Only to try Google locally |
| `AUTH_GOOGLE_SECRET` | That client's secret | Same place | Yes | Only to try Google locally |
| `AUTH_URL` | The app's own address, e.g. `https://studio.yourdomain.in` | Your domain | Yes: it is the link in every invite note | Leave out |
| `AUTH_TRUST_HOST` | Lets sign-in trust the address it was reached at | `true` | Yes | `true` |
| `OWNER_EMAILS` | The first owners for `npm run setup:owners`: `Name <address>`, comma separated | You | Not needed in Vercel: only when you run the script | Yes |
| `AUTH_DEV_LOGIN` | The development "sign in as" picker | — | **Never.** The app refuses to start in production if it is set | `1` |

## Google sign-in

In [Google Cloud Console](https://console.cloud.google.com/), in a project of your own:

1. *APIs & Services → OAuth consent screen*: User type **External**; app name `agency.` (or the studio's name); your email as support and developer contact; scopes **openid**, **email**, **profile** only. These are basic scopes, so Google needs no review. Then **Publish app** (status *In production*), so anyone you invite can sign in, not only test accounts.
2. *APIs & Services → Credentials → Create credentials → OAuth client ID*: type **Web application**.
   - Authorized JavaScript origins: `https://studio.yourdomain.in`
   - Authorized redirect URIs: `https://studio.yourdomain.in/api/auth/callback/google`
   - (To try Google on the Mac too, add `http://localhost:3100` and `http://localhost:3100/api/auth/callback/google`.)
3. Copy the client ID and secret into Vercel as `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

## First deploy, from the Mac

In the project folder:

```bash
npm install -g vercel
```

```bash
vercel login
```

```bash
vercel link
```

`vercel link` asks to make a new project: say yes, and keep the detected settings (Next.js). It writes a `.vercel` folder, which git ignores. The region (`bom1`) and the build command come from `vercel.json`.

Add each variable for Production. Each command asks you to paste the value, so it never lands in your shell history:

```bash
vercel env add DATABASE_URL production
```

```bash
vercel env add DIRECT_URL production
```

```bash
vercel env add AUTH_SECRET production
```

```bash
vercel env add AUTH_GOOGLE_ID production
```

```bash
vercel env add AUTH_GOOGLE_SECRET production
```

```bash
vercel env add AUTH_URL production
```

```bash
vercel env add AUTH_TRUST_HOST production
```

Then deploy:

```bash
vercel deploy --prod
```

The build (`npm run build:vercel`, `scripts/vercel-build.mjs`) first runs `prisma migrate deploy` against `DIRECT_URL`, which brings the empty database up to date, then `next build`. Preview deployments skip the migrations, so they never touch the production database.

Then in Vercel → the project → *Settings → Domains*, add `studio.yourdomain.in` and create the DNS record it shows at your domain's registrar. HTTPS comes on by itself.

## The first owners

The database starts empty: nobody can sign in until someone is on the list. From the Mac, once:

```bash
DATABASE_URL="<the Session pooler string>" OWNER_EMAILS="Your Name <your Gmail>" npm run setup:owners
```

It adds each address as an owner, invited until they first sign in. Running it again changes nothing. Then open the site, press Continue with Google, and add everyone else from People → Invite someone.

## Later deploys

```bash
vercel deploy --prod
```

New migrations go out with the code, in the same build. To undo a bad deploy, `vercel rollback` puts the previous one back. Migrations only go forward, so a rollback across a migration needs a look first.

## Backups

Supabase Pro takes a backup every day and keeps 7 (Database → Backups). Restoring from the dashboard *replaces* the live database, so it is for emergencies only. Files are links, and heavy video stays in Google Drive, so the database is the whole of what matters.

### The restore drill: once a month

A backup that has never been restored is a hope, not a backup. On the first working day of each month, about 10 minutes, on the Mac:

1. Supabase → Database → Backups: download yesterday's backup.
2. Make a scratch database (never restore over a real one):

   ```bash
   createdb agency_restore
   ```

3. Load the backup into it. If the file ends in `.gz`, it is compressed SQL:

   ```bash
   gunzip -c <the file>.gz | psql -q agency_restore
   ```

   (A plain `.sql` file: `psql -q agency_restore -f <the file>`.) Lines about roles and Supabase's own schemas (`auth`, `storage`, `supabase_…`) may complain; they don't matter, since the app's tables live in `public`.

4. Check it holds a working agency:

   ```bash
   RESTORE_URL="postgresql://$(whoami)@localhost:5432/agency_restore" npm run check:restore
   ```

   It is read-only and refuses to run against the live database. It prints the migrations, how many people, owners, clients, jobs, files, payments and attendance marks there are, and the latest attendance day, stage move and confirmed pay month. Compare these with the live app: the last attendance day should be yesterday or today, and the last confirmed pay month should match Office.

5. Drop the scratch copy, since it holds salaries:

   ```bash
   dropdb agency_restore
   ```

If anything looks wrong, write to Supabase support the same day, while the other 6 backups still exist.

A second copy outside Supabase, for peace of mind (keep the file somewhere encrypted, like the Mac's FileVault disk; it holds salaries):

```bash
pg_dump --schema=public --no-owner --format=custom --file="agency-$(date +%F).dump" "<the Session pooler string>"
```

That file restores with `pg_restore --no-owner -d agency_restore <file>` and is checked the same way.
