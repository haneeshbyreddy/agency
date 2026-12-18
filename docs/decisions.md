# Decisions

> History. Everything below was folded into `CLAUDE.md` on 18 December 2026,
> after Home. `CLAUDE.md` is the source of truth; change the rules there.

Calls made while building, where `design/source` and `CLAUDE.md` disagreed or
said nothing.

## Where the design and CLAUDE.md disagree

| Question | Decision | Why |
| --- | --- | --- |
| Values the design uses that §3 doesn't list | Values within half a pixel of a §3 token snap to it (12.5 → 13px, 11 → 11.5px). Radii use §3's panel 18 / card 12. The rest are kept as tokens, marked `+` in `src/styles/tokens.css`. | Law 1 is about one closed set of values. The kept ones (52/42/26 display, 15/16/12 UI, the waiting-chip blue wash) each do a job nothing in §3 does. |
| Bacasime on summary figures ("4 jobs") and the peek card's job name | Keep it | Both sit at the edges or are lifted above the rows: "loud at the edges, calm where people work". The peek card is a preview of the job's own page. Rows stay Public Sans. |
| The coffee-mug sticker in an on-leave row | Removed | It repeated the "On leave today" bubble, broke "no sticker in a row", and pushed the owner's Home past 5 stickers. |
| Legend under "Who's doing what" | Only what appears in the rows: the three chip kinds and the Brief and Making pills | Done jobs never appear on Home, and "With client" was shown twice. Each swatch is drawn like the chip it explains. |
| Search placeholder colour | `--text-soft` | The design left the browser's default grey, which isn't a token. |

## Not in either

- A person has a job title (`Person.title`, "Designer") and parked jobs keep a date (`Job.parkedAt`) instead of a flag, because Home shows both.
- People read their own name as **you**: "Helping you", "Led by Ravi, with you and Suresh".
- Deadlines read **due today**, **due Sat 19** (the next two weeks), **due 9 Jan**, or **was due Wed 16**.
- A helper's waiting chip names who leads it: "Helping Karthik · round 2".
- "Due from clients" is the sum of positive balances on all jobs that aren't parked. Overdue follows §6.
- Home never reads anyone else's mark-in, only who is on leave (§5).
- On a phone the display sizes step down (150 → 96 and so on) so titles fit. Laptop stays first.
- Unbuilt pages show an on-brand "Lost." page with the header, not a bare 404.
- Rows rise once per tab visit. The star lands on every visit to Home. Reduce Motion turns all of it off, live.

## Finishing the rest (18 December 2026, wave 0)

Folded into `CLAUDE.md` with the screens they belong to. The plan for this run is `docs/plan.md`.

| Question | Decision | Why |
| --- | --- | --- |
| The Clients and Client designs show "Jewellery shop · Venkatesh, owner" | `Client.kind` and `Client.contact`, plain text, empty by default | The contact is who to call next; same reason `Person.title` exists. Not a report field. |
| The design's pay run has an "Advance or bonus" column | Dropped. Columns follow §4: salary, unpaid days, loss of pay, to pay, total | §4 wins; advances are statutory-payroll territory (§7). |
| What counts as an unpaid day | Absent = 1, half day = ½. Approved leave is paid. A weekday with no mark is not unpaid: it shows as "no mark" and the owner can correct it | §7 rules out late-mark penalties; forgetting to press Mark in shouldn't cost a day's pay. |
| When attendance locks | Confirming a month's pay locks that month's attendance. Mark paid is one step for the whole run (`PayRun.paidAt`) | The design's "Attendance locks" needed a moment; confirming is the moment the numbers stop moving. |
| Where approved leave lives | Read from `LeaveRequest`, never copied into `Attendance` | One source: the grid (past and future) is also the leave calendar, and Home's "On leave today" already reads it. |
| Where staff ask for leave | Home, a quiet "Ask for leave" link under Mark in; the answer shows there too | Staff have no Office. Home is where they already start the day. |
| Files' kind filter | The model's kinds (Video, Photo, Design, Print, Copy, Other), only those that have files | The design's "Images / Documents / Links" don't match the data; every file is a link today. |
| Loading | The page's own title and still placeholder panels, after a short delay | Nothing may loop or shimmer (Motion board); a fast page never flashes it. |
| Errors | "Stuck." with Try again and Back to Today | Same voice as "Lost."; always a way back. |
| Page to page | Content fades in over `--dur-quick`, the move curve | The board's 150 ms snaps to the 160 ms token. |
| Staff opening `/office` | "Lost.", as for any page that isn't theirs | Says nothing about what's there. |
| Seed ids | Stable (`person-ravi`, `client-apex`, `job-store-launch-video`) | Links and signed-in sessions survive a re-seed; screenshots have fixed addresses. |
| Buttons on hover and press | Primary lifts to the soft ink on hover; secondary and ghost take the faint line colour; every button presses 1px down | Hover and press must show on everything pressable, with colours already in the tokens. |
| Moving things | One FLIP helper (`useFlip`, `Flip`, `RiseOnce flip`) reading durations from the tokens: base, move curve | Anything that changes place slides so the eye follows it; nothing moves with Reduce Motion on. |

## Wave 1: Clients, Client, Files (18 December 2026)

