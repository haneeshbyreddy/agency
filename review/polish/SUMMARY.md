# The polish pass (19 December 2026)

Six areas, one after another, each its own commit:

| Area | Commit |
| --- | --- |
| Groundwork: Lighthouse, before shots, baseline | `a519428` |
| Consistency | `dce3bf3` |
| Layout and type | `c6a8ad2` |
| Depth and motion | `f9f3911` |
| States | `262e889` |
| Performance | `116c3f9` |
| Accessibility | `a2f9550` |

No new features and no screen changed what it shows. Every decision is in `docs/decisions.md` under "Polish, …", and the rules that changed are folded into CLAUDE.md §3 to §5.

- **Before and after shots:** `before/`, `after/`. `pairs/` puts them side by side, 54 shots: every screen as the owner and staff, at laptop and phone widths, with open forms and edge states.
- **Rebuilding them:**
  - `node scripts/final-shots.mjs --out=…`
  - `node scripts/polish-pairs.mjs`
  - `node scripts/lighthouse.mjs --out=…`, run on the production build.

## Scores, before → after

Lighthouse on the production build, run on this Mac. "Phone" is Lighthouse's throttled mid-range phone; "laptop" is its desktop preset. LCP is how long until the biggest thing on screen is drawn. CLS is layout shift.

| Screen | Form | Performance | Accessibility | Best practices | LCP | CLS |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| home-owner | phone | 92 → 100 | 96 → 100 | 96 → 100 | 3.4 → 0.6 s | 0 → 0 |
| home-owner | laptop | 100 → 100 | 96 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| home-staff | phone | 94 → 100 | 96 → 100 | 96 → 100 | 3.1 → 0.6 s | 0 → 0 |
| home-staff | laptop | 100 → 100 | 96 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| job-owner | phone | 93 → 100 | 100 → 100 | 96 → 100 | 3.2 → 0.6 s | 0 → 0 |
| job-owner | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.6 → 0.2 s | 0 → 0 |
| job-staff | phone | 93 → 100 | 100 → 100 | 96 → 100 | 3.2 → 0.6 s | 0 → 0 |
| job-staff | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| clients-owner | phone | 91 → 100 | 100 → 100 | 96 → 100 | 3.5 → 0.6 s | 0 → 0 |
| clients-owner | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| clients-staff | phone | 93 → 100 | 100 → 100 | 96 → 100 | 3.2 → 0.6 s | 0 → 0 |
| clients-staff | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| client-owner | phone | 94 → 100 | 96 → 100 | 96 → 100 | 3.1 → 0.8 s | 0 → 0 |
| client-owner | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| files | phone | 92 → 100 | 96 → 100 | 96 → 100 | 3.4 → 0.6 s | 0 → 0 |
| files | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| office | phone | 92 → 100 | 100 → 100 | 96 → 100 | 3.4 → 0.8 s | 0 → 0 |
| office | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| signin | phone | 100 → 100 | 100 → 100 | 96 → 100 | 0.6 → 0.6 s | 0 → 0 |
| signin | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.2 → 0.2 s | 0 → 0 |
| me-staff | phone | 93 → 100 | 100 → 100 | 96 → 100 | 3.2 → 0.6 s | 0 → 0 |
| me-staff | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| people | phone | 94 → 94* | 100 → 100 | 96 → 100 | 3.1 → 3.1 s* | 0 → 0 |
| people | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.8 → 0.2 s | 0 → 0 |
| person | phone | 91 → 100 | 100 → 100 | 96 → 100 | 3.5 → 0.6 s | 0 → 0 |
| person | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| invite | phone | 93 → 100 | 100 → 100 | 96 → 100 | 3.2 → 0.6 s | 0 → 0 |
| invite | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |
| agency | phone | 96 → 100 | 100 → 100 | 96 → 100 | 2.8 → 0.6 s | 0 → 0 |
| agency | laptop | 100 → 100 | 100 → 100 | 96 → 100 | 0.7 → 0.2 s | 0 → 0 |

\* People on a phone scored 94 (3.1 s) in the full after run. Two reruns straight after gave 100 (0.64 s and 0.60 s). The performance pass saw the same one-off once on Home. The table keeps the full run as it came out.

**Other measures:**
- **axe-core** (WCAG 2.2 AA, every screen and open state, as the owner and staff, at laptop and phone widths): 556 findings → 0.
- **Database queries per page:**
  - Office 29 → 27; Office for November 30 → 28; a person 33 → 29; Agency 12 → 11.
  - Every other page already made one query per kind of data: Home 19 for the owner and 15 for staff, Job 17 / 14, Clients 11 / 8, Client 18 / 16, Files 7, Me 13, People 15, Invite 3.
  - No page runs a query per row.
- **Tests:** 442 of 442 pass, including the check that no staff page carries money.

**What made the phone 3 s faster:** the headline or title on every page started at opacity 0. The page faded in from nothing and the title rose from nothing, so a phone counted it as drawn only after the scripts ran. Now:
- titles rise by position only, so they can be read from the first paint;
- the page fade runs only when moving from one page to another.

