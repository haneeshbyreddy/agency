# Build prompt: agency workspace

The design is in `design/`. `design/source/` holds the exact HTML and CSS of every screen from the design canvas (01-home to 08-rules): read it for exact spacing, colours and markup, but rebuild it as real components, don't copy it wholesale (it uses a canvas runtime that isn't included; `scripts/design-preview/support.js` is a stand-in that renders it). `design/stickers/` has the five sticker SVGs to use as they are. `design/screenshots/` is empty, so the visual target is `design/source` as rendered by `npm run shots`. The design is a guide, not a pixel target: where it disagrees with this file, this file wins. This file is the reasoning and the laws, and the single source of truth; `docs/decisions.md` is the history of how some of them were settled.

## 1. Intent (read this first, decide everything else from it)

**Who it is for.** A small ad agency of about 10 people who make a mix of everything: videos, shoots, print, social. One owner, the rest are the team. They live on laptops and on WhatsApp.

**The two pains.** “Who’s doing what” and “where is that file.” Everything on screen serves one of those, plus the owner’s simple money and attendance tracking.

**The desire.** It should feel like a working notebook on the studio wall, not software. Someone new should understand any screen within 2 minutes without being shown.

**The essence.** Three nouns only: Jobs, People, Clients. Every screen is one of those nouns, or a list of them. Show only what helps someone decide what to do next. Hide the rest one click away (progressive disclosure).

**The enemy.** Data-entry tax. If a field exists only so a report can be made, cut it. No timers, no status meetings in software form. WhatsApp stays as the chat; this app never becomes a chat.

**The motivation for the look.** Loud at the edges, calm where people work. Big serif titles, a pink highlighter, pastel speech-bubble tags and a few drawn stickers live around the edges of a page. The rows and tables people scan all day stay plain.

## 2. Stack (a default, change it if you have a reason)

Next.js (App Router) + TypeScript, Postgres with Prisma, Auth.js with two roles: `owner` and `staff`. Files are uploads to object storage or pasted Google Drive links (heavy video stays in Drive). Laptop first, light theme only. No dark mode. A screen opened on a phone (a link from WhatsApp) must still fit with no sideways scroll.

## 3. Design tokens (the only values allowed)

They live in one file, `src/styles/tokens.css`. No raw hex, px font size or duration anywhere else. Values marked (+) come from the design and were kept on purpose; a design value within half a pixel of a token snaps to the token instead of becoming a new one.

**Colour**

- ink `#141414` · paper `#FFFFFF` · grid line `#EEEFF2` (28px grid on the page background)
- text-soft `#57534E` · line `#E2E0DC` · line-faint `#EFEDE9` · control-line `#D6D3CE`
- needs-you (highlighter) `#FFC2D6`, needs-you dot `#FF9DBE`. **Pink means “needs you” and nothing else.**
- stages: Brief `#DCD3FF`, Making `#C9EBA6`, With client `#BDE4EE`, Done `#FFE7A3`, Parked `#F3F2EF`. One pastel per stage, used only for stages.
- (+) With client is the one stage that colours a whole chip: wash `#EAF6FA`, ink `#3F5B63`.
- (+) Dashed edges: a job you help on `#8A847D`, the Parked drawer `#A8A29E`.
- (+) Speech-bubble outline `rgba(20,20,20,.18)`. Someone on leave fades back to 0.7 opacity.

**Type**

- Display: Bacasime Antique, only at the edges of a page, never inside rows or tables: page and section titles, the sentence under a page title, job and client names on their own page (and on the peek card that previews that page), big figures in summary cards, and the wordmark. Sizes: 150px one-word page titles (“Today.”, “Clients.”), 104px long names, (+) 52px section titles (“Who’s doing what”), (+) 42px summary figures (“₹3,10,000”, “4 jobs”), (+) 38px wordmark, 32px the sentence under a title, (+) 26px the name on a peek card. Line height 0.86, letter spacing -0.03em; (+) section titles -0.02em, wordmark -0.01em, the sentence line height 1.15.
- UI: Public Sans 400/500/600/700 for everything else. Body 14px, small 13px, label 11.5px uppercase 0.08em tracking (the same 11.5px, not uppercase, for a stage pill inside a chip). (+) 16px the one large button on a page (“Mark in”), 15px a person’s name in a row, 12px bubble text and a chip’s second line.
- Numbers in tables use tabular figures, right aligned.
- At 640px wide or less the display sizes step down so titles fit on one line: 150→96, 104→64, 52→40, 42→36, 38→32, 32→26; the page gutter goes 40→20px.

