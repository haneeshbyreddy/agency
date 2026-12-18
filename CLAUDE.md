# Build prompt: agency workspace

The design is in `design/`. `design/source/` holds the exact HTML and CSS of every screen from the design canvas (01-home to 08-rules): read it for exact spacing, colours and markup, but rebuild it as real components, don't copy it wholesale (it uses a canvas runtime that isn't included). `design/stickers/` has the five sticker SVGs to use as they are. If `design/screenshots/` exists, those images are the visual target. This file is the reasoning and the laws.

## 1. Intent (read this first, decide everything else from it)

**Who it is for.** A small ad agency of about 10 people who make a mix of everything: videos, shoots, print, social. One owner, the rest are the team. They live on laptops and on WhatsApp.

**The two pains.** “Who’s doing what” and “where is that file.” Everything on screen serves one of those, plus the owner’s simple money and attendance tracking.

**The desire.** It should feel like a working notebook on the studio wall, not software. Someone new should understand any screen within 2 minutes without being shown.

**The essence.** Three nouns only: Jobs, People, Clients. Every screen is one of those nouns, or a list of them. Show only what helps someone decide what to do next. Hide the rest one click away (progressive disclosure).

**The enemy.** Data-entry tax. If a field exists only so a report can be made, cut it. No timers, no status meetings in software form. WhatsApp stays as the chat; this app never becomes a chat.

**The motivation for the look.** Loud at the edges, calm where people work. Big serif titles, a pink highlighter, pastel speech-bubble tags and a few drawn stickers live around the edges of a page. The rows and tables people scan all day stay plain.

## 2. Stack (a default, change it if you have a reason)

Next.js (App Router) + TypeScript, Postgres with Prisma, Auth.js with two roles: `owner` and `staff`. Files are uploads to object storage or pasted Google Drive links (heavy video stays in Drive). Laptop first, light theme only. No dark mode.

## 3. Design tokens (the only values allowed)

Put these in one tokens file (CSS variables or a Tailwind theme). No raw hex, px font size or duration anywhere else.

**Colour**

- ink `#141414` · paper `#FFFFFF` · grid line `#EEEFF2` (28px grid on the page background)
- text-soft `#57534E` · line `#E2E0DC` · line-faint `#EFEDE9` · control-line `#D6D3CE`
- needs-you (highlighter) `#FFC2D6`, needs-you dot `#FF9DBE`. **Pink means “needs you” and nothing else.**
- stages: Brief `#DCD3FF`, Making `#C9EBA6`, With client `#BDE4EE`, Done `#FFE7A3`, Parked `#F3F2EF`. One pastel per stage, used only for stages.

**Type**

- Display: Bacasime Antique, only for page titles, job and client names on their own page, and big money figures. Two sizes: 150px for one-word page titles (“Today.”, “Clients.”), 104px for long names. Line height 0.86, letter spacing -0.03em. Sentence under a title: Bacasime 32px.
- UI: Public Sans 400/500/600/700 for everything else. Body 14px, small 13px, label 11.5px uppercase 0.08em tracking.
- Numbers in tables use tabular figures, right aligned.

**Shape and depth**

- Radius: panel 18px, card/chip 12px, tag 6-8px, button and pill 999px.
- Panels: white, 1px line border, no shadow.
- Shadow only on something lifted or moving: a hovered chip `0 8px 18px rgba(20,20,20,.12)`, a peek card `0 18px 40px rgba(20,20,20,.16)`.

**Motion** (see the Motion board)

- Durations: instant 100ms, quick 160ms, base 240ms, slow 420ms, sticker 900ms.
- Curves: settle `cubic-bezier(.2,.7,.2,1)` for things arriving, move `cubic-bezier(.4,0,.2,1)` for things going somewhere. No springs, no bounce.

## 4. Components (build these once, use them everywhere)

