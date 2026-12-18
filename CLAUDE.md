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

Next.js (App Router) + TypeScript, Postgres with Prisma, Auth.js with Google sign-in only and two roles: `owner` and `staff` (§6, Who gets in). Files are uploads to object storage or pasted Google Drive links (heavy video stays in Drive). Laptop first, light theme only. No dark mode. A screen opened on a phone (a link from WhatsApp) must still fit with no sideways scroll.

## 3. Design tokens (the only values allowed)

They live in one file, `src/styles/tokens.css`. No raw hex, px font size or duration anywhere else. Values marked (+) come from the design and were kept on purpose; a design value within half a pixel of a token snaps to the token instead of becoming a new one.

**Colour**

- ink `#141414` · paper `#FFFFFF` (panels, cards, the header bar, bubbles, buttons) · page `#F0EFEB` (the page itself, a step darker than paper so every panel stands off it) · grid line `#E9E8E3` (28px grid on the page, kept faint so it never competes with the work; the design’s white page with `#EEEFF2` lines was too busy and let panels merge into it)
- text-soft `#57534E` · line `#E2E0DC` · line-faint `#EFEDE9` · control-line `#D6D3CE`
- needs-you (highlighter) `#FFC2D6`, needs-you dot `#FF9DBE`. **Pink means “needs you” and nothing else.**
- stages: Brief `#DCD3FF`, Making `#C9EBA6`, With client `#BDE4EE`, Done `#FFE7A3`, Parked `#F3F2EF`. One pastel per stage, used only for stages.
- (+) With client is the one stage that colours a whole chip: wash `#EAF6FA`, ink `#3F5B63`.
- (+) Dashed edges: a job you help on `#8A847D`, the Parked drawer `#A8A29E`.
- (+) Speech-bubble outline `rgba(20,20,20,.18)`. Someone on leave fades back to 0.7 opacity; a button that can’t be pressed yet fades to 0.4.

**Type**

- Display: Bacasime Antique, only at the edges of a page, never inside rows or tables: the headline of a page the nav names, section titles, the sentence under a title, job and client names on their own page (and on the peek card that previews that page), big figures in summary cards, the wordmark, the one-word titles of “Lost.”, “Stuck.” and the sign-in “Hello.”, and the door’s titles, name tag and giant wordmark. Sizes: (+) 420px the giant “agency” along the bottom of the sign-in door, 150px those one-word titles, 104px long names, 64px the headline (“You haven’t marked in yet.”), (+) 52px section titles (“Who’s doing what”), (+) 42px summary figures (“₹3,10,000”, “4 jobs”), (+) 38px wordmark, 32px the sentence under a title, (+) 26px the name on a peek card. Line height 0.86, letter spacing -0.03em; (+) section titles and the headline -0.02em, wordmark -0.01em, the sentence and the headline line height 1.15.
- Numbers in the display face are Public Sans, regular: Bacasime’s own figures are old-style (small, light, bobbing), so the digits and ₹ are drawn from Public Sans by a `unicode-range` at the front of `--font-display` (`src/app/layout.tsx`). Every other character stays Bacasime.
- UI: Public Sans 400/500/600/700 for everything else. Body 14px, small 13px, label 11.5px uppercase 0.08em tracking (the same 11.5px, not uppercase, for a stage pill inside a chip). (+) 16px the one large button on a page (“Mark in”), 15px a person’s name in a row, 12px bubble text and a chip’s second line.
- Numbers in tables, and dates down a list, use tabular figures; amounts right aligned.
- Titles and headlines balance their lines; a sentence never ends on one word alone; a sentence in a panel runs at most about 70 characters (60ch).
- At 640px wide or less the display sizes step down so titles fit on one line: 420→268, 150→96, 104→64, 64→40, 52→40, 42→36, 38→32, 32→26; the page gutter goes 40→20px and the space between parts 48→40px.

**Shape and depth**