**Shape and depth**

- Layout: content at most 1280px wide with a 40px gutter, on the 28px grid.
- Radius: panel 18px (also summary cards and the Parked drawer), card/chip 12px (also the peek card), tag 6-8px, (+) legend swatch 4px, button and pill 999px.
- Panels: white, 1px line border, no shadow.
- Shadow only on something lifted or moving: a hovered chip `0 8px 18px rgba(20,20,20,.12)`, a peek card `0 18px 40px rgba(20,20,20,.16)`.

**Motion** (see the Motion board)

- Durations: instant 100ms, quick 160ms, base 240ms, slow 420ms, sticker 900ms.
- Curves: settle `cubic-bezier(.2,.7,.2,1)` for things arriving, move `cubic-bezier(.4,0,.2,1)` for things going somewhere. No springs, no bounce.
- (+) Rows arrive 45ms apart, only the first 10 staggered. They rise once per tab visit, not on every return to a screen; the star sticker lands on every visit.
- Reduce Motion is one global rule: no animation or transition anywhere, and every state change still happens, instantly.

## 4. Components (build these once, use them everywhere)

- **AppHeader**: “agency.” wordmark (a stand-in), nav Home / Clients / Files / Office (Office only for owner), one search box (it searches Files; placeholder in text-soft), the user’s avatar.
- **PageTitle**: display title + a tilted Bubble tag + one sentence under it. The tag is white for the date or a count; on a job’s own page it is the job’s current stage, in that stage’s pastel (Parked included). May hold at most one Highlight. The tag and any sticker are placed as a fraction of the title size, so they keep their place when the title steps down on a phone.
- **Bubble / StagePill**: pastel speech-bubble tag for the current stage; flat pill for stages in lists.
- **Highlight**: the pink swipe behind words that need the user, rendered as `<mark>`. The only way pink gets on screen, along with the DueDot.
- **DueDot**: small pink dot before an overdue amount or a waiting item.
- **Sticker**: drawn objects with fixed meanings: star = today, hourglass = waiting, envelope = a request, money = money, folder = files. Max 5 per screen, never inside a row, never looping. No others: the design’s coffee mug for someone on leave was dropped, because the “On leave today” bubble already says it.
- **Panel**, **SummaryCard** (owner money strip), **Button** (primary black, secondary outlined, ghost), **Link button**.
- **JobChip** + **PeekCard**: black chip when you lead, dashed outline when you help, pale With-client blue with the days waiting when it is with the client. Every chip links to its job. Hover or focus lifts it and shows the peek. A waiting chip shows the revision round; a helper’s also names who leads it (“Helping Karthik · round 2”).
- **PersonRow**: one row per person on Home, yours first, then everyone in the order they joined: jobs they lead (soonest deadline first), then jobs they help on, then anything with a client (longest wait first). Someone on leave gets an “On leave today” bubble first and their row fades back.
- **StageTrack**: Brief → Making → With client → Done, with a loop-back arrow when the client asks for changes.
- **FileRow**: name, job, client, kind, date; the Final file carries a black “Final” pill.
- **MoneyFigure**: big display number + “of X agreed” + progress bar.
- **DataTable**: quiet table, label header, faint row lines, no zebra stripes.
- **AttendanceGrid**: in, leave, half day, absent unpaid, Sunday, future.
- **PayRunTable**: salary, unpaid days, loss of pay, to pay, total.
- **OwnerOnly**: wrapper that renders nothing for staff, enforced on the server too.

## 5. Screens (follow the design, within these rules)

