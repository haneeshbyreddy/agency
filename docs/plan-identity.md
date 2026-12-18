# Plan: sign-in, settings and hosting (19 December 2026)

The brief is `docs/MASTER-PROMPT-identity.md`. `CLAUDE.md` stays the source of
truth for everything it already says. This file is the build plan for one run:
the calls made up front, the waves, who owns which files, and the check each
part must pass before it's done.

The boards are `design/source/identity/*.dc.html`. Nobody screenshotted the
canvas, so the boards are rendered by the same stand-in as the other designs
(`scripts/design-preview/support.js`, which now takes a board's props from the
address, `?screen=Login%20closed`, and reads loops inside tables properly).
`npm run shots <screen>` compares each one with the app.

## Calls made up front

Logged in `docs/decisions.md` as they land.

| Question | Call | Why |
| --- | --- | --- |
| Who the owners are | One real owner for now: Haneesh. `OWNER_EMAILS` lives only in `.env` and Vercel, never in a commit. The seed keeps its made-up owner, Ravi, with `example.com` addresses for everyone | The agency has no second owner yet. Seed data is for local work and screenshots; real addresses don't belong in git |
| Auth.js and Person | Person is the user. A small adapter of our own (`src/lib/auth/adapter.ts`) over Person and Session. No Account table (the Google account is `Person.googleSub`, one per person); no VerificationToken table (no email links) | The official Prisma adapter wants a `User` model and creates people on first sign-in, which invite-only must never do. Two tables we'd never read are two tables to keep safe |
| Short name and full name | `Person.name` stays the short name every row and chip already shows; `Person.fullName` is new | Reuse the existing name for the existing concept; nothing on Home, Job or Office changes |
| `Person.active` | Replaced by `status` (invited, active, closed). "On the team" is anyone not closed whose joining day has come | One field says where someone is. An invited person who starts on 2 Jan isn't on December's Home or pay run |
| Salaries | `Person.monthlySalary` moves to `SalaryChange` and the column goes | History is the only source; a second copy would drift |
| Agency rules | `AgencySettings` (one row: what the Agency page shows) and `SettingChange` (dated, append-only). A month's rules are read from the log | "A pay run reads the rules in effect for its month" needs dates, not one current row |
| Closing a login ends sessions how | Their sessions are ended at once (expiry set to now) and removed on their next click, which shows "This login is closed." | The Flows board: "Closed meanwhile → signed out to This login is closed." A deleted row can't say whose it was. Either way the old session never works again |
| Reading the session | `requireUser()` reads our session cookie and Person in one query, every request; Auth.js does the Google round trip and writes the session row | Role and status come from the database, never from a cookie. A fixed 30-day lifetime ("Signed in for 30 days on that laptop") |
| The address someone tried | Kept in a short-lived signed cookie for the sign-in page, not in the URL | Addresses in URLs end up in logs and history |
| Pronouns | No "she/her" anywhere: the app says the person's name or "they" | The boards use "her"; the app has no pronoun field and never guesses (as `leaveHelp` already does) |
| Settings headings | Me, People, Invite and Agency use `PageHead` (the sentence is the headline); a person's own page uses `PageTitle` with their name | The avatar menu names those pages the way the nav names Home; a person's name is like a job's |
| Owner pages and 404 | Owner-only areas have a layout that calls `requireOwner()`, so staff get "Lost." with a real 404 before anything streams | A page behind a loading state answers 200 |

## What exists

Every screen in `CLAUDE.md` §5, a dev "sign in as" picker (`/signin`), JWT
sessions, salaries on `Person.monthlySalary`, agency rules as constants in the
code (Sunday off, loss of pay ÷ days in the month, half day = half unpaid).

## Waves

### Wave 0: lead alone, then commit