- Layout: content at most 1280px wide with a 40px gutter, on the 28px grid. The parts of a page (its head, the owner’s strip, each section) are `--space-part` apart, 48px, on every screen; controls that belong to a list (sort pills, Files’ search, the settings tabs) start its part and sit 24px over it. Every other space steps by 4px; pills keep 2px above and below their words.
- Inside a panel the same gaps do the same jobs: panels pad 24px (20px on a phone) and everything with words in it starts there, tables and file lists included; a label to what’s under it 16px (a file list 8px: its rows bring 12px); fields 16px apart; a label, its field and its hint 8px; buttons side by side 12px; a faint rule 20px from what’s above and below; a file, a table row or a history line 12px top and bottom; a section title to its panel 20px.
- Radius: panel 18px (also summary cards and the Parked drawer), card/chip 12px (also the peek card), tag 6-8px, (+) legend swatch 4px, button and pill 999px.
- Panels: white on the page colour, 1px line border, no shadow. The step in tone separates them; a shadow would stop meaning “lifted”.
- Anything white that sits straight on the page has its own edge (a line, a dashed line or a bubble outline), so no white box floats there without one.
- Shadow only on something lifted or moving: a hovered chip `0 8px 18px rgba(20,20,20,.12)`, a peek card `0 18px 40px rgba(20,20,20,.16)`.

**Motion** (see the Motion board)

- Durations: instant 100ms, quick 160ms, base 240ms, slow 420ms, sticker 900ms.
- Curves: settle `cubic-bezier(.2,.7,.2,1)` for things arriving, move `cubic-bezier(.4,0,.2,1)` for things going somewhere. No springs, no bounce.
- (+) Rows arrive 45ms apart, only the first 10 staggered. They rise once per tab visit, not on every return to a screen; the star sticker lands on every visit.
- What moves, and how (each row of the Motion board, applied everywhere):
  - Something that changes place slides from where it was (FLIP: base, move); something new fades in where it lands (quick); something gone fades out and the gap closes.
  - A panel that grows or shrinks (a form opens in place, the buttons change) eases its height (base, settle); new words fade in (quick).
  - A stage change crossfades the colours (base) and pops the new pill or bubble from 85%; a revision round that goes up pops its number.
  - Pink draws in when something starts to need you; when it stops, the highlight erases right to left first, then the new words fade in.
  - A figure that changes slides the old value out and the new one in (ChangingFigure); a bar catches up.
  - Hover and press: a chip lifts 2px with its shadow and settles to 1px with a darker step on press; buttons press 1px down; links darken while pressed. On page load only the opening moves: the title rises with its tag, the page’s stickers land once (900ms, the Motion board’s “Sticker lands”), the highlighter draws last, and rows rise on the first visit in a tab.
  - Pages fade in over quick on the move curve. A loading state shows only after slow, and never moves.
- Reduce Motion is one global rule: no animation or transition anywhere, and every state change still happens, instantly.

## 4. Components (build these once, use them everywhere)

