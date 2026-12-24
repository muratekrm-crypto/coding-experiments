# M7 final independent review A: the rules, the numbers and the proof (2026-12-24)

A fresh reviewer that had not seen how the game was built checked commit 522182ff against `docs/SPEC.md`: the
rules, the economy, saves, balance, what the tests prove, and the documents. It changed nothing in the
repository. With some sixty scripts of its own (not kept) it played whole shifts, spoiled saves, threw absurd
commands at the rules, worked the bands out again from the committed CSV files, and went through the production
build with a real mouse and keys. It wrote its findings down before it opened `docs/KNOWN_ISSUES.md`, the
decisions or the earlier reviews, and then held each against them. This is its report, shortened; under each
finding stands what was done about it. The second half, what the player sees, hears and touches, is
`M7-review-B.md`.

## Findings, most serious first

1. **"Save and clock out" throws the shift away when the save fails** (serious; a fixed point, saves).
   - `leave()` in `src/app/shift.ts` waited for the save and did not look at its answer. With the disk full, one
     hint showed for ten seconds at the first failure, the break card said nothing, and one click later the
     title came up with everything since the last good save gone: two hours, if the disk filled at hour two and
     the player leaves at hour four. When the browser cleared the site's storage during a shift, every later
     save failed until the page was loaded again, and after clocking out the slot read "Empty", with no word on
     the title. "Export this shift", the button above it on the same card, still gave all of it.
   - *Done* (D534, D535): a shift that could not be saved is not left without a question (export it, leave
     without it, or stay); the break card, the hint and the title say that saves fail for as long as they do;
     the browser asks before the page is closed; a database the browser has closed is opened again.
2. **A player who loves the finds can lose an order for good, and the plaque for all 40 orders with it**
   (moderate).
   - The two late orders for a find were taken off the rail at the bell, although finds can still be picked up
     on the clean donut; and a player who had brought back all 25 before the last of them was dealt never got
     it. A plaque, a tip and a star lost, and nothing on the screen said so.
   - *Done* (D532): an order for a find goes on after the last sprinkle and stays on the rail at the bell, and
     one that prints when every find is on the shelf is filled by those brought back before.
3. **Twelve levels of the catalog bring the reference player nothing, and the payback band leaves them out**
   (moderate).
   - The tweezers' speed 3 to 6, multi-pluck 1 to 3 and the hand-picked premium 1 to 5 show no payback when the
     reference buys them, nearly always on its random fifth, for it hardly plucks any more. At their very best,
     in the hands of a player who does nothing but pluck, three of them pay back in 59 to 231 minutes, and the
     tweezers so used earn 7 to 20% of what the player earns with the tool in use: after the first half hour
     worth picking up for an order, never for the pay.
   - *Done* (D538): the premium goes up to 16 times in place of 4, and the twelve levels open one after another,
     each when there is something for it to multiply. Plucking without a pause now earns at most 86% of what the
     best tool of the time does (at 1:40), 40 to 50% of it from 2:30 to 3:30 and 13 to 20% at the end, some four
     times what it did. The report judges each of the twelve at the moment the reference buys it, by what it
     brings a player who plucks, against the same limit as every other level.
4. **The removal rate falls from one ten minutes to the next on 11 of the 15 reference runs** (moderate; minor
   once the records were read).
   - 21 falls, the largest 15.0%; ten of them between 3:20 and 3:40, just before the Fan Remote, where the rate
     grows more slowly than in the windows on either side. The report judges the five donuts pooled, and there
     the rate does rise. Suggested: the fan ten minutes earlier, or the owner's agreement said in the report's
     first lines.
   - *Answered* (D536, D538): judging the donuts together is the answer of the person who gave the brief (D228),
     and the report now says at its head how many single runs miss. The fan was tried earlier: opening at 62% or
     at 60% of the donut in place of 66% leaves more runs with a fall, not fewer (12 and 13), so it stays.
5. **Not one of the 15 reference runs meets every band, and the report's head said "all met on every seed"**
   (moderate; minor once the records were read).
   - Read alone, each run misses at least one: 11 the removal rate's rise, 8 the payback medians' rise, 4 one of
     the others. Nothing was hidden, every miss stood in bold, but the head did not say what the table shows.
   - *Done* (D536): the head says it, with the numbers and with whose decision the two ways of judging are.
6. **A slot that cannot be read is called "empty", and New shift then writes over it** (minor; rare faults of the
   browser's store).
   - *Done* (D533, D535): a slot is empty only when all of it was read and nothing is there. One that the
     browser does not hand over says so, New shift leaves it alone, and with its index lost the save that failed
     is set aside like any other.

It also found two figures in `docs/KNOWN_ISSUES.md` that were older than the build it was given (the size of the
page and of a save): they are taken from the last full run. The evidence of TOOL-004 in the ledger claimed more
than had been judged: put right with finding 3.

## Found met

- **The donut.** 20 seeds hold exactly 31,415,926 sprinkles, every zone's share within 0.002 points of the brief's
  table. In four whole shifts by four different players, looked at on every tick, the counter never rose, removed
  and left always added up, and the grid counted again every ten minutes agreed with it. 25 finds, at least two a
  zone, on 12 seeds.
- **Saves.** 573 saves through three whole shifts: loading and saving again gives the same bytes and the same state,
  and the copy played on beside the original never went another way. Of 400 exported files spoiled at random none
  was taken for another shift; 300 stored saves with one bit changed were all found damaged; every combination of
  spoiled parts in a slot gives the newest good save.
- **Rules.** 36,000 random and absurd commands, 5,834 perks taken and given back while orders were swapped, three
  shifts of random play: nothing thrown, no bad state, never stuck. Hands off, the crew alone never takes the last
  sprinkle. Stepping away is never faster than staying, and never better than the crew in the same time.
- **The catalog and the bands.** 62 items, 231 levels, none a gain under 10% and no price that falls; every price a
  whole cent; the payback on a card held against twelve minutes played with and without the level (55.3 minutes on
  the card, 54.5 measured). The first minutes, arrival times, shares, finishing times and player's share worked out
  again from the CSV files are what `docs/BALANCE.md` says. The model players are the brief's table to the last
  figure.
- **The whole game on the production build**, with real mouse and keys: the last sprinkle, the bell, the receipt
  that adds up, the clean donut, a Second Helping on a new donut with the same perks; a second tab, a spoiled save,
  six imported files, a browser without WebGL 2, a picture lost and not given back: each said in plain words.
- **Proof and documents.** 121 test files run one at a time, all passed; `npm ci` in an empty folder; `npm run
  verify` read step by step; the README, the playtest list, the store page, the credits and the disclosure say what
  the build does.

## Not checked

- What only real hardware or a person can judge: frame rates and input delay on a graphics card, how it feels and
  sounds, comfort in motion.
- Firefox and Safari (only Chromium was at hand; `docs/KNOWN_ISSUES.md` says what was tried elsewhere).
- `npm run check`, `npm run verify` and the whole balance matrix were not run: a review reads them, and they need
  the machine to themselves. Five of the matrix's runs were played again and ended on the very second.
- Budgets in seconds: the machine was shared, so no time taken there counts.
