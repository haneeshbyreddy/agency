# Plan: finish the agency workspace (18 December 2026)

`CLAUDE.md` stays the source of truth. This file is the build plan for one run:
what exists, what's left, the waves, and who owns which files.

## What exists (git log up to `ea7966f`)

- **Home** (`/`) with New job, and **Job** (`/jobs/[id]`) with every edit in §5,
  end to end on seeded data, checked as owner and staff, laptop and phone.
- Whole data model with its history; seed for a 10-person agency.
- Components: AppHeader, PageTitle, Bubble/StagePill, Highlight/DueDot, Sticker,
  Panel, SummaryCard, Button/LinkButton, JobChip/PeekCard, PersonRow, ParkedDrawer,
  OwnerOnly, StageTrack, FileRow, MoneyFigure, Field, Avatar, Lost.
- `npm test` (70 tests, green), `tsc` green, `npm run shots [job]`.

## What's left

1. **Clients** (`/clients`) and **Client** (`/clients/[id]`): billed / received /
   balance, Record payment, money owner-only and filtered on the server.
2. **Files** (`/files`): one search across every job, kind filter, Final only.
3. **Office** (`/office`, owner only): leave requests, money due by age, who came
   in (attendance grid, which is also the leave calendar), monthly pay run with
   loss of pay. Staff ask for leave from Home.
4. **Craft pass** on every screen: motion tokens, FLIP for things that move,
   hover and press on everything pressable, shadow only when lifted, stickers
   with meaning (≤ 5), highlighter for what needs you, pastel stage bubbles,
   designed empty / loading / error states, Reduce Motion = instant.
5. **Seed** that makes every screen look lived in.

Out of scope: real sign-in, hosting, uploads to storage.

## Waves

### Wave 0 — foundations (lead, one at a time)

| Change | Files |
| --- | --- |
| Schema: `Client.kind`, `Client.contact`, `PayRun.paidAt`; migration | `prisma/schema.prisma`, `prisma/migrations/*` |
| Seed: stable ids, 8 clients with kind and contact, a year of done jobs, ~80 files with a Final on every done job, November pay run paid, two months of attendance. Home and Job totals unchanged (they're compared with their designs). | `prisma/seed.ts` |
| Money per client, one rule for every screen (pure + loader) | `src/lib/derive.ts`, `src/lib/clientMoney.ts` |
| DataTable, ToggleButton (small pressed pill), EmptyState, PageLoading, app `error.tsx`, page crossfade (`template.tsx`), `useFlip`, ChangingFigure, Crumbs, Reveal | `src/components/*`, `src/lib/motion.ts`, `src/app/(app)/*` |
| New job form takes a fixed client (Client page reuses it) | `src/components/home/NewJob.tsx` |
| Every money/job change revalidates every page that shows it | `src/app/(app)/jobs/[id]/actions.ts` |
| Screenshot script knows clients, client, files, office | `scripts/screenshot.mjs` |
| Dev server on :3100 (":3000" is the user's) | `.claude/launch.json` |

### Wave 1 — four screens in parallel (one subagent each)

| Owner | Route | Owns (creates or edits only these) |
| --- | --- | --- |
| Clients agent | `/clients` | `src/app/(app)/clients/page.tsx`, `clients/loading.tsx`, `clients/actions.ts`, `src/components/clients/**`, `src/lib/clients.ts` (+ `.test.ts`) |
| Client agent | `/clients/[id]` | `src/app/(app)/clients/[id]/**`, `src/components/client/**`, `src/lib/client.ts` (+ `.test.ts`) |
| Files agent | `/files` | `src/app/(app)/files/**`, `src/components/files/**`, `src/lib/fileSearch.ts` (+ `.test.ts`) |
| Office agent | `/office` | `src/app/(app)/office/**`, `src/components/office/**`, `src/components/AttendanceGrid.*`, `src/components/PayRunTable.*`, `src/lib/office.ts`, `src/lib/payrun.ts` (+ `.test.ts`) |
| Lead, meanwhile | Home: Ask for leave; header search | `src/components/home/**`, `src/app/(app)/actions.ts`, `src/lib/home.ts`, `src/components/AppHeader.*` |

Everyone reads (never edits) shared components, `src/lib/*` they don't own,
tokens and the schema. A shared change goes through the lead.

**Check after wave 1 (lead):** `npm test`, `tsc`, `npm run shots <screen>` for
each, side by side with `design/source`, fix drift, fold decisions into
`CLAUDE.md`, log in `docs/decisions.md`, commit.

### Wave 2 — craft and audit in parallel

| Owner | Scope |
| --- | --- |
| Home craft agent | `src/components/home/**`, `PersonRow.*`, `JobChip.*`, `ParkedDrawer.*`, `src/app/(app)/(home)/page.tsx` |
| Job craft agent | `src/components/job/**`, `StageTrack.*`, `FileRow.*`, `MoneyFigure.*`, `src/app/(app)/jobs/**` |
| Laws auditor (read-only) | Every screen against the eight laws in §8; returns findings, the lead fixes them |

**Check after wave 2:** same as wave 1.

### Finish

`review/final/`: every screen as owner and as staff, laptop and phone. Fold
decisions into `CLAUDE.md`, update Status, commit (no push). Short report.

## Calls made up front (logged in `docs/decisions.md` as they land)

- A client has a **kind** ("Jewellery shop") and a **contact** ("Venkatesh,
  owner"): both designs show them, and the contact is who to call next. Same
  reason `Person.title` exists.
- **Pay run** columns follow §4 (salary, unpaid days, loss of pay, to pay,
  total). The design's "Advance or bonus" column is dropped: §4 wins, and it is
  a payroll field the team doesn't need.
- **Unpaid days** = absent + ½ per half day. A weekday with no mark is not
  unpaid (no late-mark penalties, §7); it shows as "no mark" and the owner can
  correct it. Approved leave is paid.
- **Confirming a month's pay locks that month's attendance.** Mark paid is one
  step for the whole run (`PayRun.paidAt`).
- Approved leave is read from LeaveRequest, not copied into Attendance, so the
  grid (past and future) is also the leave calendar.
- Staff ask for leave from Home: a quiet "Ask for leave" link under Mark in.
- Files' kind filter uses the model's kinds (Video, Photo, Design, Print,
  Copy, Other), only those that have files. The design's "Links" isn't a kind:
  every file is a link today.
- Loading states are still: the page's title and quiet placeholder panels,
  shown after a short delay. No shimmer (nothing loops).
- Errors land on "Stuck." with Try again and a way back to Today.
- Page to page, content fades in over `--dur-quick` (the board's 150 ms snaps
  to the 160 ms token).
- Staff opening `/office` get "Lost.", as for any page that isn't theirs.
- Seed ids are stable (`job-store-launch-video`), so links and sessions survive
  a re-seed.