- **AppHeader**: the wordmark (the agency’s name from Agency with a full stop, “agency.” until it is set; browser tabs carry it too), nav Home / Clients / Files / Office (Office only for owner), one search box (it searches Files; placeholder in text-soft), the user’s avatar (their Google photo if they chose it on Me), which opens the **AvatarMenu**: their name and role (an owner reads “Owner”, staff their title), then Your profile, People and Agency for owners, Your profile for staff, then Sign out. Settings stay out of the nav: people open them a few times a month. It is a full-width bar on paper with a line under it: the frame every page hangs from. Each nav item is a pill you can see is pressable, drawn like the sort pills: outlined at rest, ink edge and faint fill on hover, a pixel down on press; the page you are on is the filled ink one.
- **PageHead**: the top of a page the nav names (Home, Clients, Files, Office). The nav’s filled pill already says where you are, so there is no big page word: the sentence that says what needs you is the headline (64px display, at most one Highlight), with the tilted white Bubble tag (the date or a count) over its first words and that page’s sticker landing just past the tag. The page’s name is still the `h1`, for screen readers only. The page’s one button sits on the same row (`pageHeadStyles`: the row, its side and a quiet note there, under the headline on a phone); the settings pages use the same row, with a note where a nav page has its button.
- **PageTitle**: for pages the nav can’t name: a job’s or client’s name (104px), and “Lost.”, “Stuck.”, “Hello.” (150px). Display title + a tilted Bubble tag + one sentence under it. The tag is white for the date or a count; on a job’s own page it is the job’s current stage, in that stage’s pastel (Parked included). May hold at most one Highlight. The tag is placed as a fraction of the title size, so it keeps its place when the title steps down on a phone.
- **Bubble / StagePill**: pastel speech-bubble tag for the current stage; flat pill for stages in lists.
- **Highlight**: the pink swipe behind words that need the user, rendered as `<mark>`. The only way pink gets on screen, along with the DueDot.
- **DueDot**: small pink dot before an overdue amount or a waiting item.
- **Sticker**: drawn objects with fixed meanings: star = today, hourglass = waiting, envelope = a request, money = money, folder = files. Max 5 per screen, never inside a row, never looping. No others: the design’s coffee mug for someone on leave was dropped, because the “On leave today” bubble already says it.
- **Panel**, **SummaryCard** (owner money strip), **Button** (primary black, secondary outlined, ghost; a small size for in-panel actions), **Link button** (and **TextLink**, the same quiet underlined words when they go to another page: “See all 8 files”, “← November”), **Toggle** (a ghost button that stays pressed, filled ink: “Final only”). Everything pressable shows hover and press: primary goes to the soft ink, secondary and ghost take the faint line, and every button presses 1px down. A button that can’t be pressed yet (“Save changes” before anything changed, “Saving…”) fades to 0.4 and answers neither hover nor press; a link button that can’t goes soft.
- **JobChip** + **PeekCard**: black chip when you lead, dashed outline when you help, pale With-client blue with the days waiting when it is with the client. Every chip links to its job. Hover or focus lifts it and shows the peek. A waiting chip shows the revision round; a helper’s also names who leads it (“Helping Karthik · round 2”).
- **PersonRow**: one row per person on Home, yours first, then everyone in the order they joined: jobs they lead (soonest deadline first), then jobs they help on, then anything with a client (longest wait first). Someone on leave gets an “On leave today” bubble first and their row fades back.
- **StageTrack**: Brief → Making → With client → Done, with a loop-back arrow when the client asks for changes.
- **FileRow**: name, then job · kind · date (and who added it, on Files); the Final file carries a black “Final” pill.
- **MoneyFigure**: big display number + “of X agreed” + progress bar.
- **DataTable**: quiet table, label header, faint row lines, no zebra stripes; a white panel that scrolls sideways inside itself on a phone, never the page.
- **AttendanceGrid**: in, leave, half day, absent unpaid, Sunday, future, and no mark yet. It is also the leave calendar: approved leave shows on its days, past and future.
- **PayRunTable**: salary, unpaid days, loss of pay, to pay, total.
- **OwnerOnly**: wrapper that renders nothing for staff, enforced on the server too.
- **Door** and **NameTag** (`src/components/signin`): the sign-in page’s frame, the HELLO I’M tag and the giant wordmark. The door is the one playful page.
- **Settings form pieces** (`src/components/form`): ChoiceCards (a question whose answers each need a line: Staff or Owner), Segmented (short answers as pills: Initials or Google photo, the working week), Sheet (a modal for the one decision that holds the page back: closing a login; lifted, so it has the peek shadow; its big title and sentence are also Invite’s “Neha is on the list.”), TextField (a label, the field, a hint and a refusal under it), SaveButton + useSave (“Saving…”, then a “Saved” bubble for 2 seconds where the button was; “Stuck. That didn’t save. Your change is still here.” with Try again; a refusal in words beside it), ConflictNote (“Haneesh changed Anjali’s salary a minute ago. Yours wasn’t saved, so nothing was overwritten.” + Show the latest). Errors are ink and bold, never red. **SettingsTabs**: Me · People · Agency for owners, drawn like the nav pills; staff have only Me, so no tabs.
- **Crumbs** (“Clients / Sri Lakshmi Jewellers”; “← People” on a person and on Invite), **EmptyState** (a calm sentence and, where there is one, the next step; inside a panel, one quiet line), **PageLoading** (a still bar for the headline on a nav page, the page’s own title elsewhere, and still placeholder panels, shown only if the page takes longer than `--dur-slow`; nothing loops or shimmers).
- **ChangingFigure**: when a figure changes while you watch, the old value slides out and the new one in.
- **RiseOnce** + **useFlip**: rows rise once per tab visit (`riseClass`, `riseStyle` from `rise.ts`); anything that changes place slides from where it was (base, move curve) and anything new fades in where it lands. **HeightTween**: a panel that grows or shrinks eases its height.
- **Fold** (“Show 3 earlier changes”, “Show 2 older files”: the rest one click away), **ChangeList** (a history as sentences, newest first: a person’s pay and leave, and Agency’s “What changed, and when” with the latest six and the rest in a Fold), **Drawer** (the dashed drawer at the foot of a page, closed by default: Parked on Home, Closed logins on People), **RolePill** (Owner ink, Staff outlined, on People and Me).