How it looks didn't change.

## What changed, by screen

**Every screen**
- **Buttons, motion and press:**
  - A button that can't be pressed yet fades to 0.4 and ignores hover and press. This added one token, `--fade-disabled`, taken from the identity boards.
  - Everything pressable sinks 1px, from one shared rule; chips and client cards lift.
  - One set of keyframes, in `src/styles/motion.css`, replaces the 22 copies.
- **Spacing and type:**
  - The parts of every page are one space apart (`--space-part`, 48px; it had varied from 32 to 56). Every other space steps by 4px, and panels pad 24px.
  - Tables use tabular figures, titles balance their lines, and sentences never end on one word.
- **Focus and keyboard:**
  - One ink focus ring (`--focus-ring`), plus a "Skip to the page" link.
  - Buttons keep keyboard focus while saving.
  - Names for screen readers match what is drawn.
- **Loading:**
  - Loading states now show on a direct load. Before, their timer never ran while the page streamed.
  - They draw the page's own parts and land within a pixel of the loaded page.
- **Not found and failure:**
  - A missing job, client, person or Office month answers a real 404.
  - A failed save keeps what was typed and says "Stuck. That didn't save. Your change is still here."
- **Elsewhere:**
  - A tab icon.
  - About 550 lines of duplicated CSS are gone.
  - Dates carry a year only when it isn't this one.

**Home**
- Job chips are one width, so "January Instagram grid" and "Sankranti social posts" no longer wrap.
- New job and Ask for leave ease the rows down as they open.
- "In at 9:42" drops in only when you mark in, not on every visit.
- After Mark in, focus moves to the "In at" bubble.
- An on-leave row's chips keep their second line readable (it failed contrast at 0.7).

**Job**
- Record payment is outlined, so the stage's next action is the one black button.
- "Only you see this" straddles the Money panel's edge, as on the board.
- The money bar slides instead of stretching.
- Make Final names its file, and "No payments yet" and "No one is helping yet" are calm empty lines.
- An unknown job is a real 404.

**Clients**
- Cards lift like chips and press with a faint fill.
- The sort row starts the list's part.
- The New client form eases open.
- The ₹ in the headline no longer reflows when its font arrives.

**Client**
- The balance card shrinks smoothly to "All paid up". It used to jump 17px.
- Record payment, Edit details and New job ease open.
- An unknown client is a real 404.

**Files**
- The search and the list sit on the rhythm.
- File names are 24px tall, easy to press on a phone.
- The job and client links are the shared link.

**Office**
- Answering a leave request no longer makes the page jump 74px.
- The attendance grid is on the page's 28px grid. It is one keyboard stop with arrow keys, and each day's box is a labelled dialog.
- The money and pay tables are server components.
- "No approved leave coming up."
- A month with no page is a 404.

**The door**
- The bar is the same height as the app's header.
- In the welcome moment, the name writes in by a paper strip sliding off it.
- Every state checked, including damaged and expired notes.

**Me, People, Invite, a person, Agency**
- They share one way of drawing:
  - fields, histories (ChangeList), drawers, loading states;
  - "Save changes", and "Saving…" wherever something saves.
- People's leave reads "6½ of 12", and Closed logins is the same drawer as Parked.
- Agency's holidays are a proper table.
- The close-login sheet is named by its title, and focus returns where it belongs after it closes.

## Three places I held back

1. **No sticker when a job is Done.** The brief imagined a small reward there. CLAUDE.md fixes the five stickers and what each means (star = today, hourglass = waiting, envelope = a request, money = money, folder = files), at most five on a screen. A sixth meaning would make every sticker mean a little less. The Done pill already pops when a job lands there, and that is the reward.

2. **The pink highlighter still draws as a background, not a transform.** The brief says to animate only transform and opacity, and everything else now does. But on a phone two headlines ("₹95,000 of it overdue", "waiting for your answer") break over two lines. Only a background can follow words onto the next line; a transformed block would highlight the gap between them. Pink means "needs you", so it has to sit exactly on the words.

3. **No inlined CSS, and Public Sans isn't merged into one file.** Lighthouse still lists render-blocking stylesheets and a little unused and legacy JavaScript. That JavaScript is Next's own router and polyfill. Inlining CSS would lift a first-visit score that is already 100, at the cost of every later visit: the team opens this many times a day, and cached stylesheets serve them better. Merging the two copies of Public Sans would save 46 KB once per device, but it means self-hosting the face and dropping Google's Vietnamese subset.

Smaller restraints, recorded in `docs/decisions.md`:
- straight apostrophes, kept consistent with the boards;
- 2px of space above and below the words in a pill, so chips stay on one line;
- no "Saved" bubble on in-place forms, since the form closes and the change shows where it belongs;
- empty drawers stay hidden;
- errors stay assertive alerts, and only "Saved" is read out politely.