On every screen:

- People read their own name as **you**: “Ravi (you)” on their own row, “Helping you”, “Led by Ravi, with you and Suresh”.
- Deadlines read **due today**, **due Sat 19** (within the next two weeks), **due 9 Jan** (further out), or **was due Wed 16** once passed.
- Dates are the agency’s day in India (Asia/Kolkata), not UTC. Money is rupees written the Indian way: ₹3,10,000.
- An address that doesn’t exist, or isn’t built yet, shows the “Lost.” page with the header and a way back to Today, never a bare 404.

- `/` **Home**: “Today.” + Mark in, “On leave today” (never who marked in: other people’s mark-ins are not even read on the server), the owner’s summary strip (due from clients with what is overdue, jobs waiting on clients with the longest wait, leave requests waiting for an answer), one PersonRow per person, a legend that explains only what the rows can hold (leads it, helping, with the client, and the Brief and Making pills; each swatch drawn like the chip it explains), Parked drawer closed by default.
  - **New job**: a quiet outlined button beside the legend (Mark in stays the one large button on Home) opens one form in place above the rows, done in under 30 seconds: the job’s name, the client, who leads it (you, unless you pick someone) and a deadline if there is one. The client field offers every client and takes a new name too, with a note that it will be added; names match ignoring case and spacing. Anyone can create a job. It starts in Brief (its first StageEvent reads “Brief came in”), and creating it opens its page, where the brief, helpers, files and amount are added.
- `/jobs/[id]` **Job**: its first job is finding the files. Files come first, the Final pinned on top, then newest first, five before the rest fold away. Then the stage track and the one next action, the brief, how it moved, people (one lead, helpers) and the Money panel (owner only). The next action is Start making in Brief and Send to client in Making. With the client it is one question with two answers: Client approved (to Done) and Client asked for changes (back to Making). A Done job has no button, only a quiet “Reopen it” link back to Making. Pink on Job: the due words, only on a job you lead or help on, when it is due today or late and not with the client; the DueDot on an overdue balance.
  - **Edited in place**, by anyone: “Rename” and “Change deadline” are quiet links above “Park this job”. Rename turns the title itself into a field in the same type and size (Enter saves, Escape cancels); the deadline opens a date beside the sentence that says when it’s due, with “No deadline” to clear it. A Done job offers no deadline change, since its sentence says when it was done. Anyone can also edit the brief, change the lead and helpers, add a file link, pick the Final, and park or unpark the job. Only the owner changes the agreed amount (under the Money figure) or records a payment.
  - **How it moved**: stage moves and every other change, oldest first, the latest six with the rest folded behind “Show N earlier changes”. A stage move has its stage’s pastel dot; any other change has a plain white dot and names who made it: “Karthik moved the deadline from Sat 19 to Tue 22”, “You set the agreed amount at ₹85,000”. Lines about money are the owner’s alone.
- `/clients` **Clients**: cards with leads, stages, balance (owner only).
- `/clients/[id]` **Client**: billed / received / balance strip and payments (owner only), jobs, files.
- `/files` **Files**: one big search, kind filter, Final-only toggle, newest first.
- `/office` **Office** (owner only): leave requests, money due by age, who came in this month, monthly pay run.

## 6. Data model

- Person (name, initials, job title such as “Designer”, role owner|staff, monthly salary, active)
- Client (name, since): names unique ignoring case, enforced by the database
- Job (title, client, lead Person, deadline, stage, agreed amount, brief text, parked date: empty unless the job is parked; Home shows “parked 3 Nov”)
- JobHelper (job, person)
- StageEvent (job, from, to, at, by): the history of stage moves
- JobChange (job, field, from, to, at, by): the history of every other change to a job: name, deadline, agreed amount, brief, lead, helpers, parked, Final, a file added, a payment recorded. `from` and `to` hold the value before and after, as text (the schema says how each field is written). Amount and payment entries are owner only, left out by the query for staff
- File (job, name, kind, url or storage key, isFinal, added by, at): only one Final per job, enforced by the database
- Payment (job, client, amount, method, date, note)
- Attendance (person, date, status in|leave|half|absent, markedAt): one per person per day
- LeaveRequest (person, from, to, reason, status pending|approved|declined)
- PayRun (month, confirmedAt) and PayLine (payRun, person, salary, unpaidDays, lop, toPay)