## 5. Screens (follow the design, within these rules)

On every screen:

- The page hangs from the header’s line. Below it, parts are set apart by space and by their own white panels on the page colour, with no lines between them; inside a part, panels and rows keep their own lines.

- People read their own name as **you**: “Ravi (you)” on their own row, “Helping you”, “Led by Ravi, with you and Suresh”.
- Deadlines read **due today**, **due Sat 19** (within the next two weeks), **due 9 Jan** (further out), or **was due Wed 16** once passed. A date in a history line carries its year only when it isn’t this one (“28 Mar”, “4 Mar 2024”).
- Half days are written with ½: “6½ of 12”, “1½ days”, “half a day”.
- Dates are the agency’s day in India (Asia/Kolkata), not UTC. Money is rupees written the Indian way: ₹3,10,000.
- An address that doesn’t exist, or isn’t built yet, shows the “Lost.” page with the header and a way back to Today, never a bare 404. A page someone may not see (staff on Office) is “Lost.” too.
- A page that fails shows “Stuck.” with Try again and Back to Today. A slow page shows its PageLoading. Every list that can be empty says so in a sentence (EmptyState).
- Moving from page to page, the content fades in over `--dur-quick`.

- `/` **Home**: the date and the headline (“You haven’t marked in yet.”, the star beside the date) + Mark in, “On leave today” (never who marked in: other people’s mark-ins are not even read on the server), the owner’s summary strip (due from clients with what is overdue, jobs waiting on clients with the longest wait, leave requests waiting for an answer), one PersonRow per person, a legend that explains only what the rows can hold (leads it, helping, with the client, and the Brief and Making pills; each swatch drawn like the chip it explains), Parked drawer closed by default. Home refreshes itself when its tab comes back into view (at most every 30 seconds), and chips slide to their new places: a lead's chip moves from the old lead's row to the new one. If nobody has anything on, one calm sentence stands in for the rows.
  - **Ask for leave** (staff only; the owner has no one to ask): a quiet link under Mark in opens a small form in place: first day, last day, what it’s for. It is refused if it overlaps a request already waiting or approved. The answer shows in the same place: “You asked for 2 to 3 Jan. Waiting for Ravi.”, “You’re off 28 to 29 Dec.”, “Ravi said no to 24 to 26 Nov.”
  - **New job**: a quiet outlined button beside the legend (Mark in stays the one large button on Home) opens one form in place above the rows, done in under 30 seconds: the job’s name, the client, who leads it (you, unless you pick someone) and a deadline if there is one. The client field offers every client and takes a new name too, with a note that it will be added; names match ignoring case and spacing. Anyone can create a job. It starts in Brief (its first StageEvent reads “Brief came in”), and creating it opens its page, where the brief, helpers, files and amount are added.
- `/jobs/[id]` **Job**: its first job is finding the files. Files come first, the Final pinned on top, then newest first, five before the rest fold away. Then the stage track and the one next action, the brief, how it moved, people (one lead, helpers) and the Money panel (owner only). The next action is Start making in Brief and Send to client in Making. With the client it is one question with two answers: Client approved (to Done) and Client asked for changes (back to Making). A Done job has no button, only a quiet “Reopen it” link back to Making. Pink on Job: the due words, only on a job you lead or help on, when it is due today or late and not with the client; the DueDot on an overdue balance.
  - **Edited in place**, by anyone: “Rename” and “Change deadline” are quiet links above “Park this job”. Rename turns the title itself into a field in the same type and size (Enter saves, Escape cancels); the deadline opens a date beside the sentence that says when it’s due, with “No deadline” to clear it. A Done job offers no deadline change, since its sentence says when it was done. Anyone can also edit the brief, change the lead and helpers, add a file link, pick the Final, and park or unpark the job. Only the owner changes the agreed amount (under the Money figure) or records a payment.
  - **How it moved**: stage moves and every other change, oldest first, the latest six with the rest folded behind “Show N earlier changes”. A stage move has its stage’s pastel dot; any other change has a plain white dot and names who made it: “Karthik moved the deadline from Sat 19 to Tue 22”, “You set the agreed amount at ₹85,000”. Lines about money are the owner’s alone.