| Question | Decision | Why |
| --- | --- | --- |
| Order of client cards | Sorted on the server: what needs you first (overdue for the owner, your own late or due-today jobs for staff), then most recently active | Staff never receive money, so a money sort can't run in the browser. |
| Staff sentence under "Clients." | "You have work on with 3 of them." and a card footer "Next for you…" | Staff read everything as **you** (§5); the owner's money line has no staff twin. |
| Card names | Bacasime at the peek size (26px) | A card previews the client's own page, as the peek card previews a job's. |
| Client page sentence | The display sentence (32px) from `kind` and `contact`, plus how many jobs are moving | §4: PageTitle has one sentence in the display face. The design used small Public Sans. |
| Client jobs order | Moving jobs first (soonest deadline), then with the client, then done newest first | What someone can act on comes first; the design put the waiting job on top. |
| Job names in tables | Sentence case, not the design's uppercase | Calm where people work; uppercase is for the 11.5px labels only. |
| Done jobs from earlier years | Fold under the table. For the owner, any still owing money stay visible; staff fold by year only | The fold mustn't hint at money to staff (law 7). |
| Client Files panel | Up to 5 Finals, newest first, or the 3 newest files when no job has a Final; "See all" goes to Files filtered to the client | Its first job is "where is that file"; the Final is the one asked for. |
| A client with no jobs | No money section | Nothing to record a payment against. |
| Editing a client | Anyone can edit the name, kind and contact. Names stay unique ignoring case and spacing; a stale edit is refused and shows theirs | Same rule as a job's name (§6). |
| Unknown client id | "Lost." (HTTP 200 because the page streams behind its loading state) | The page is what people see; an internal tool needs no crawler status. |
| Files search | Filters in the browser over the whole list, the address kept in step with `replaceState`; focused on laptop only | 64 files is small; a phone keyboard shouldn't jump up. |
| A file's second line | Job · kind · date, plus who added it on Files; past-year files show the year | "Where is that file" is answered by the job; the year stops 9 Jan from being read as next month. |
| Months | Fixed three-letter names ("Sep", not the browser's "Sept") | Dates must read the same in every table. |
| Rise helpers for server components | `riseClass` and `riseStyle` live in `src/components/rise.ts` | A "use client" file's exports are only references on the server. |

## Wave 1: Office (18 December 2026)

| Question | Decision | Why |
| --- | --- | --- |
| What helps the owner answer a leave request | One line under it: their jobs due during the leave or up to 3 days before, who else is off then, and leave days taken this year | Exactly what decides yes or no; nothing to look up elsewhere. |
| Money due table | Adds an "Oldest" column (days since the oldest overdue job was marked Done), sorted by overdue | "Money due by age" (§5) needs the age on the row. |
| Pay run steps | Derived, not stored as a status: Review while the month runs, Confirm once it has ended, then Mark paid | No status field to keep in step; the dates already say it. |
| Unpaid days in the pay run | Loss of pay per §6, from absent (1) and half days (½); weekdays with no mark are counted in the note below, never charged | Forgetting Mark in shouldn't cost pay (wave 0). |
| Months you can open | From the first recorded month up to this one (`?month=2026-11`); anything else is "Lost." | Future months have nothing to pay. |
| A confirmed month | Shows its stored PayLines ("Confirmed 30 Nov, paid 1 Dec") and can't be unlocked | Confirmed amounts are what was paid; reopening invites silent changes. |
| The grid legend | Adds "No mark yet" | A blank weekday has to be told apart from a future day. |
| Correcting a day | Click or Enter on a day opens a small menu in place (In, Half day, Paid leave, Absent unpaid, Clear); Escape closes it and focus returns to the day | The design said "Click any day to correct it". |
| Office's one large button | "Open December pay", which goes to the pay run; Confirm is the standard size | One large button per page (§3). |
| Stickers | Envelope only while a request waits; the money sticker on the money panel | Stickers carry meaning (law 5). |
| The leave panel | Not tilted | Only summary cards tilt on the rules sheet, and a tilt broke FLIP. |
| Only one list rises | The money rows | Two lists sharing one rise name cut each other off. |
| The month tag on a phone | `PageTitle tagEndOnPhone` hangs it from the title's right edge | "December 2026 · only you see this" is too long to sit at its laptop place. |
| Table weight | `tableStyles.strong` now outweighs the row rule | It never applied before. |
| FLIP inside a tilted panel | `useFlip` compares layout width, not the box on screen | A tilted parent's box changes as items move, which made FLIP skip every move. |

## Wave 2: the craft pass (18 December 2026)

| Question | Decision | Why |
| --- | --- | --- |
| A panel that grows or shrinks (a form opens, a stage move changes the buttons) | Its height eases to the new size (base, settle); new words fade in (quick) | The Motion board's "drawer opens" row. A jump in height loses the eye. |
| A stage move | The track's colours crossfade, the new current bubble pops from 85%, the loop-back line fades in, and the title's tag crossfades to the new pastel (Bubble now transitions its background) | Each part shows what changed; no part moves for show. |
| Focus after a stage move | The panel's form, not the new button | A second Enter mustn't approve the job by accident. |
| Making a file the Final | It slides to the top (FLIP), the old Final slides into date order, the pill pops, and focus goes to the new Final's link | "Where is that file" must follow the file. |
| A new history line, helper or payment | Fades in at its place; the rest slide to make room | Same FLIP rule everywhere. |
| Due words turning pink or plain | Pink draws in when the job starts to need you; it erases (base, move) before the new words fade in | The highlighter is the one loud thing; its arrival and its leaving both mean something. |
| Keys on Job | Escape closes Brief, People and Record payment and returns focus; Escape clears the link box; Ctrl/⌘+Enter saves the brief | Every in-place form can be left without the mouse. |
| Parking and unparking | Focus follows to the opposite button ("Take it off hold" / "Park this job") | The pressed button goes away with its form. |
| Money with no agreed amount | The received figure alone, no bar and no repeated "₹0 received" | A bar of nothing is noise. |
| Press states | File names, crumbs and fold links darken while pressed | Everything pressable shows hover and press. |
| Empty Job panels | No files, no brief, no helpers, no payments each say so in a sentence | Designed empty states. |
| Home going stale while left open in a tab | It refreshes when the tab comes back into view, at most every 30 seconds; chips slide to their new places | People leave Home open all day; a refresh that slides shows what changed instead of hiding it. |
| A job with a new lead on Home | The lead's chip is keyed by the job alone, so it slides from one row to the other; a helper's chip is keyed by job and person | "Chip moves" on the Motion board. |
| Chip press | Settles to 1px with a darker step at once; Reduce Motion keeps the shadow, peek and press colour, not the lift | Press must show, even with motion off. |
| Parked drawer | Its height grows, then the chips fade in; closing folds it straight away | "Drawer opens". Closing needs no ceremony. |
| Answered on the owner strip while Home is open | The pink erases right to left, then the words fade to the new ones | The same rule as Mark in. |
| Form problems (New job, Ask for leave) | Plain words, the field focused and marked invalid, cleared as you type | The browser's own bubbles speak another voice and vanish. |
| Home's loading state | In its own route group, `(app)/(home)`, so it wraps Home alone | At the top of `(app)` it showed "Today." while any page loaded. |
| New job from a client's page | Sends the client's id, not its name, and asks nothing about a new client | A rename a moment earlier could otherwise create a second client under the old name. |
| FLIP while rows are still rising | `useFlip` measures an item, or a row it sits in, where it will land | Otherwise the first change after arriving slides everything by the 10px rise. |

## The laws audit (18 December 2026)

An independent read-only pass over every screen, as owner and staff, at laptop and phone widths. Laws 1–7 passed. What it found, and what changed:

| Finding | Decision | Why |
| --- | --- | --- |
| A rename, deadline, amount or brief saved over someone else's change made while the form was open | Every edit form sends the value it opened with (`was`); the server refuses if the field has changed since, and the page shows theirs. Saving again starts from theirs | §6: never write over someone else's change without them seeing it. |
| "Confirm December pay" was offered and accepted mid-December | No button while the month runs, only "December can be confirmed from 1 Jan."; the server refuses too | Confirming locks the month; locking days still to come would freeze them unmarked. |
| With Reduce Motion, a changing figure left the old value drawn over the new one | The reduced-motion rule now beats the figure's own rule | Law 8: every state still changes, cleanly. |
| Stickers other than the star landed on every page load | Kept: the Motion board's "Sticker lands" is on page open, once. CLAUDE.md §3 now says so | The board is the motion source; the rules line was wrong, not the code. |
| Home's strip linked to `/office#money` and `#leave`, which didn't exist | The two Office sections carry those ids | Links land where they say. |

## Structure and numbers (18 December 2026, your feedback)

| Question | Decision | Why |
| --- | --- | --- |
| The grid paper was distracting | Dimmed: `--grid-line` `#EEEFF2` → `#F6F7F9` | Still paper, but it no longer competes with the work. |
| Everything felt like it was floating | The header is a full-width white bar with a line under it, and a `Divider` separates each page's parts: under the title block and between sections | A fixed frame lowers the reading load: the eye knows where each part starts and ends. |
| Space around a Divider | 40px above and below, the same on every page | Enough that stickers overhanging the next panel stay clear of the line. |
| Numbers in the big serif text looked small, light and tilted | Digits and ₹ in the display face come from Public Sans, regular, via `unicode-range`; letters stay Bacasime | Bacasime has only old-style figures (no lining option). The UI face is the safest match: upright and full height, one rule for every number on every page. |

## Page and panels (18 December 2026, your feedback)

| Question | Decision | Why |
| --- | --- | --- |
| The page, panels and header merged into one white | The page is a step darker (`--page` `#F0EFEB`, warm like the stone lines); panels, cards, the header bar, bubbles and buttons stay white; the grid moves to `#E9E8E3` | Tone separates layers with less ink than heavier lines. Thicker borders on every panel and row would add weight everywhere and make the plain areas louder, against "calm where people work". |
| Add shadows to panels now that the page is tinted? | No: panels stay flat with their 1px line | A shadow means "lifted" (a hovered chip, the peek card, the day menu). Put on every panel, it would stop meaning that. |
| Lines that were tuned for a white page | The Divider and the loading placeholders go one step darker (`--control-line`, `--line`); the "Helping" legend swatch gets a white fill like the chip it explains | On the darker page they read at half their old strength, or showed the page colour instead of the chip's white. |

## Headlines, nav pills, no section lines (19 December 2026, your feedback)

| Question | Decision | Why |
| --- | --- | --- |
| The lines between sections, now that panels stand off a darker page | Removed. The header keeps its line; parts are set apart by space and their own panels | The change in tone already separates the parts; the lines had become a second, redundant frame. |
| Nav items didn't look pressable at rest | Each is an outlined pill, drawn like the sort pills and the Final-only toggle; the current page is filled ink | One look for every pill you can press, so the nav reads as buttons without being louder than the rest. |
| "Today.", "Clients.", "Files.", "Office." repeated the nav and took about 250px | On pages the nav names, the sentence becomes the headline (`PageHead`, 64px display, 40px on a phone), with the tag bubble and sticker riding on it and the button on the same row; the page name stays as a screen-reader-only `h1` | The nav's filled pill already says where you are. The sentence is the part that says what needs you, so it gets the loud type. The top of the page drops to about 110px. |
| Job and client pages | Keep their big names (`PageTitle`, 104px) | The nav can't say which job or client you're on, so there the name isn't redundant. |
| Wording that leaned on the old titles | Clients for staff: "You have work on with 3 clients." / "No client has work on with you right now."; Files: "Every file on every job, in one search." | "of them" needed "Clients." above it; the Files sentence was a description, and as a headline it should fit one line on a laptop. |

## Identity, Wave 0 (19 December 2026)

The brief is `docs/MASTER-PROMPT-identity.md`; these are the calls made while laying the ground for it.

| Question | Decision | Why |
| --- | --- | --- |
| Who is the owner | One real owner, Haneesh, added by `npm run setup:owners` from `OWNER_EMAILS` in the server's settings. His address is never in the repo; the seed's people use `@example.com` | A real address in a commit lives forever in its history. |
| Auth.js's own user and account tables | Not used: a small adapter makes Person the user and `Person.googleSub` the linked Google account; only Session is a table | One person, one row. Auth.js can never create someone the owner didn't add (`createUser` refuses). |
| Linking Google on first sign-in | The sign-in check sets `googleSub` itself, after the address matched the list | Auth.js's own linking would ask for an Account table and could link a second account to a closed person. |
| Signing in while signed in as someone else | "Continue with Google" ends this browser's session first | Auth.js would otherwise refuse to link a new account to the session it found. |
| Short name and full name | `name` stays the short name every row and chip already uses; `fullName` is new | Nothing on Home or Job changes; the full name shows where a person is the subject. |
| Who counts as "on the team" (Home, pickers) | Not closed, and joined on or before today | Someone invited to start next month isn't on today's rows yet; a closed login never is. |
| Who counts toward "never zero owners" | Active owners only | An invited owner may never sign in; counting them could leave nobody able to get in. |
| Racing owners | Role changes and closing a login take one Postgres advisory lock, then count | Two owners demoting each other at the same moment would otherwise both pass the count. A test runs exactly that. |
| A closed login with an open browser | Its sessions are expired at once, not deleted; the next click lands on `/signin/end`, which removes it and says "This login is closed." | Deleting them would only say "Sign in"; the person deserves to know why. |
| The address on "Not on the list yet." | Sealed (AES-GCM, keyed from `AUTH_SECRET`) in `?note=`, ten minutes | The page must show the address it tried, and an address shouldn't sit in plain text in logs and history. |
| Where salaries live | Only in SalaryChange, from a month; the Person column was moved there by the migration with the note "When the app started" | Pay must be read as it stood that month, and every change must say when and who. |
| Where pay and leave rules live | AgencySettings holds today's values; SettingChange is the dated log any month reads; Holiday is its own table. The migration wrote a starting entry per rule | Confirmed months never change, and a rule change applies from a month. |
| The month a change applies from, by default | The first month that isn't confirmed (never later than this month) | Earlier months are frozen; this is the earliest a change can still touch. |
| A confirmed pay run | Keeps a snapshot of the month's rules (`PayRun.rules`) | It must read the same forever, whatever changes later. |
| The development picker | Moved to `/signin/dev`, "Lost." unless `AUTH_DEV_LOGIN=1` outside production; the app refuses to start in production with it set (checked in `next.config.ts` and `instrumentation.ts`) | `/signin` becomes the real door. Two checks, because a picker in production would let anyone in as anyone. |
| A local production build | `AUTH_DEV_LOGIN= npm run build` | The guard reads `.env`, which has the picker on for development. |
| The seed on a live database | Refused if anyone has signed in with Google, or in production, unless `SEED_FORCE=1` | The seed empties every table first. |
| Tests that need a database | One file, `src/lib/identity.db.test.ts`, on a throwaway `agency_test` database migrated with the real migrations; tests run with `--conditions=react-server` | Access rules are only worth testing against Postgres itself: constraints, locks, the real migrations. |
| Errors in settings forms | Ink and bold; "Stuck." in the UI face, not the display face | Never red. Bacasime stays at the edges of a page; a form's line isn't one. |
| A tick on the chosen choice card | A 1.5px ink edge, with the padding giving the half pixel back | An inset shadow would be a shadow on something that isn't lifted. |
| A sheet's backdrop | New token `--backdrop` (`rgba(20,20,20,.18)`) | The one colour the boards add; the sheet is the one modal. |

## Identity, the screens (19 December 2026)

Six screens were built in parallel against their boards; these are the calls made along the way. Every difference from a board follows a rule already in CLAUDE.md (PageHead's headline, the shared Field and Button, tokens only, no pronouns, names in sentence case) unless it is listed here.

| Question | Decision | Why |
| --- | --- | --- |
| The door's top bar | The app's white bar with its line, not the board's bare page | The page hangs from the header's line, on every page. |
| The door's titles | 104px ("Come on in.", "This login is closed."), 150px for "Stuck."; the sentence is the 32px display sentence | The board's 120px isn't a token; the sentence under a title is display. |
| The giant wordmark | A token, `--display-door` (420px, 268px on a phone) | It was a size derived from another; law 1 wants a token. |
| The welcome moment, when | Only for a session less than 2 minutes old | A bookmark to `/signin/welcome` shouldn't replay the door. |
| The studio's name | The header, the door and every tab carry the name set on Agency | The wordmark was a stand-in; now it is the studio's. |
| Paid leave on Me | Only for someone on the pay run; "Ask for leave" only for staff | Owners have no one to ask and usually no salary. |
| The phone hint on Me | "The owners see it, to reach you on WhatsApp." | Nothing shows phones to staff, so the board's "the team sees it" wasn't true. |
| People's order | You, the other owners, then staff, each in joining order | The page is about who's on the list and who isn't in yet; a new invite lands last, where the owner looks for it. |
| Salary for someone not started yet | The one they start on (Neha ₹30,000) | "Not on pay run" would read as a mistake in the invite. |
| A closed line with no jobs | Drops "· led N jobs" | "led 0 jobs" is noise. |
| People's loading state and a missing person | The list sits in its own route group, `(list)`, and a person's layout checks the id | A missing person answered 200 behind the list's loading state; now it is a real 404. |
| Where the person writes live | `src/lib/person.ts` takes the database as a parameter | The page's actions and the database tests share the same rules. |
| A salary into a confirmed month | Refused in the write itself, not only by the form | Confirmed months never change, whoever calls it. |
| `was` for salary and leave | The newest entry's time | They are logs, not rows with an `updatedAt`. |
| Closing an invited person | The last working day defaults to today, or their first day if that is still to come | Otherwise their last day fell before they joined and closing was refused. |
| AgencySettings | Holds the rules after every change, rewritten from the log in the same transaction | One place says what the settings are now; the log says what any month used. |
| A change from December when January had its own | January gets a line too; the log shows one save | "From December" means from then on. |
| A setting that starts later | "From January 2027. Until then, …", with "Apply it from December 2026 instead" | Otherwise a later change could never be brought forward. |
| Conflicts on Agency | Per rule: a save is refused only if one of its own rules changed since | Renaming the studio mustn't make the pay form stale. |
| The starting rules in the log | One line, "When the app started: …" | Seven lines of defaults would bury the real changes. |
| Holidays | This year and next only; the page opens on next year in December; a holiday in a confirmed month shows "Pay settled" | Festival dates move each year; settled pay never changes. |
| Days before joining and after a last day | Unpaid, counted the way the month's pay is divided, so the pay is the share of the month they were with the agency; the table says "Joined 14 Dec" | A joiner was otherwise paid the whole month. |
| A mark on a day off or a holiday | Drawn as the day off and never counted | The working week and holidays decide, not a stray mark. |
| A confirmed month's grid | Drawn from its stored rules | It must look the way it was paid. |
| The seed's November pay run | Worked out by the same code Office uses | Stored lines and Office's own sums must agree. |
| Proving money stays on the server | `src/app/staffMoney.e2e.test.ts` reads every page staff can reach and looks for every amount in the database, written any way the app writes money; a control first finds them on an owner's pages | A test that can't see money would pass for the wrong reason. |

## Polish, consistency (19 December 2026)

One pass over every screen for the same thing drawn or said the same way. Each copy of a §4 component was replaced by the component, keeping its look; the calls that changed something a person sees:

| Question | Decision | Why |
| --- | --- | --- |
| Half days | Written with ½ everywhere a person reads: "6½ of 12", "Add 1½ days", "half a day" (one helper, `src/lib/numbers.ts`) | People and a person's page wrote "6.5" while Office and the grid wrote "6½". |
| A button that can't be pressed yet | Fades to 0.4 and answers neither hover nor press, "Saving…" included; a link button goes soft. New token `--fade-disabled` (the identity boards' value) | There were three looks: soft text, a progress cursor, and a job-only class. |
| Save buttons on Agency | Name and Working week at the full size, like Pay | The board draws every settings save at one size. |
| A person's profile button | "Save changes", as on Me | Same action, same words. |
| Invite's way back | "← People", as on a person's page, at the same distance | The board draws it so; two pages under People went back two ways. |
| Owner pill on Me | Ink, as on People (RolePill) | Owner is ink and Staff outlined, wherever a role shows. |
| A client card's lead avatars | The small Avatar (32px) | The card overrode it to 35px; the board's are 32px. |
| Dates in histories | "28 Mar" this year, "4 Mar 2024" otherwise, on Agency, a person and Office (`formatDayMonthYear`) | Three copies wrote it three ways. |
| Empty lines inside a panel | `EmptyState inline`: one quiet sentence | Five panels had their own `.quiet` paragraph. |
| Hint, note, refusal and the field grid on forms | One set in `Field.module.css`; a refused field gets the ink edge from there | The settings modules and Home's two forms each kept a copy; New client's name clash had no edge at all. |
| The head row on nav and settings pages | One row (`pageHeadStyles`), with the side note under the headline on a phone | Seven pages each had a copy with gaps of 16 to 24px and three bottom paddings. |
| The Office month links, a client's "See all files", the door's development link | TextLink: ink, underlined, small and semibold | Each was hand-drawn; the door's was soft, the rest ink. |
| Closed logins and Parked | One Drawer | The same dashed drawer was written twice. |

## Polish, layout and type (19 December 2026)

One pass over every screen for hierarchy, rhythm, type, measure and alignment, at laptop and phone widths. Nothing new is shown; the calls that change how something sits or reads:

| Question | Decision | Why |
| --- | --- | --- |
| The space between the parts of a page | One token, `--space-part`: 48px (40px on a phone), from the head to the first part and between parts, on every screen | It was 32 to 56px, page by page. One value used everywhere, with its own phone step, is what a token is for. It isn't a scale: every other space is a plain step of 4. |
| Controls that belong to a list: Clients' sort pills, Files' search, the settings tabs | They start their part, a part's space under the headline, and sit 24px over what they control | The tabs were 28px under the headline and 24px or 36px over the panels; now tabs, sort and search work one way. |
| The 4px rhythm | Every margin, padding, gap, inset and fixed height steps by 4, snapped to the nearest step that kept the look. Left as they are: 1px and 1.5px edges and the half pixels that make up for them, radii, bubble tails, the tilted tags' and stickers' offsets, the rail through the stage tags, widths | An even rhythm reads as calm; 6, 10, 14, 18 and 22px had crept in everywhere. |
| Pills (stage, role, Final, Today) | 2px above and below their words, 8px at the sides; speech bubbles 4px by 12px | Pills are drawn to their type: a 4px step would make every pill a size heavier. The one half step kept. |
| The header and the door's bar | Both 88px: 20px above and below the 48px avatar | They were 91px and 88px; the door wears the same frame. |
| Avatars | Measured across with their edge: 32, 44, 48 and 96px (were 32, 43, 47, 96) | Fixed heights on the rhythm; a row's avatar grows by a pixel. |
| Panel padding | 24px all round (20px on a phone). A table's words, a file list, Home's rows and the Parked and Closed logins drawers start 24px in too | Words in neighbouring panels started at 20, 22, 24 or 36px from the edge. |
| A table inside a padded panel (Office's money and pay, a client's payments, holidays) | Reaches 12px into the panel's padding, so its words line up with the panel's label; the pay run sits in an ordinary 24px panel | The words sat 12px further in than the label above them. |
| "Only you see this" on a job's Money and a client's Payments | Straddles the panel's top edge, as the board draws it; the panel's top and label are level with the panel beside it | A rule-order slip had the bubble sitting inside the panel, pushing its label down, and the panel was set 12px lower than Files beside it. |
| The same gaps for the same jobs inside a panel | Label to content 16px (a file list 8px, its rows bring 12); fields 16px apart, across and down; a label, its field and its hint 8px; buttons side by side 12px; a faint rule 20px from what's above and below; a section title to its panel 20px | They ran from 10 to 22px for the same job. |
| Type sizes | The Parked and Closed logins drawers read at 14px (were 15, a person's name); the dates under the stage track at 13px (were 12, bubbles and a chip's second line); a client card's stage pills are the 11.5px pills of a chip and a table (were 12) | One size per job, from §3. |
| Tabular figures | Every number in a table, and the dates down How it moved | Amounts, counts and dates line up in their columns. |
| Measure and wrapping | Titles and headlines balance their lines; every paragraph wraps `pretty`, so it never ends on one word; a sentence in a panel stops at 60ch, about 70 characters (the pay run's explanation, a leave request, closing a login, the sheet) | The pay run's explanation ran to 100 characters a line. One-line notes under a panel keep their line. |
| The squint test on Job | Record payment is outlined, not black | The black button is the one next action (Start making, Send to client, Client approved). A full-width black button in the side column read before it. |
| Job chips | 220px wide (were 214) | On the rhythm, and wide enough that the stage pill's 8px sides don't push "January Instagram grid" onto two lines. |
| The attendance grid | 24px days, 4px apart: a day every 28px, the page's own grid; a person every 32px as before | 26px days 2px apart, with 6px between rows, sat off the rhythm. |
| The sheet's title and Invite's "Neha is on the list." | One style, `sheetStyles` from the form pieces | They were copies of each other. |
| The space around "← People" and the crumbs | The line keeps it: 24px above and below (20px on a phone), on Job, a client, a person and Invite | Invite and a person each set their own, and the crumbs sat 4px nearer the header than "← People". |
| Notes under a panel (Office's grid note, People's footnote) | Start at the panel's edge, 12px under it | People's was inset by 4px. |

## Polish, depth and motion (19 December 2026)

One pass over what lifts, what presses and what moves, on every screen, with motion on and with Reduce Motion. Nothing new is shown; the calls:

| Question | Decision | Why |
| --- | --- | --- |
| Where keyframes live | Once, in `src/styles/motion.css`, named through `--anim-*` (`animation: var(--anim-rise) …`) | Twenty-two modules each kept their own copy of rise, fade and drop (31 keyframes). A keyframe name written in a CSS module is renamed per file, so the shared ones are reached through a variable. |
| How a press looks | One rule, `press.module.css`: anything pressable sinks 1px while pressed (`translate`, so it never fights a tilt or a slide), and a disabled one doesn't. Chips, client cards and the development picker's people `lift` instead: 2px with the shadow on hover, 1px on press | Buttons, nav pills, tabs, sort pills, Segmented, ChoiceCards, the avatar, Files' clear and the grid's days each wrote their own press, and some forgot it. |
| Press with Reduce Motion | The 1px sink stays; a chip's lift goes, its shadow stays | A press is a state the hand feels, not a journey; a lift is a movement. |
| Text links (TextLink, LinkButton, a file's name, crumbs, People's names) | Soften to text-soft while pointed at, back to ink while pressed | §3's "links darken while pressed" needs somewhere lighter to start from. |
| A client card and the development picker, pressed | A faint fill, as a chip's darker step | They lift like chips, so they press like them. |
| The Parked and Closed logins drawers, pressed | The whole drawer sinks 1px, not only its summary line | The summary is the drawer's top edge; sinking it alone split the dashed box. |
| The avatar | Points at softly (text-soft fill), presses to ink; menu items keep ink words | It had no hover at all, and link items in the menu went soft with every other link. |
| The money bar catching up | Slides with `translateX` (base, settle), its rounded end kept | It eased its width. |
| The welcome moment's name writing in | A strip of the tag's own paper slides away off the name (scaleX), after the tag lands | It was a clip-path. Same look, transform only. |
| The highlighter | Stays a background swipe | On a phone "₹95,000 of it overdue" and "waiting for your answer" break over two lines; only a background follows words onto the next line. |
| Titles and the sheet | Rise 10px, as rows do | The title rose 12px, the sheet 8px, rows 10px: one distance reads as one family. |
| "In at 9:42" on Home | Drops in only when you mark in while looking; already in, it is simply there | It dropped in on every visit, so page load moved more than the opening. |
| People's rows | Rise once per tab visit, like every other list | They rose on every return. |
| Files' rows | Use RiseOnce, like every other list | Files kept its own copy of the rise. |
| What eases its height | Also the in-place forms on Home (New job, Ask for leave), Clients (New client) and a client (Record payment, Edit details, New job), Office's leave panel and Agency's holidays, the Home and Office headlines when their sentence changes, a client's balance note when the overdue clears | Each made the page under it jump: Office's headline went from two lines to one and everything below leapt 74px. |
| HeightTween's clipping | Clips only top and bottom while it eases, and measures the laid-out height | A table reaching into the panel's padding lost its sides for a moment; inside a tilted card the drawn box is taller than the laid-out one. |
| Reduce Motion | Also stills the sheet's backdrop and the drawers' opening part | Both sat outside `*`, so the drawers still eased open. |
| Closing the sheet and the avatar menu | Instant | Closing needs no ceremony; what's under it is already there. |
| A sticker when a job is Done | None | The Done pill's pop is the reward; a sixth kind of sticker would wear out the five. |

## Polish, states (19 December 2026)

One pass over what every screen says when it is empty, loading, lost, stuck or saving, as owner and as staff, at laptop and phone widths, with the seed and with an agency of one owner. Nothing new is shown; the calls:

| Question | Decision | Why |
| --- | --- | --- |
| How a loading state waits | In CSS: a `hold` keyframe (`--anim-hold`) keeps it out of sight for `--dur-slow`, then it fades in like a page. PageLoading is a server component | It waited with a script timer, and React doesn't run a fallback's script while the page is still streaming in, so a page opened from a WhatsApp link showed nothing under the header for the whole wait. |
| Loading with Reduce Motion | The wait stays, the fade goes | Showing it at once would flash it on every quick page; a pause isn't a movement. |
| What a loading state draws | The page's own parts, laid out with the page's own classes: the head with its lines and its side (button, note), crumbs, settings tabs, section titles, panels, still rows on People and Home; the owner's money parts for owners only (Home, a client) | It drew a bar and a few blocks, and pages jumped as they arrived (Clients' sort pills by 73px). Every part now lands within a pixel at laptop and phone width, except where content decides: how many lines a job's name takes on a phone. |
| A name that isn't known yet | A still bar where it will be | A client's page drew "Client.": a made-up title reads as the real one. |
| Me and People loading | PageLoading, with the identity board's still rows on People | They kept hand-built copies. |
| A job, client or person that doesn't exist | "Lost." with a real 404, checked in a layout above the loading state | Once a loading state has streamed, the answer is already 200. |
| Clients' loading state | Moved with its page into a `(list)` group | At the top of /clients it also stood in for a client's page, and decided its status. |
| An Office month with no page (`?month=2020-01`) | 404. Office's loading state is the page's own Suspense, after the month is checked | A layout can't read the address's query. |
| An unknown `?client=` on Files | Stays 200, the filter dropped | The page works, and the address may be an old paste. |
| A failure above the pages (reading who is signed in) | A root "Stuck." with Try again and Back to Today, without the header; the tab still reads "agency." | It fell through to Next's bare error page. |
| A save that fails in an in-place form (a job's edits, New job, New client, Edit details, Record payment, Ask for leave, the agreed amount, holidays) | "Stuck. That didn't save. Your change is still here." beside the button, which reads Try again; what was typed stays | A thrown error took the whole page to "Stuck." and lost the typing. |
| A one-press action that fails (stage moves, Make Final, Park, leave answers, the grid's corrections, the pay run, Mark in, Reopen login, removing a holiday) | "Stuck. That didn't save. Try again." | There were four wordings for one thing. |
| While saving | "Saving…" on the button that was pressed; the others stay as they are. Mark in keeps its words: its erasing pink is its saving | "Adding…", "Removing…" and "Reopening…" said it three more ways, and with two answers (Approve, Decline) both went quiet. |
| "Saved" in in-place forms | None | The form closes and the change shows where it belongs; a bubble would say it twice. |
| A refusal beside a job's buttons | Wraps to the buttons' width | A long one pushed the hero's side under the title and moved the stage buttons. |
| A job with no payments or no helpers | EmptyState lines at the 13px of the rows they stand for; payments says the next step ("Record one below when it comes in.") | They were plain paragraphs; a client's Payments already says it this way. |
| Office's grid with nobody on it | An EmptyState with "Add someone"; the legend waits for rows | It was an empty table under a legend. Home's legend waits for rows too. |
| Office's "Coming up" with no leave ahead | "No approved leave coming up." | The heading vanished, and who else is off is what an owner checks before answering. |
| Empty drawers (Parked, Closed logins), an empty salary or leave history | Stay away | A drawer that opens onto nothing is something to press that holds nothing; the figure above a history already says the state. |
| A save button with nothing to save in an in-place form | Stays on | Saving it unchanged closes the form and writes nothing. Settings forms, which stay open, already go off. |
| The door | Unchanged: every state, a damaged or old note, an unknown state and any Auth.js error read as §5 says, with no sideways scroll on a phone | — |

## Polish, performance (19 December 2026)

One pass over what every screen costs to load and to keep open, measured on the production build (Lighthouse, phone and laptop, as owner and as staff) and by counting the database queries behind each page. Nothing new is shown; the calls:

| Question | Decision | Why |
| --- | --- | --- |
| What held the phone's Largest Contentful Paint at 2.8 to 3.5 s | The headline or title, which started invisible: the page faded in from nothing and the title rose from nothing, so Chrome counted it only once it showed, after the page's scripts had run, and Lighthouse's slow phone charged every script to it | Measured: with the title drawn from the first paint, it is painted with everything else, 0.6 to 0.8 s on every page, performance 100. |
| A page's title on load | Rises 10px by its place only (`--anim-title-rise`), readable from the first paint. Rows, tags, stickers and the highlighter keep their entrances | The first thing read shouldn't wait for an animation to show it. It is the same rise, without the fade. |
| The page fade | Only when moving from one page to another (a page the browser draws itself). The first page of a visit, a WhatsApp link or a reload, arrives as the server drew it, and only its opening moves | §3's opening for a page load doesn't include it, and §5 gives the fade to moving page to page: a first load has nothing to move from. |
| The ₹ in the display face | Preloaded, like the digits | With titles visible from the first paint, Clients' "₹3,10,000 due" reflowed when the late ₹ arrived (CLS 0.11); the fade had hidden it. |
| Queries per page | Nothing is read per row anywhere: each loader reads each kind once, and relations come in one batch per relation. Read twice in one request before, now cached for it (React `cache`): the rules log, the first rule's month, the first month with data, the confirmed months and a person's name (layout and tab title). A person's page reads only January's rules for the year's leave, not January's holidays | Office read the log and the first rule twice (29 queries → 27), a person's page its name, the log, the first rule and a month of holidays (33 → 29), Agency the confirmed months (12 → 11). Every other page was already one query per kind. |
| Client components | Office's money table and the pay run table are server components | They hold no state; only RiseOnce, inside them, needs the browser. Every other client component holds state, an effect or a handler, or is a leaf of one. |
| HeightTween | One ResizeObserver for every block on the page, reading the size it reports | A dozen observers each read computed style on every resize. |
| A tab icon | `src/app/icon.svg`: an ink rounded square with the wordmark's full stop as a paper dot, let past the door's redirect. Not a feature; CLAUDE.md doesn't list one | /favicon.ico was a 404 on every page (best practices 96) and tabs showed a blank. The two token values are written into the file, as the stickers carry their own colours: an icon can't read tokens.css. |
| The Google photo | Carries its width and height | Its circle was already a fixed size; now the image says so too. |
| Render-blocking CSS (three small files) | Left as files, not inlined (`experimental.inlineCss`) | The team comes back many times a day: cached stylesheets serve them better than CSS repeated in every page, and performance is already 100. |
| Legacy and unused JavaScript | Left | Both are Next's own: a 1.4 KB polyfill module it includes whatever the browser targets (its defaults already match phones and laptops of the last few years), and its router. Nothing server-only is in the browser's bundle. |
| Two copies of Public Sans | Left: the digits and ₹ load the same bytes as the UI face from their own address, 46 KB once per device | Sharing one address means loading the UI face from local files too and dropping Google's Vietnamese subset, for a saving made once. |
| Back/forward cache | Left off | Signed-in pages send no-store on purpose: a private page isn't kept for the back button. |
| Home's refresh | Unchanged | Checked: only when its tab comes back into view, at most every 30 seconds; a hidden tab never fetches. |

## Polish, accessibility (19 December 2026)

One pass with the keyboard, a screen reader's eye and axe-core (WCAG 2.2 A and AA plus best practice) over every screen as owner and as staff, at laptop and phone widths, with every form, menu, sheet, peek and drawer open: 556 problems before, none after; Lighthouse accessibility 100 on every page. Nothing new is shown; the calls:

| Question | Decision | Why |
| --- | --- | --- |
| How focus shows | One ring, `--focus-ring` (2px ink) `--focus-offset` (2px) off the edge, from one `:focus-visible` rule in globals.css. Rows in the avatar menu and the day box draw it inset; Files' big search draws it on its own edge; a date field shows it whenever it has focus (its focus is on the day inside it); fields also take an ink edge | Each part had its own ring or none (rename, add a file link and the date fields had none). An inset ring keeps a menu row's ring inside the menu. |
| Today's cell on the grid, which already wears a ring | Keeps it; focused, it gets a second ring further out | Its ring says "today"; focus has to read as something else. |
| Skipping the header | "Skip to the page", an ink pill over the wordmark, shown only when focused, to `<main id="main">` | Five nav stops, the search and the avatar before every page. |
| The avatar's name | "RV, your profile and settings" (just "Your profile and settings" with a photo) | It must start with what is drawn, so a voice command matches it (WCAG 2.5.3). |
| A job chip's name | Its own words, in the order drawn, with unseen commas between the parts; the aria-label is gone. The peek stays out of the reading until it shows | The label said things in another order than the chip shows them. |
| The second line of a chip in someone's on-leave row | Ink instead of text-soft | At 0.7 opacity text-soft fell to 3.6:1, under AA. The row still fades; only that line steps darker. |
| A button while it saves, or before it can save | `pending` / `inactive`: aria-disabled and a press that does nothing, never `disabled` | `disabled` drops the keyboard to the top of the page mid-save. |
| SaveButton's states | One button throughout ("Save changes" → "Saving…" → the Saved bubble → back), with "Saved" also said politely; Stuck and a refusal stay alerts | Swapping the button for a bubble lost focus; errors are worth interrupting for, a success isn't. |
| After Mark in | Focus goes to the "In at 9:42" bubble that replaces the button | The button it was on is gone. |
| After closing or reopening a login, after reopening from People's drawer, after removing a holiday, after an in-place form closes | Focus goes to what now stands there: the panel's heading, the person's row, the next Remove (or the date field), the link that opened the form | Otherwise it falls to the page and a screen reader starts again from the top. |
| Empty states | Not live regions | They are there when the page opens; Files says its count politely as it filters. |
| Files' file names on a phone | 24px tall to press, by padding that doesn't move the row | Under WCAG 2.2's 24px. |
| Tables that scroll sideways on a phone | The panel is a named, focusable region (the pay run's is "The pay run, by person"; a confirmed month's grid too) | A keyboard can't scroll what it can't reach; two regions with one name were ambiguous. |
| Agency's holidays | The date is the row's header | Each Remove and each name reads with its day. |
| Office's day box | A small dialog: a "Mark it" group of buttons, the current one pressed; Escape returns to the day | It was a menu holding a form, which isn't a menu. |
| The attendance grid | One stop for the keyboard (today, or the first day that can be corrected); arrow keys, Home and End move day to day; the caption says so | About 300 stops before the pay run. |
| A staff member's tab on an owner page | "Not here", like Lost | The tab said "Office" while the page said Lost. |
| A job's title while it is renamed | The `h1` stays, unseen | The page lost its only heading while the field was open. |
| The Close login sheet | Named by its own title | — |
| Two searches on Files and a client's page | Named apart ("All files", "Files for Sri Lakshmi Jewellers"); the header's field is "Find a file, job or client" | Two search landmarks with one name. |
| Choice cards | The ring goes round the card, not also round its radio | Two rings on one choice. |
| Contrast | No token changes: every text pair passes AA (text-soft is 6.5:1 on line-faint, the lowest) | Checked by computing each pair; only the faded leave row failed. |
| Reduce Motion | Unchanged | Every wait on an animation (Mark in, Office's headline, the highlighter's erase, a moved figure) already skips it. |
| Errors | Stay assertive alerts, ink and bold | Unchanged; they are what a person must hear. |