- **AppHeader**: “agency.” wordmark (a stand-in), nav Home / Clients / Files / Office (Office only for owner), one search box, the user’s avatar.
- **PageTitle**: display title + a tilted white Bubble tag (the date or a count) + one sentence under it. May hold at most one Highlight.
- **Bubble / StagePill**: pastel speech-bubble tag for the current stage; flat pill for stages in lists.
- **Highlight**: the pink swipe behind words that need the user. The only way pink gets on screen, along with the DueDot.
- **DueDot**: small pink dot before an overdue amount or a waiting item.
- **Sticker**: drawn objects with fixed meanings: star = today, hourglass = waiting, envelope = a request, money = money, folder = files. Max 5 per screen, never inside a row, never looping.
- **Panel**, **SummaryCard** (owner money strip), **Button** (primary black, secondary outlined, ghost), **Link button**.
- **JobChip** + **PeekCard**: black chip when you lead, dashed outline when you help. Hover or focus lifts it and shows the peek.
- **PersonRow**: one row per person on Home: their led jobs, then jobs they help on, then anything waiting.
- **StageTrack**: Brief → Making → With client → Done, with a loop-back arrow when the client asks for changes.
- **FileRow**: name, job, client, kind, date; the Final file carries a black “Final” pill.
- **MoneyFigure**: big display number + “of X agreed” + progress bar.
- **DataTable**: quiet table, label header, faint row lines, no zebra stripes.
- **AttendanceGrid**: in, leave, half day, absent unpaid, Sunday, future.
- **PayRunTable**: salary, unpaid days, loss of pay, to pay, total.
- **OwnerOnly**: wrapper that renders nothing for staff, enforced on the server too.

## 5. Screens (match the screenshots)

- `/` **Home**: “Today.” + Mark in, “On leave today” (never who marked in), one PersonRow per person, Parked drawer closed by default.
- `/jobs/[id]` **Job**: stage track and the one next action, files with one Final, brief, how it moved, people (one lead, helpers), Money panel (owner only).
- `/clients` **Clients**: cards with leads, stages, balance (owner only).
- `/clients/[id]` **Client**: billed / received / balance strip and payments (owner only), jobs, files.
- `/files` **Files**: one big search, kind filter, Final-only toggle, newest first.
- `/office` **Office** (owner only): leave requests, money due by age, who came in this month, monthly pay run.

## 6. Data model

- Person (name, initials, role owner|staff, monthly salary, active)
- Client (name, since)
- Job (title, client, lead Person, deadline, stage, agreed amount, brief text, parked flag)
- JobHelper (job, person)
- StageEvent (job, from, to, at, by): the history; never change the stage without writing one
- File (job, name, kind, url or storage key, isFinal, added by, at): only one Final per job
- Payment (job, client, amount, method, date, note)
- Attendance (person, date, status in|leave|half|absent, markedAt)
- LeaveRequest (person, from, to, reason, status pending|approved|declined)
- PayRun (month, confirmedAt) and PayLine (payRun, person, salary, unpaidDays, lop, toPay)

**Derived, never typed in**

- Balance = agreed − sum of payments.
- Overdue = a balance on a job marked Done more than 30 days ago.
- Days with client = time since the last move into With client.
- Revision round = number of times the job entered With client.
- Loss of pay = salary ÷ days in month × unpaid days. A half day counts as 0.5.

## 7. Leave out (do not build, even if it seems helpful)

Timesheets and timers. Budgets, profitability and utilisation reports. Hour-based capacity, tentative bookings, placeholders. Gantt charts and task dependencies. Custom fields, many views per board, automation builders. Built-in chat or channels. A notification inbox for every change. Client logins or portals. Proofing and on-image markup. Sales pipeline, proposals, contracts, e-signatures. Payment gateway, auto-charge, recurring billing, multi-currency, GST. Shifts, geofencing, biometric sync, late-mark penalties. Statutory payroll, appraisals, hiring.

## 8. Laws to check before you call any screen done

1. No colour, size, radius or duration that isn’t a token.
2. Bacasime appears only in titles, names on their own page and big money figures.
3. Pink appears only through Highlight or DueDot, and only on things that need the person looking.
4. Stage pastels appear only on stages.
5. At most 5 stickers on a screen; none inside a row.
6. Shadows only on lifted or moving objects.
7. Owner-only data is filtered on the server, not just hidden.
8. Every motion explains a change; with Reduce Motion on, nothing moves but every state still changes.
9. Compare each screen with its screenshot side by side and list any differences before moving on.

Build Home first, end to end with real data, and show me a screenshot before doing the next screen.