- `/clients` **Clients**: one card per client, the whole card a link: the name (display face at the peek size, since the card previews the client’s page), what they are and who to talk to, the people leading their jobs, a StagePill per stage with work in it (“Making · 2”) or “No work on right now”. The card’s last line is the balance and what is overdue for the owner; for staff it is the next job they have with that client and when it is due. Three sort pills (Needs you first, A to Z, Most work on), each order worked out on the server so staff never receive money: needs you first is overdue money for the owner, your own late or due-today jobs for staff, then the most recently active. Re-sorting slides the cards to their places. The tag counts clients; the headline is what is due for the owner, and for staff “You have work on with 3 clients.” A quiet New client form takes a name, what they are and who to talk to.
- `/clients/[id]` **Client**: crumbs, the name as the title with a “Client since 2018” tag and one sentence (what they are, who to talk to, how many jobs are moving), New job (the client already filled in) and Edit details, which anyone can use (name, what they are, who to talk to; names unique ignoring case and spacing; a stale edit is refused and shows theirs).
  - Owner only, left out on the server for staff: the billed / received / balance cards and Record payment (the oldest overdue job preselected), the Agreed and Balance columns with a Total, and the Payments panel (latest six, the rest folded). When a payment clears what was overdue, the highlight erases and “All paid up” takes its place.
  - Jobs: moving first (soonest deadline), then with the client, then done, newest first; done jobs from earlier years fold under the table (for the owner, any still owing stay out). A parked job shows its pill and when it was parked, and its money is left out of the total.
  - Files: the Final of each job (up to five, newest first), or the three newest files when there is no Final yet; “See all” opens Files filtered to the client. A client with no jobs shows no money section.
- `/files` **Files**: one big search across every job, matching a file’s name, its job and its client, words in any order; the kind filter shows only kinds that have files; a client filter arrives from a client’s page; the Final-only Toggle; newest first, with the year on files from earlier years. Filtering happens as you type and the address keeps up, so a search can be pasted into WhatsApp. The search is focused on a laptop, not on a phone.
- `/office` **Office** (owner only; staff get “Lost.”): the headline says what waits for an answer. Then:
  - **Leave requests**, oldest first, each with one line that helps decide: their jobs due during the leave or up to three days before it, who else is off then, and leave days taken this year. Approve or Decline; an answered request fades out and the rest slide up. Below, the approved leave coming up.
  - **Money due from clients**, most overdue first: due, overdue, how old the oldest overdue job is, last paid.
  - **Who came in**: the month’s AttendanceGrid, a count per person (in · leave · unpaid). Click a day to correct it (In, Half day, Paid leave, Absent unpaid, Clear). Earlier months open with `?month=2026-11`, back to the first month with data.
  - **The pay run**: PayRunTable with a total. Its step is derived from the date: Review while the month runs (nothing to press, only when it can be confirmed; the server refuses it too), Confirm once it has ended, then Mark paid. Confirming stores the PayLines and locks that month’s attendance; a confirmed month can’t be unlocked. Office’s one large button is “Open December pay”, which goes to it.
  - Pay is read from history (§6 Derived): a person is on a month’s run if they have a salary that month. The days before they joined and after a closed login’s last day (`lastWorkingDay`, or the day it closed) are unpaid, counted the way the month’s pay is divided, so the pay is their share; the table says “Joined 14 Dec” or “Last day 12 Dec” under the name. A confirmed month shows its stored lines and draws its grid from its stored rules, never from today’s.
  - The grid shows everyone with the agency on any day of the month (staff, and anyone on that month’s run). Days off in the working week and holidays are stripes, named in the cell’s label, and never count, whatever is marked on them; the legend says “Sunday or holiday”, “Weekend” or “Day off” by the working week. Days outside someone’s time with the agency are empty and can’t be corrected. The leave line reads “4 days of leave taken this year, 8 of 12 left.”

**The door and settings** (boards in `design/source/identity/`):

