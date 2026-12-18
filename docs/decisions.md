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