**Never change a job without writing its history**: a StageEvent for a stage move, a JobChange for anything else, in the same transaction as the change. An edit that changes nothing writes nothing. If someone else changed the name, deadline, amount or brief a moment earlier, the edit is refused and the page shows theirs, instead of writing over it.

The two database rules Prisma’s schema can’t say (one Final per job, client names unique ignoring case) are hand-written indexes in the migrations, `File_one_final_per_job` and `Client_name_lower_key`. `npm test` fails if a migration drops either or the database lacks it.

**Derived, never typed in**

- Balance = agreed − sum of payments.
- Due from clients = the sum of positive balances on every job that isn’t parked.
- Overdue = a balance on a job marked Done more than 30 days ago (counted from the last time it was marked Done).
- Days with client = time since the last move into With client.
- Revision round = number of times the job entered With client.
- Loss of pay = salary ÷ days in month × unpaid days. A half day counts as 0.5.

## 7. Leave out (do not build, even if it seems helpful)

Timesheets and timers. Budgets, profitability and utilisation reports. Hour-based capacity, tentative bookings, placeholders. Gantt charts and task dependencies. Custom fields, many views per board, automation builders. Built-in chat or channels. A notification inbox for every change. Client logins or portals. Proofing and on-image markup. Sales pipeline, proposals, contracts, e-signatures. Payment gateway, auto-charge, recurring billing, multi-currency, GST. Shifts, geofencing, biometric sync, late-mark penalties. Statutory payroll, appraisals, hiring.

## 8. Laws to check before you call any screen done

1. No colour, size, radius or duration that isn’t a token in `src/styles/tokens.css`.
2. Bacasime appears only at the edges: titles, names on their own page (or the peek card that previews it), big summary figures and the wordmark. Never in a row or table.
3. Pink appears only through Highlight or DueDot, and only on things that need the person looking.
4. Stage pastels appear only on stages.
5. At most 5 stickers on a screen; none inside a row.
6. Shadows only on lifted or moving objects.
7. Owner-only data is filtered on the server, not just hidden.
8. Every motion explains a change; with Reduce Motion on, nothing moves but every state still changes.
9. Compare each screen with its design side by side (`npm run shots`) and list any differences before moving on. A difference this file calls for is fine; say which rule it follows.

Build one screen at a time, end to end with real data, and show me a screenshot before doing the next screen.

Before every commit, fold that session’s decisions into the main rules. Status only holds what’s built, what’s not, and what’s next.

## 9. Status (18 December 2026)

**Built.** Home (`/`) with New job, and Job (`/jobs/[id]`) with every edit in §5, each end to end on seeded data, checked as owner and as staff, at laptop and phone widths. The whole data model with its history, and a seed for a 10-person agency (`npm run db:reset`); Store launch video carries a full set of files with a Final. Components: AppHeader, PageTitle, Bubble/StagePill, Highlight/DueDot, Sticker, Panel, SummaryCard, Button/Link button, JobChip/PeekCard, PersonRow, ParkedDrawer, OwnerOnly, StageTrack, FileRow, MoneyFigure. A development-only sign-in picker (`/signin`) and the “Lost.” page (also for a job that doesn’t exist). `npm test`: derived values, dates, stage moves, file links, history lines, form input, and the two hand-written indexes. `npm run shots` and `npm run shots job` compare Home and Job with their designs; `review/` also holds the New job form and the Job edits.

**Not built.** The Clients, Client, Files and Office screens; their links land on “Lost.”. DataTable, AttendanceGrid, PayRunTable. Moving a job to another client. Real sign-in: only the dev picker exists, behind `AUTH_DEV_LOGIN=1`. File uploads to storage: Job takes links only.

**Next.** Clients (`/clients`).