- `/signin` **The door**, for anyone not signed in (a signed-in person is sent to `/`). A white bar with the wordmark and “The studio’s own workspace · only people the owner adds”, the words on the left, the HELLO I’M name tag on the right (under them on a phone), and the giant wordmark running off the bottom. Its states come from `?state=`, a sealed `?note=` and Auth.js’s `?error=`:
  - Come on in: the date tag, “Come on in.”, “Use the Google account the owner added for you. There’s no password to remember here.”, Continue with Google, “First time? Use the address in the owner’s WhatsApp message.” Signed out is the same with “Signed out. See you soon.” on the tag.
  - Not on the list: the address tried in the tag bubble, “Not on the list yet.”, Try another Google account and “Copy a note for the owner” (“Hi, can you add <address> to agency.?”, the button reading “Copied”), a “?” on the tag. Without a note that opens, the state shows without the address and without the copy button.
  - Login closed: “Closed on 30 November”, “This login is closed.”, Use another Google account, the tag greyed with the name struck through.
  - Stuck (Google didn’t answer, any Auth.js error): “Nothing was changed”, “Stuck.”, Try again.
  - With the development picker on, a quiet “Development sign-in” link to `/signin/dev`.
- `/signin/welcome` **The welcome moment**, the one playful moment: only for a session less than 2 minutes old (otherwise straight to Home). “Morning, Anjali.” (Morning, Afternoon or Evening by the agency’s clock), “You’re on the list. Opening your day…”, the tag drops in and the short name writes in (slow, settle), then Home after about 1.5s. With Reduce Motion, Home at once; without script, an Open Home link.
- `/settings` opens `/settings/me`. Owners see Me · People · Agency tabs under the headline; staff have only Me, so no tabs. People and Agency answer staff with a real 404.
- `/settings/me` **Your profile** (everyone): “This is how the team sees you.” How the team sees you: the avatar, Initials or Google photo (the photo only once they have signed in with Google), full name, name on chips, phone for WhatsApp, Save changes (off until something changed). Your account, read-only: the Google address (“Only an owner can change this address.”), role, joined, paid leave left with a bar for anyone on the pay run (“Ask for leave” for staff, which goes to Home), Sign out and Sign out on every device. A person may change only those four fields of their own; a conflict with themselves in another tab reads “You changed your profile in another tab…”. No salary on Me.
- `/settings/people` **People** (owners): “11 people. Neha hasn’t [signed in yet].”, pink only on who hasn’t signed in; “Everyone has signed in.” when nobody waits; “Just you so far.” alone. Invite someone. One row per person on the list, you first, then the other owners, then staff, each in joining order: avatar, full name, title · address; Owner (ink) or Staff (outlined) pill; joined, or “starts 2 Jan”; this month’s salary (or the one they start on) or “Not on pay run”; paid leave left for people on the run, else “—”; Active, or the DueDot and “Invited 16 Dec · not signed in”. Each row opens the person. Closed logins fold into a dashed drawer: “Rahul Kumar · Designer · closed 30 Nov 2026 · led 2 jobs”, with Reopen login.
- `/settings/people/new` **Invite**: “Add someone to the list.” Full name, title, Google address, joins on (today), monthly salary (optional), Staff or Owner; “Add Neha to the list”; “Nothing is sent. You share the note yourself.” Then “Neha is on the list.” and the note (“Hi Neha, welcome to the team! Open <the app’s address> and press Continue with Google. Use neha.p@gmail.com, that’s the address on the list.”) with Copy message, Open WhatsApp (text only, no number) and Back to People; the form clears for the next person. The app’s address is `AUTH_URL`, else the request’s own.
- `/settings/people/[id]` **A person** (owners): ← People, the tag “Staff · Designer · since March 2024”, the full name as the title, “Leads 2 jobs · helps on 1 · last in today 9:42”. Profile (full name, name on chips, title, Google address with what changing it does, joined on, phone); What Anjali can see (Staff or Owner, “A change works on their next click. There must always be at least one owner.”); Pay (“₹45,000 a month, since April 2026”, Change the salary from a month: the first open month and the 11 after it; its history, newest first); Paid leave (left, taken, booked, Add or take away days in halves with a reason; its history; See their attendance); Close Anjali’s login…, a sheet that needs a new lead for each moving job and a last working day (today, or their first day if that is still to come). A closed person’s page says when and by whom and offers Reopen login; an owner can’t close their own.
- `/settings/agency` **Agency** (owners): “How the studio runs.” Name (applies at once; the header’s preview beside it). Working week. Holidays for this year or next (opens on next year in December); a holiday in a confirmed month can’t be added or removed and shows “Pay settled”. Pay: pay day, paid leave a year, what an unpaid day costs (with the month’s own division as the example), what a half day counts as, unused leave (lapses, or carries over up to N days); each save asks which month it applies from (the first open month by default, never a confirmed one) and a setting that only starts later says so (“From January 2027. Until then, …”). What changed, and when: every change as a sentence with who and when, newest first, the latest six, the starting rules folded into one “When the app started” line. Conflicts are per rule: saving the name never makes the pay form stale.

