# Master prompt: sign-in, settings and hosting for the agency workspace

## Before you paste (Haneesh, two minutes)

Claude Code can't open claude.ai links, so give it the new screens as files first.

1. Make the folder `design/source/identity/` in `/Users/haneesh/Code/Agency`.
2. Put the eight screen files there. They're attached to this task as files (`Flows.dc.html`, `Signin.dc.html`, `SettingsMe.dc.html`, `SettingsPeople.dc.html`, `SettingsPerson.dc.html`, `SettingsInvite.dc.html`, `SettingsAgency.dc.html`, `SettingsStates.dc.html`).
3. Also screenshot each board on the canvas into `design/screenshots/identity/` with the same names ending in `.png`. Screenshots are what it matches against; the HTML is for exact words and numbers.
4. Open Claude Code in the Agency folder and paste everything below the line.

---

You're the lead engineer on this codebase, working orchestrator-worker style. You plan, you own the risky shared parts yourself, and you hand isolated pieces to subagents that work in parallel. Read `CLAUDE.md` and `docs/decisions.md` before anything else. They outrank this prompt wherever they're more specific, except for the decisions listed under "Already decided" below.

## What we're building and why

The workspace is built and tested, but anyone can be anyone: there's a dev "sign in as" picker and salaries and agency rules live in the seed. This session adds the identity and access layer, which means who can get in, what each person can see, and where the owners change people, pay and agency rules. Then it gets the app online for the team.

It's for one ad agency of about ten people, not a product for many agencies. Two owners (Ravi, the agency owner, and Haneesh, who runs systems) are equals. Everyone else is staff.

How it should feel: playful at the door, calm inside. The sign-in screen has one playful moment and the settings screens are quiet, plain forms in the same visual system as the rest of the app. Nobody should ever wonder whether they can see someone's salary. They simply never can, unless they're an owner.

## Already decided (don't reopen)

- One organization. No org tables, no tenant ids.
- Two roles: owner and staff. There can be several owners and they're equal. There must always be at least one active owner.
- Sign in with Google only. No passwords, no email links.
- Invite-only. An owner adds a person's Gmail address to the list; only addresses on the list get in.
- The app sends no email. After an owner adds someone, the app shows a short note to copy or open in WhatsApp.
- Nobody is ever deleted. A person's login is closed, their history stays, and an owner can reopen it.
- Settings live in three layers. Me is for everyone (their own profile and account). People and Agency are for owners only.
- Settings are reached from the avatar menu in the header, not the main nav. Owner menu: Your profile, People, Agency, Sign out. Staff menu: Your profile, Sign out.
- Salaries and agency rules move out of the seed into editable settings, and every change is a dated history entry. Months already confirmed in a pay run never change.
- No GitHub work in this session. Commit locally, don't push.

## Design files (match these)

The screens are in `design/source/identity/` and `design/screenshots/identity/`. They're drawn in the new look (warm grey #F0EFEB page, white panels without shadow, white header bar, outlined pill nav, headline sentences). If a board and the current app disagree on a shared detail like the header, the current app wins and the board shows intent only.

1. `Flows`: the six flows (first owners, invite, every visit, role change, closing a login, sign out), where settings live, and who sees what. Read this first; it's the spec for behaviour.
2. `Signin`: "Come on in." with Continue with Google, the blank HELLO I'M name tag, and four states: Welcome moment, Not on the list, Login closed, Google didn't answer.
3. `SettingsMe`: staff view of their own profile and account.
4. `SettingsPeople`: owner list of everyone, with salary, leave, invited and closed people.
5. `SettingsPerson`: one person: profile, role, pay with history, paid leave, close login.
6. `SettingsInvite`: add someone to the list, then the WhatsApp note.
7. `SettingsAgency`: name, working week, holidays, pay day, paid leave, loss-of-pay rule, change log.
8. `SettingsStates`: close-login sheet, empty People, errors, saving, edit conflict, loading, and the 404 a staff member gets on an owner URL.

## Data model (lead owns the schema)

Fit these into the existing Prisma schema and reuse existing names where a concept already exists. Record any naming choice in `docs/decisions.md`.

