# M5 independent review A: rules, saves, balance, verification (2026-12-12)

A fresh reviewer that had not seen how the game was built checked M5 against `docs/SPEC.md`. It made no
change to the repository, ran one balance run or one test file at a time, and ran no matrix, check,
verify or browser test. Its scripts lived in the session's scratch folder and are not kept. The second
review (interface and glue) stopped at the usage limit after looking at the M5 screenshots; it is job
M5-7 in `docs/JOBS.md`. Each finding below is a job in `docs/JOBS.md`.

## Findings, most serious first

1. **The payback band leaves out 52 of the 166 rate, value and friction levels the reference buys**
   (PACE-057, PACE-056, ECO-015, TOOL-004; job M5-8).
   - `tools/balance/bands.ts` judges only kinds `rate` and `value`, and drops `LATER_PURPOSE`
     (`tools/balance/design.ts`): tweezers speed 3 to 6, multi-pluck 1 to 3, hand premium 1 to 5, which
     the catalog types as rate and value. Every `friction` level is left out too (D107).
   - The catalog card shows a payback for friction levels (`src/ui/values.ts` shows none only for
     convenience and certificates); the brief's test for showing one is "anything that changes a rate
     or a value".
   - Of the 52 left out, 33 to 39 per seed are over three times the band's own half-hour median: 11 to
     12 of the 12 later-purpose levels (house seed: tweezers speed 3 at 0:49:44, a 17,330 s payback,
     21 times the 13.5-minute median) and 22 to 28 friction levels (carry intake 2 at 6 to 13 times,
     skates 1 at 12 to 28 times, carry intake 4 at 19 to 29 times). Judged together: 31 to 36 outliers
     per seed, against the report's "0 of 114".
   - The opening median (reported 84 to 116 s) is the median of two purchases per seed; with the seven
     friction levels bought in the same five minutes it is 474 to 573 s.
2. **The novelty band counts every "zone N finished" as something new** (PACE-037; job M5-10).
   `tools/balance/sim-run.ts` pushes a beat for each of the ten zone finishes. Longest gaps as built:
   13:59, 14:17, 12:47, 14:09, 14:11; without the zone-finished beats: 14:01, 14:17, 13:30, 14:18,
   15:34. On seed 44 zone 8 is certified at 2:20:35 and the next new thing is the 20% milestone at
   2:36:10; only "zone 6 finished" at 2:31:58 splits the gap. (If a finished zone is a "major
   milestone", the band holds.)
3. **`payback.rise` passes medians that fall, and its limits are pinned by no test** (PACE-056; job
   M5-6). `bands.ts` allows a fall of up to a fifth below the highest median so far and a ceiling of 44
   minutes. Seed 11 falls 22:36 to 19:52 (-12%) and 41:22 to 35:20 (-15%); seed 33 falls 35:13 to 31:01
   (-12%), yet both are called met. The one-fifth tolerance has no decision of its own.
   `tests/tools/yardstick.test.ts` pins only `payback.start`.
4. **Milestone spacing on the measured curve is never checked, and seed 33 misses it** (ECO-038; job
   M5-9). Only `tests/content/systems.test.ts` checks it, on the planned curve. Longest gap between
   milestones before the countdown: house 13:59, 11 14:12, 22 13:58, 33 16:10 (1:29:03 to 1:45:13), 44
   14:23.
5. **The Second Helping is only 0.6% faster on seed 11** (END-010; job M5-11). The first shift rings at
   4:12:34, the Second Helping at 4:11:09. END-010's evidence still quotes 4.6% to 6.9%.
6. **New tools open only about 1.2 to 1.3 times ahead on two seeds, and nothing gates it** (TOOL-019;
   job LG-3). `tool.ahead` is not gated, with a 1.3 threshold; the report shows the Glazier at 1.21
   times (house) and the scraper at 1.28 times (seed 44).
7. **The Staff Party Fund takes no money** (ECO-017; job M5-12). `src/sim/party.ts` puts up decorations
   as money in hand passes thresholds; nothing is spent, so spare dollars still have no use.
8. **The ledger does not match the build** (job M5-3).
   - Built or met but still `todo`: FIND-010, FIND-011, TOOL-015, TOOL-016, PACE-045, VER-022, VER-025,
     VER-028, VER-029.
   - Stale evidence: VER-024 ("3 of the 11 policies so far"), VER-027 ("reported until M4"), VER-014 (the
     whole-game test now compares the bell hash between Node and the browser), CREW-007 ("finds come in
     M4"), END-010 (finding 5), ECO-038 (finding 4).
   - TECH-043: the tick budget leaves out the flies and never fires the fan (`tests/budgets/scale.ts`);
     M7 work, noted because the ledger says it was checked with them.
9. **Two small measurement points** (jobs M5-1, M5-2).
   - Last Call starts one sprinkle late: `src/sim/endgame.ts` tests `remaining < floor(0.005 x
     31,415,926) = 157,079`, so with exactly 157,079 left (fewer than 0.5%) it has not begun; the 2% perk
     has the same off-by-one (628,318).
   - The player-share band leaves the small moments out of its denominator (player + crew), where the
     brief says "sprinkles removed": 66,091 sprinkles on the house seed, no verdict changes.

## Found met

- The honest count: the reference played through the bell and ten minutes beyond on the house seed
  (970,197 ticks); the counter never rose; 28 full recounts from the mask matched the counter, every
  tile and zone count and the last-sprinkle flag; removed-by-source plus remaining always made
  31,415,926. The bell rang at tick 934,195, the tick D191 records for the browser. On 45 seeds the
  total was exact and the last sprinkle was in zone 1, red and in the mask. Every removal path masks the
  last sprinkle; `src/sim` and `src/content` use no `Math.random`, clock or engine-dependent maths.
- Saves at five M5 points on the house seed (4:00 mid-gust, in Last Call, one left, after the bell, two
  minutes into a Second Helping): loaded hash equal, save-load-save byte-identical, both copies equal
  through minutes of identical inputs.
- Also met: END-001 to END-005, END-009 to END-013; FIND-008 to FIND-011; TOOL-014 to TOOL-016;
  CREW-004, CREW-007; ACH-001 to ACH-003; MOM-005; PACE-044 to PACE-046, PACE-048, PACE-049, PACE-051,
  PACE-052, PACE-062; ECO-037; VER-007 to VER-013, VER-016, VER-035. Vitest: endgame 18/18, fan 9/9,
  achieve 17/17.

## Not checked

The browser layers (not rerun on the shared machine), matrix policies other than steady and
completionist, Second Helpings other than seed 11, the full random-action run, the 1,000-seed find
placement, and TECH-043 with the fan and flies (M7). Time of day, Last Call on screen, the ending's
staging and the receipt belong to the interface review (job M5-7).