## 6. Data model

- Person (name: the short name on chips; fullName; initials; title such as “Designer”; role owner|staff; status invited|active|closed; email, lowercase and unique: the Google address on the list; googleSub, the Google account it is linked to on first sign-in; phone; avatarMode initials|google and googleImage; joinedOn; invitedAt/By, firstSignInAt, closedAt/By, lastWorkingDay; updatedAt/By). No salary on Person and no delete: a login is closed and can be reopened
- PersonChange (person, field, from, to, at, by): the history of a person: invited, role, address, status, names, title, joined on, phone
- Session (token, person, expires): database sessions, 30 days. Closing a login expires them at once
- SalaryChange (person, monthly amount, effective month, note, by, at): a salary is never edited, a new change starts from a month. 0 takes someone off the pay run
- LeaveAdjustment (person, days in halves, year, reason, by, at)
- AgencySettings (one row: name, working days, pay day, paid leave a year, loss-of-pay rule calendar_days|working_days, carry-over cap, half-day rule half|full|none) and SettingChange (key, old, new, effective month, by, at): the row holds the rules after every change (rewritten from the log in the same transaction as each save); the log is what any month used, and a change “from December” also applies to later months that had their own. Holiday (date, name, by): a removed holiday leaves its line in the log. A salary, a rule or a holiday never lands in a confirmed month: the server refuses it (for a salary, in the write itself)
- Client (name, since, kind such as “Jewellery shop”, contact such as “Venkatesh, owner”): names unique ignoring case, enforced by the database
- Job (title, client, lead Person, deadline, stage, agreed amount, brief text, parked date: empty unless the job is parked; Home shows “parked 3 Nov”)
- JobHelper (job, person)
- StageEvent (job, from, to, at, by): the history of stage moves
- JobChange (job, field, from, to, at, by): the history of every other change to a job: name, deadline, agreed amount, brief, lead, helpers, parked, Final, a file added, a payment recorded. `from` and `to` hold the value before and after, as text (the schema says how each field is written). Amount and payment entries are owner only, left out by the query for staff
- File (job, name, kind, url or storage key, isFinal, added by, at): only one Final per job, enforced by the database
- Payment (job, client, amount, method, date, note)
- Attendance (person, date, status in|leave|half|absent, markedAt): one per person per day
- LeaveRequest (person, from, to, reason, status pending|approved|declined)
- PayRun (month, confirmedAt, paidAt, rules: the month’s rules as they were confirmed, `PayRunRules`) and PayLine (payRun, person, salary, unpaidDays, lop, toPay): confirming locks the amounts and that month’s attendance; a confirmed month is never recomputed from today’s settings

**Who gets in.** One agency. Google sign-in only (scopes `openid email profile`), invite-only by address: an owner adds a Gmail or Workspace address on People, and the app sends nothing (the owner shares a WhatsApp note). At the door the address is lowercased and must be verified by Google; invited or active goes in (the first sign-in links the Google account and marks them active), closed is turned away with “This login is closed.”, an address not on the list sees “Not on the list yet.” with the address it tried, carried in a sealed note that expires in ten minutes, never in plain text in the address bar. Every request reads the person fresh from the database (`requireUser()`); a role or status change works on their next click. Owner pages answer staff with a real 404 (“Lost.”, `requireOwner()` in the area’s layout) and owner actions refuse on the server. `proxy.ts` only sends a request with no session cookie to `/signin`. There is always at least one active owner: role changes and closing a login take a database lock and count. Closing a login needs a new lead for every moving job they lead, takes them off jobs they help on (each in that job’s history), and ends their sessions; reopening makes them active, or invited if they never signed in. A changed Google address unlinks the old account and ends every session. `OWNER_EMAILS` and `npm run setup:owners` make the first owners (idempotent). The development picker is `/signin/dev`, only with `AUTH_DEV_LOGIN=1` outside production, and the app refuses to start in production with it set.

**Never change a job without writing its history**: a StageEvent for a stage move, a JobChange for anything else, in the same transaction as the change. An edit that changes nothing writes nothing. If someone else changed the name, deadline, amount or brief since the form was opened, the edit is refused and the page shows theirs, instead of writing over it: every edit form sends the value it opened with (`was`), and saving again after a refusal starts from theirs. A client’s details work the same way.