- **Person** gains: `email` (unique, stored lowercase), `googleSub` (unique, nullable, set on first sign-in), `role` (owner | staff), `status` (invited | active | closed), `invitedAt`, `invitedById`, `firstSignInAt`, `closedAt`, `closedById`, `lastWorkingDay`, `title` (e.g. Designer), `shortName` (name on chips), `phone`, `avatarMode` (initials | google), `googleImage`, `joinedOn`.
- **SalaryChange**: personId, monthlyAmount (whole rupees, integer), effectiveMonth (first of a month), note, createdById, createdAt. No salary row means the person isn't on the pay run (the default for owners).
- **LeaveAdjustment**: personId, days (can be negative, halves allowed), year, reason, createdById, createdAt.
- **AgencySettings**: one current row (name, workingDays as weekday set, payDay, paidLeaveDaysPerYear, lopRule: calendar_days | working_days, carryOverCap, halfDayRule).
- **SettingChange**: an append-only log for agency rules: key, oldValue, newValue, effectiveMonth, createdById, createdAt. A pay run for a month reads the rules that were in effect for that month.
- **Holiday**: date, name, createdById. Unique on date.
- Auth.js tables via the Prisma adapter (Account, Session, VerificationToken). Map the Auth.js user to Person (either Person is the adapter's user model, or a strict 1:1 link). Choose the simpler one, write down why.

Migrate the seed: write a one-time data migration that copies today's seeded salaries and agency rules into these tables as the first history entries (effective from the earliest month already in the data). After that the seed must never overwrite live data; it stays only for local dev and tests.

## Access rules (lead writes these first, everything else builds on them)

- Auth.js with the Google provider, database sessions, 30-day session lifetime, scopes `openid email profile` only.
- `signIn` callback: lowercase the email, require Google's verified-email flag, then look up Person by email.
  - status invited or active: allow. On first sign-in set `googleSub`, `firstSignInAt`, status active.
  - status closed: send to `/signin?state=closed`.
  - not found: send to `/signin?state=not-listed` (show the address they tried).
  - Google error or cancel: `/signin?state=stuck`.
- Every request reads the Person fresh from the database. Role and status come from the database, never from a cookie or token. If status isn't active, end the session and send them to sign-in.
- Write two helpers and use them everywhere: `requireUser()` and `requireOwner()`. Owner-only pages call `notFound()` for staff (they see the app's existing 404, "Lost."). Owner-only server actions throw.
- Filter money at the query, not in the UI. Staff queries never select salary, pay or client money fields. Add a test that renders each staff-reachable page as staff and asserts no rupee amounts from salaries appear.
- Next 16's request proxy (`proxy.ts`, formerly middleware; check the installed Next docs) may only do the cheap redirect when there's no session cookie. The real check lives in server code.
- Never zero owners: demoting or closing an owner runs in a transaction that counts active owners first and refuses if it would hit zero.
- Closing a login: require every job the person leads and that's still moving to be handed to someone else, set status closed, `closedAt`, `lastWorkingDay`, delete their sessions. History and past pay runs stay. Reopen sets status back to active (or invited if they never signed in).
- "Sign out on every device" deletes all of that person's sessions.
- First owners: `OWNER_EMAILS` (comma-separated) plus an idempotent `npm run setup:owners` that creates or updates those people as invited owners. Safe to run twice.
- The dev "sign in as" picker stays only when `NODE_ENV !== "production"` and `AUTH_DEV_LOGIN=1`. If `AUTH_DEV_LOGIN` is set in production, the app refuses to start.

## Screen behaviour that isn't obvious from the pictures

- **Sign-in welcome moment:** after a fresh Google sign-in, the name tag drops in and their short name writes into it (about 420ms), then the app goes to Home on its own after about 1.5s. Only on a fresh sign-in, never on later visits. Reduce Motion: no animation, go straight to Home.
- **Not on the list:** "Copy a note for the owner" copies a short plain message with the address they tried.
- **Me:** staff edit full name, short name, phone and avatar mode. Their Google address, role, title and join date are read-only. Paid leave shows used and total.
- **People:** a summary headline, then the table. Owners show "Not on pay run" when they have no salary. Invited people show "Invited" with the date and a pink due dot until they first sign in. Closed logins sit in a folded drawer at the bottom.
- **Invite:** name, title, Gmail address, join date, monthly salary (optional), role. After Add, show the WhatsApp note with the app's address, Copy message and Open WhatsApp (a `wa.me` link with the text only, no number). Duplicate address is an inline error in ink, bold, never red.
- **Person:** a salary change asks for the new amount and the month it starts, and shows the history list. Leave adjustments ask for days and a reason. Changing a Google address warns that the person must sign in with the new one.
- **Agency:** each rule change asks from which month it applies (default: the first month not yet confirmed) and lands in "What changed, and when".
- **Saving:** a quiet "Saving…" then a "Saved" bubble; on failure "Stuck. That didn't save." with Try again. If someone else changed the same record since the page loaded, show who and when and offer to reload (compare `updatedAt`).
- **Loading:** grey blocks in the shape of the content, no shimmer.

## Pay and leave read from history

- A month's salary for a person is the latest SalaryChange with effectiveMonth on or before that month.
- A month's rules (working days, holidays, loss-of-pay rule) are the ones in effect for that month from SettingChange and Holiday.
- Loss of pay per day: monthly salary ÷ days in the month, or ÷ working days in the month, depending on the rule. Half day counts as half a day.
- Confirming a pay run stores a snapshot of the numbers it used, so later edits never change a confirmed month.
- Paid leave balance for a year: the agency's yearly days, pro-rated by months for someone who joined mid-year, plus adjustments, minus leave taken. Carry-over follows the agency rule.

## Waves

**Wave 0, lead alone.** Read everything, then write the plan to `docs/plan-identity.md` (files each worker owns, files nobody but you touches, the done-check for each). Then build the schema and migrations, the seed data migration, auth config, the guards, the setup script, any new tokens, and shared form pieces (field, segmented choice, choice card, sheet, saved bubble). Write tests for the guards, the allowlist, closed status, and the last-owner rule. Commit.

**Wave 1, subagents in parallel.** Give each a brief with the files it owns, the files it must not touch, the board it must match, and its done-check.
- A: Sign-in screen with its four states and the welcome moment.
- B: Me.
- C: People list and Invite.
- D: Person detail, including the close-login sheet.
- E: Agency settings and its change log.
- F: Pay run and leave reading from history, with tests for both loss-of-pay rules, a mid-year joiner, and a frozen confirmed month.

Each worker screenshots its screens and compares them side by side with the board before reporting done, then lists any difference it chose to keep and why.

**Wave 2, lead.** Wire the avatar menu, check every owner URL returns 404 for staff, grep every query that touches salary or client money and confirm it's owner-gated, run the full test suite, save screenshots to `review/identity/`, fix differences. Fold every new decision into `CLAUDE.md` and `docs/decisions.md`. Commit.

**Wave 3, hosting, with Haneesh.** See below. You prepare everything and stop before any step that's his.

## Hosting

Recommendation: Vercel for the app, with functions pinned to Mumbai (`bom1`), and managed Postgres in a Mumbai region (Supabase in `ap-south-1` is the default choice; any managed Postgres in Mumbai with daily backups is fine). Why: the team is in India, the app and database sit next to each other so pages stay fast, salary data stays on Indian soil, and both handle HTTPS and backups without anyone running a server.

You do:
- Add `vercel.json` (or the config the installed Vercel docs prefer) pinning the region to `bom1`.
- Use the pooled connection string at runtime and a direct one for migrations (`DATABASE_URL`, `DIRECT_URL`). Run `prisma migrate deploy` as part of the production build.
- Write `docs/hosting.md`: every environment variable (`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_URL` if needed, `OWNER_EMAILS`), where each one comes from, and that none is ever committed. Make sure `.env*` is in `.gitignore`.
- Write the deploy steps using the Vercel CLI from the Mac, so no GitHub is needed.
- Write a restore drill: how to restore last night's backup into a scratch database and check it, once a month.

Haneesh does (stop and hand these to him, with exact steps):
- Create or choose the Vercel and database accounts and any paid plan.
- Create the Google OAuth client in Google Cloud (web app, redirect URL `https://<his domain>/api/auth/callback/google`, scopes openid, email, profile) and set the consent screen to production.
- Buy or point the domain (e.g. `studio.<domain>.in`) and add the DNS records.
- Paste secrets into Vercel's environment settings himself.
- Run `npm run setup:owners` against production once.

## Laws (check your work against these before you call anything done)

1. The server decides access. Hiding a button is never the protection.
2. Money never leaves the server for staff.
3. Nothing is deleted. People are closed, rules are superseded, history stays.
4. Every change to pay or rules is dated and says who made it. Confirmed months never change.
5. Never zero owners.
6. One playful moment, at the door. Settings stay calm.
7. Only existing tokens and the new-look rules. Pink only for "needs you". Never red. Errors are ink and bold.
8. Motion uses the existing durations and curves, no bounce, and Reduce Motion makes every change instant.
9. Plain words on screen. No "user", "tenant", "permission" or "role-based" anywhere a person reads.

## Defaults I chose (Haneesh can change any of these)

- Invites go out as a WhatsApp note the owner sends; the app sends no email.
- The agency's name becomes the wordmark with a full stop. No logo upload yet, so no file storage is needed.
- No salary means "not on the pay run". Owners start that way.
- Staff see only Me in settings, with no tabs.
- Closing a login needs every moving job they lead handed to someone first.
- A staff member who types an owner URL gets the normal 404, not an "access denied" page, so the page's existence isn't revealed.

## Done means

- A Gmail address on the list can sign in; one off the list can't; a closed one can't, even with an old session.
- Staff can't reach People, Agency or Office and never receive salary data, proven by tests.
- Owners can invite, change role, change salary from a month, adjust leave, close and reopen, and change agency rules, and every change shows in its history.
- The pay run uses history and confirmed months are frozen.
- The dev picker can't run in production.
- All tests pass, screenshots in `review/identity/` match the boards, `CLAUDE.md` and `docs/decisions.md` are updated, work is committed locally.
- `docs/hosting.md` is ready, and a short list of Haneesh's steps is at the top of your final message.