| Part | Files (lead only, for the whole run) |
| --- | --- |
| Schema and migrations: Person fields, SalaryChange, LeaveAdjustment, AgencySettings, SettingChange, Holiday, Session, PayRun rules snapshot; data migration copying salaries and today's rules into history | `prisma/schema.prisma`, `prisma/migrations/*` |
| Seed: emails, full names, join dates, salary history, an invited person, a closed login, holidays; refuses to run over real sign-ins | `prisma/seed.ts` |
| Auth: Google, database sessions, the sign-in checks, the dev picker on our own sessions, refusing to start with the picker in production | `src/auth.ts`, `src/lib/auth/*`, `src/proxy.ts`, `src/instrumentation.ts`, `next.config.ts`, `src/app/api/auth/**`, `src/app/signin/end/**` |
| Guards: `requireUser()`, `requireOwner()`, used everywhere `getViewer` was | `src/lib/viewer.ts` and every caller |
| Identity rules: invite, change role, change address, close and reopen (never zero owners), sign out here or everywhere | `src/lib/identity.ts` (+ test) |
| History readers: salary for a month, rules for a month, working days, first open month, paid leave balance | `src/lib/history.ts`, `src/lib/leaveBalance.ts` (+ tests) |
| Setup script | `scripts/setup-owners.ts`, `package.json` |
| Shared form pieces: segmented choice, choice card, sheet, save state (Saving…, Saved bubble, Stuck), edit conflict note, settings tabs, any new tokens | `src/components/form/*`, `src/components/SettingsTabs.*`, `src/styles/tokens.css` |
| Screenshot script knows the identity boards | `scripts/screenshot.mjs` |

Done-check: `npm test`, `tsc`, every existing page still renders as owner and
staff, tests for the guards, the allowlist, closed status and the last-owner
rule.

### Wave 1: six workers in parallel

Everyone reads (never edits) the lead's files above, shared components,
tokens and the schema. A change to one goes through the lead.

| Worker | Screen | Owns (creates or edits only these) | Board |
| --- | --- | --- | --- |
| A | Sign-in, its four states, the welcome moment, the dev picker | `src/app/signin/page.tsx`, `src/app/signin/welcome/**`, `src/app/signin/*.module.css`, `src/components/signin/**` | `Signin` |
| B | Me | `src/app/(app)/settings/me/**`, `src/components/settings/me/**` | `SettingsMe` |
| C | People list and Invite | `src/app/(app)/settings/people/page.tsx`, `settings/people/loading.tsx`, `settings/people/new/**`, `settings/people/actions.ts`, `src/components/settings/people/**`, `src/lib/people.ts` (+ test) | `SettingsPeople`, `SettingsInvite`, `SettingsStates` |
| D | One person: profile, role, pay with history, leave, close the login | `src/app/(app)/settings/people/[id]/**`, `src/components/settings/person/**`, `src/lib/person.ts` (+ test) | `SettingsPerson`, `SettingsStates` |
| E | Agency settings and its change log | `src/app/(app)/settings/agency/**`, `src/components/settings/agency/**`, `src/lib/agency.ts` (+ test) | `SettingsAgency` |
| F | Pay run and leave read from history | `src/lib/payrun.ts`, `src/lib/office.ts`, `src/lib/attendance.ts` (+ tests), `src/app/(app)/office/**`, `src/components/office/**`, `src/components/AttendanceGrid.*`, `src/components/PayRunTable.*` | `06-office` |

Each worker's done-check: `npm test` and `tsc` green; its screens screenshotted
as owner and as staff (where staff can reach them), laptop and phone, side by
side with its board; a list of every difference kept and the rule it follows.

### Wave 2: lead

Avatar menu in the header; every owner URL answers 404 for staff (checked with
real requests); every query touching salary or client money checked for an
owner gate; a test that renders each staff page as staff and finds no salary
figure; full test suite; `review/identity/`; decisions folded into `CLAUDE.md`
and `docs/decisions.md`; commit.

### Wave 3: hosting, prepared only

`vercel.json` pinned to `bom1`, pooled and direct database URLs, `prisma
migrate deploy` in the production build, `docs/hosting.md` (every variable,
where it comes from, deploy from the Mac with the Vercel CLI, the monthly
restore drill). Haneesh's own steps (accounts, Google OAuth client, domain,
secrets, `setup:owners` against production) wait for him.

## After this run

The polish pass Haneesh queued on 19 December: one area at a time
(consistency, layout and type, depth and motion, states, performance,
accessibility), a commit each, before and after shots in `review/polish/`,
and `review/polish/SUMMARY.md`.