The two database rules Prisma’s schema can’t say (one Final per job, client names unique ignoring case) are hand-written indexes in the migrations, `File_one_final_per_job` and `Client_name_lower_key`. `npm test` fails if a migration drops either or the database lacks it.

**Derived, never typed in**

- Balance = agreed − sum of payments.
- Due from clients = the sum of positive balances on every job that isn’t parked.
- Overdue = a balance on a job marked Done more than 30 days ago (counted from the last time it was marked Done).
- Days with client = time since the last move into With client.
- Revision round = number of times the job entered With client.
- A month’s salary = the latest SalaryChange on or before that month. A month’s rules = for each setting, the latest SettingChange on or before it (the agency’s name changes at once); its holidays come from Holiday.
- Loss of pay = salary ÷ (the days in the month, or its working days, by the month’s rule) × unpaid days. An absent day is 1; a half day costs half, a full day or nothing, by the month’s rule. Approved leave is paid. A working day with no mark is not unpaid: it shows as “no mark” for the owner to correct. Days off in the working week and holidays never count as absent.
- Paid leave left = the year’s days (a share by whole months for someone who joined that year, counting the month they joined, in half days) + carried over from last year (up to the cap, if the rule carries) + the owner’s adjustments − days taken − days booked.
- Approved leave is read from LeaveRequest, never copied into Attendance; the owner can still mark a single day as Paid leave on the grid.
- For a client, over its jobs that aren’t parked: billed = the agreed amounts, received = their payments, balance = the sum of positive balances.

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
10. The server decides who sees what. Salary and money never reach a staff browser: filtered in the query, proven by a test.
11. Nothing is deleted: a login is closed and can be reopened. Every change to pay or rules is dated and says who made it; a confirmed month never changes. Never zero owners.
12. Plain words where a person reads: never “user”, “tenant”, “permission” or “role-based”. No he/she about a person: their name, or “they”.

Build one screen at a time, end to end with real data, and show me a screenshot before doing the next screen.

Before every commit, fold that session’s decisions into the main rules. Status only holds what’s built, what’s not, and what’s next.

## 9. Status (19 December 2026)

**Built.** Every screen in §5, end to end on seeded data, checked as owner and as staff, at laptop and phone widths: Home (`/`) with New job and Ask for leave, Job (`/jobs/[id]`) with every edit, Clients, Client with Record payment and Edit details, Files, and Office with leave answers, attendance corrections and the pay run. The whole data model with its history, and a seed for a 10-person agency with two months of attendance, a confirmed November pay run and leave in every state (`npm run db:reset`). Every component in §4. A development-only sign-in picker (`/signin/dev`), “Lost.”, “Stuck.” and a loading state for every page. `npm test`: derived values, dates, stage moves, file links, history lines, form input, client and file search rules, leave, attendance, the pay run, and the two hand-written indexes. `npm run shots <screen>` compares a screen with its design (`--as=Name`, `--phone`); `node scripts/final-shots.mjs` fills `review/final/`.

**Identity built** (brief: `docs/MASTER-PROMPT-identity.md`, plan: `docs/plan-identity.md`, boards: `design/source/identity/`, shots: `review/identity/`): Google sign-in, invite-only, with the door, its states and the welcome moment; the avatar menu; Me, People, Invite, a person’s page and Agency; salaries, rules, holidays and leave read from their dated history, by the pay run and Office too; closing and reopening logins; never zero owners; `npm run setup:owners`. Tests for all of it, including access against a real throwaway database (`agency_test`) and `src/app/staffMoney.e2e.test.ts`, which reads every page staff can reach on the running app and finds no salary, pay or client amount (it skips when no app answers at `APP_URL`, default :3100). `npm run shots` knows signin, welcome, not-listed, closed, stuck, me, people, invite, person, agency. Hosting is prepared, not done: `vercel.json` (Mumbai), migrations in the production build, `docs/hosting.md` with Haneesh’s steps, the restore drill and `npm run check:restore`.

**Not built.** Hosting itself (Haneesh’s steps in `docs/hosting.md`). Moving a job to another client. Unlocking a confirmed pay month. File uploads to storage: files are links only.

**Next.** The polish pass (consistency, layout and type, depth and motion, states, performance, accessibility), then Haneesh’s hosting steps.
