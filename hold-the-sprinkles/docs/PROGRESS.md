# Progress

## Environment (checked 2026-12-09)

- Node v22.23.5, npm 10.9.9, 4 cores, 15 GB RAM, Linux container without a GPU.
- Node runs TypeScript directly (type stripping), so `tools/*.ts` import `src/sim` with no build step.
- Registry versions at the time: three 0.187.0, Vite 8.4.2, TypeScript 7.0.2 (native `tsc`), Vitest 5.1.2,
  oxlint 1.97.0. All pinned exactly in `package.json`.
- Playwright 1.63.0 and Chromium 158 (build 1243) are preinstalled under `/opt/pw-browsers`; the project
  pins `@playwright/test` 1.63.0 to match instead of the registry's 1.65.2 (decision D3).
- Headless WebGL 2 works in both the headless shell and full Chromium's new headless mode: renderer is
  `ANGLE (Google, Vulkan 1.3.0 (SwiftShader ...))`, MAX_TEXTURE_SIZE 8192, EXT_color_buffer_float present.
  A page screenshot captures the canvas correctly (probe: cleared to (255,0,128), read back (255,0,128)).
- Real GPU frame rates cannot be measured here; counts and CPU timers are the proxies. Software rendering
  runs about 1.7 frames a second at 1280 x 800 and about 6 at half resolution (D26).
- The image viewer in this environment can show an earlier copy of a file already opened under the
  same path: copy a retaken screenshot to a new name before judging it (checked 2026-12-10).

**Status: working, with no usage limit since 2026-12-20 (D339): the next job starts as soon as one is
finished, with no "continue" needed and no asking (D320, D339), two at a time where they keep to their own
files (D340).** Every job left is in `docs/JOBS.md`, by tier, each run as a subagent in its own worktree and
squash-merged after review. A demo goes to the user after every tier 4 or 5 job and at each milestone exit;
the work does not wait for the answer.
- Merged so far (2026-12-16): M5-1 and M5-2 (D195), M5-12 (D196), M5-4 (D197), M5-8 (D198; payback.start
  and payback.outliers now miss and are open until the M5 exit, for LG-4), M5-9 with M5-10 (D199:
  milestone spacing gated on measured runs, 1,250,000 and 45% added, zone finishes no longer count as new;
  the house bell moved to 4:15:50, and share.4:00 and finds.pace joined the bands open until the M5 exit,
  for LG-4); the demo build (D201: `npm run build:demo` makes a playable preview page); M5-11 (D200: a
  Second Helping measured over four draws of the reference's coin, and no first sights on it); and five
  of review B's six fixes: M5-7b (D202: a ticket whose target is gone for good is dealt for something of
  its kind; 40 of 40 tickets on every seed; save schema 9), M5-7e (D203: a lunch rush only when a ticket
  can follow it), M5-7c (D204: a beacon and a map mark on every unfinished tile), M5-7d (D205: only the
  tweezers take the last sprinkle, and the game says so), M5-7f (D206: the counter is an honest odometer;
  a milestone flips its wheels within half a digit). `npm run check` passed on them (11/11 steps, 319 s;
  the house bell at 4:15:13, 13 s inside the finish band's lower edge: LG-4's).
- Merged since: M5-6 (D207: payback.rise's fifth and 44 minutes kept with their measurement; every
  payback band pinned by tests; a half-hour median moves about 18% by chance, and the pooled medians
  show a real bump at 2:30 to 3:00, for LG-4), M5-7a (D208, supersedes D192: two presses of Escape from
  anywhere leave no menu open and the world running, with at most the click-to-resume prompt), and the
  demo saves (D209: `npm run demo:saves` writes the reference shift at 0:30, 2:00, Last Call and the last
  sprinkle as files IMPORT reads).
- Merged after the demo: M5-5 (D210: the party is staged round the bell; the decorations covered 54% to
  68% of the hand from the bell spot and now cover none). Every job of the M5 review fixes is in; nothing
  is running.
- Seen in the ending shots, before M5-5 too (for M5-14): the heads-up rate panel still shows the crew
  removing and earning a few seconds after the bell (busbots 1,154/s with a rising arrow at 5.5 s), where
  D197 says the crew rows read 0 once the end has begun. The staged fixtures take every sprinkle but one
  in a moment just before the end, so this may be the fixture; check it in a played ending.
- Known failures before verify, on the base before M5-7a too (job M5-14, before M5-13):
  `handbook.spec.ts:128` expects "Pages 10 to 29", the index now says 31; `saves.spec.ts:366`, the run-log
  download from the Time Clock never comes; `saves.spec.ts:433` (English and Turkish) and the screens
  `last-call-map`, `last-call-map-tr`, where the layout check finds a plaque card or plate off-screen while
  it is still fading in (skip elements under an ancestor at opacity 0, or hold the plate's animation in
  the screens harness).
- M5-7, the interface-and-glue review, reported nine findings (2026-12-16; `docs/reviews/M5-review-B.md`);
  its fixes are M5-7a to M5-7f (finding 6 is D197, finding 9 is M5-5, finding 8 goes to M6-17).
- Demo for M5-7 (a tier 4 job) shown 2026-12-16 at about 20:40 UTC: a private page on claude.ai ("Hold the
  Sprinkles", built with `npm run build:demo`, updated at 20:55 from e475d733 with D210), with the four
  demo saves and screenshots of Last Call and the last sprinkle. The user's answer (about 20:58 UTC):
  "good, 7% continue": no changes asked for.
- Weekly usage (the user's limit: stop at 50%, D194): 7% at 20:58 UTC, when this window's spend was $180
  in the session's cost units. Conservatively 1% is about $12 of those units (the $85 spent between the
  user's "under 25 percent" and "7%"), so 50% is at least about $520 away. Ask for the figure at each
  demo, and pause to ask if the window's spend passes about $580 first. The user's figure on 2026-12-19
  (about 08:14 UTC): 26%, when the spend was $525, so 1% is about $18 of those units (the $12 was too
  high) and 50% is at about $960; pause to ask if the spend passes about $850 (44%) first.
- Merged: LG-1 (tier 3, D211): the late hand order prints where it did and asks a thousand, and the
  reference still takes it at once, but now plucks it on full glaze next to the Glazier's stretch instead
  of in its wake: 42 to 59 s with the tweezers on five seeds (55 to 181 s before). The window that held it
  still falls (it does with the order never taken too): the deck runs out there and the swapped party
  orders come round together, a cause now named in LG-4's entry. The house bell moved to 4:18:21
  (`npm run check`: PASS, 11/11 steps, 266 s). The same merge fixes six `DXXX` placeholders M5-7b left
  in the code (now D202).
- Merged: LG-3 (tier 4, D212): a new tool's opening is gated on the tools' rates (at least 1.35, the fan
  read with the Glazier) and never behind in play (at least 1); D36's reading on the shift's removal stays
  in the report, shown. No tool row changed: on the five seeds after D211 the rates are 1.41 to 2.87 and
  play 1.25 to 3.69 (`npm run check`: PASS, 11/11 steps, 250 s). On those runs the bell rings before
  4:15 on seeds 11 (4:14:42), 33 (4:13:35) and 44 (4:14:36), a `finish` miss in the matrix for LG-4.
- Merged: M5-14 (tier 2, D213 and D214): every browser test that failed before verify passes. The handbook
  test reads its page count from the table; two real faults fixed in the style sheet (the receipt's
  reprint link showed all shift and printed the receipt at 0:00; the plaque and find cards and the banner
  showed over the title); the layout check now judges visibility through every ancestor and off-screen
  text where it rests, with `layout.spec.ts` to prove it still finds what rests past the edge. The rate
  panel after the bell is right (D197): the end-of-shift pictures in `docs/screenshots/m5` predate D197
  and are retaken at M5-13; the whole-game test now checks the panel. `npm run check`: PASS (11/11 steps,
  226 s).
- Held, then merged with LG-4 and LG-5 on 2026-12-17 (below): LG-2 (tier 4; D215): the fan's gust lands where the reticle points, up to
  20 m away, with its footprint drawn before and during, and from the seat too. It now adds 691 to 1,221
  sprinkles a second over a run with no gusts (241 to 660 before). With it on main (LG-1, LG-3 and M5-14
  in) the house bell rings at 4:14:38, 22 s under the gated finish band, so `npm run check` fails (10/11
  steps, 236 s); seeds 11, 33 and 44 ring at 4:11:48, 4:12:44 and 4:12:40, seed 22 at 4:20:18. The band
  is not bent for it: LG-4 (tier 5) starts from LG-2 and the two merge together once the check is green.
  LG-3's gates pass with it (the fan with the Glazier 1.75 by rates; in play 1.43 to 1.92). The change
  and D215's draft were kept in `docs/held/lg-2.patch` until that merge, which removed it.
- Demo for LG-2 and LG-3 (tier 4 jobs) shown 2026-12-16 at about 22:30 UTC: the preview page updated at
  22:24 from LG-2 on 9a67b6c4, with saves at 4:00 (the fan owned, on the Glazier) and at Last Call; LG-3
  changes nothing in the game. The user's answer (2026-12-17, about 01:18 UTC): "Continue to LG-4", with
  no changes asked for and no usage figure given (by the session's own count about 12%: $246 in its cost
  units against $180 at 7%).
- Back 03:33 UTC, partial: LG-4 (tier 5; brief in the session's scratchpad, `briefs/lg-4.md`), on
  `job/lg-4` at 65247c86 on top of LG-2, kept as `docs/held/lg-4.patch` until it merged with LG-5 (below). Gated misses in the matrix 27 -> 24:
  payback.start, finds.pace and cadence.best now met on every seed and gated; the stars met. Still missed:
  the finish on house (4:12:26) and seed 11 (4:10:10), so `npm run check` still fails its balance step;
  share.4:00, payback.rise, payback.outliers (late hand levels), removal.rising, novelty.max (15 to 17
  minutes between the zone 8 or 9 certificate and the 20% or 30% milestone), the expert's 3:15 floor on
  seeds 22 and 44. Its decision drafts (crew spots, Glazier stretches, the first tweezers levels, the swarm
  flag, the deck's leftovers paced by progress) are in the patch's header. Its finding: no price table it
  tried gives the bell near 4:25 with every per-seed half-hour payback median at or under 44 minutes and
  every best-policy gap at or under 4 minutes; dearer prices also push the last purchase past 92%
  (catalog.last). Note for the next job: money at a given progress is set by the value per sprinkle, not
  by time, so yields (not prices) move the clock without moving catalog.last; the brief names
  certificates as the soak for late money; the 2:30 to 3:00 bump (D207) is the place to flatten.
- Asked the user (about 03:40 UTC): D207 left to the user whether the payback medians are judged on the
  five seeds pooled rather than seed by seed (per seed, even a smoothly rising economy meets payback.rise
  on all five seeds about one time in twenty). No demo this time: LG-4 changes nothing a player can see
  and nothing is merged. The user's answer (about 06:03 UTC): "Judge them together", recorded as D216.
- Merged 2026-12-17 at about 11:45 UTC: LG-2, LG-4 and LG-5 together (D215, D217 to D227), the tree of
  `job/lg-5` (9844eccd) on 9a67b6c4; `docs/held` removed. LG-5 (tier 5; brief in the session's scratchpad,
  `briefs/lg-5.md`) came back partial at about 11:25 UTC. It built D216 (the matrix gates payback.rise on
  the five seeds pooled; each seed's own reading is shown) and paced the late game to a bell near 4:25:
  the tickets from the Glazier's order on tip 30 s (D222), the crew's top levels and the Glazier's give a
  little less (D223), the late ladder repriced (D224), zone 10's certificate and the fan kept at $12M and
  $50M (D225). Reference bells 4:18:50 to 4:25:09 (house 4:25:09); 71.7% to 77.7% removed at 4:00, now
  gated; the expert 3:20:12 to 3:27:05; the casual 6:15:23 to 6:23:50; best-payback gaps 3:11 to 3:33;
  the pooled payback medians rise to 38:53 (D226). Gated misses in the matrix 27 -> 24 -> 13, all in the
  three bands still open: novelty.max, payback.outliers and removal.rising (D227: the measured case; how
  to settle them is the user's choice). `npm run check` on the merged main: PASS (11/11 steps, 252 s;
  rules 509, content 52, tools 72, the @check browser tests 8). Ledger: TOOL-015, PACE-027, PACE-028,
  PACE-035 and ECO-028 done; TOOL-016 doing (the user's verdict on the demo); the rest refreshed. Also
  from LG-5: payback.start reads 2:36 on 9 of 10 runs at the reference's draws 1 and 2 (met on the
  matrix's draw 0), so PACE-056 stays doing; the check's first-two-hours novelty gate passes on the house
  seed (14:31), but that gap is over 15 minutes on 4 of 15 runs; the fan opens 2 to 16 minutes after the
  brief's 3:40; the Glazier's planner still plans over ground a gust has cleared; `npm run verify` not
  run (M5-13). Usage by the session's own count about 20% ($337.9 in its cost units at 11:27 UTC).
- Demo for LG-2, LG-4 and LG-5 (tier 4 and 5 jobs) shown 2026-12-17 at about 11:45 UTC: the preview page
  updated from 974783e1 (`npm run build:demo`; it boots to the title with no errors), with saves from the
  merged tables at 2:00, 4:00 (on the Glazier with the fan, 71.7% removed) and Last Call (4:23). Asked
  the user for their opinion and their weekly usage figure (by the session's own count about 21%, $343 at
  11:39 UTC), and whether to settle D227's three open bands as recommended: removal.rising read on the
  five seeds pooled like D216 (no fall on LG-5's matrix); one more job (LG-6, tier 5) for novelty.max
  (another new thing in the long stretches) and payback.outliers (the early hand levels and the top
  busbot-speed and swarm levels reworked). Then M5-13, the M5 exit. Waiting for the answer.
- The user's answer (read 2026-12-18 at about 11:28 UTC): "Start LG-6", which approves all three
  recommendations; no change asked for in the demo, no usage figure given (by the session's own count
  about 21%, $344 in its cost units). Recorded as D228 (removal.rising read on the five seeds pooled).
- LG-6 (tier 5) ran from about 11:40 to 16:50 UTC and came back partial. Merged: D228 as built (D229):
  the matrix gates removal.rising on the five seeds pooled, and it is met (25 windows to 4:17:32, the
  smallest rise +4.2%); each seed's own windows are shown and not gated; `OPEN_UNTIL_M5_EXIT` now holds
  novelty.max and payback.outliers; the matrix's gated misses 13 -> 8. Not met, with the game left
  unchanged from 274561b1 after about 120 measured variants: novelty.max (D230: 9 of 15 runs over 15
  minutes, the worst 20:38; the plan is thin from 2:06 to 2:46, the reference's coin decides the rest,
  and the bell's corridor is about 7 minutes wide) and payback.outliers (D231: the hand levels bought
  near 0:50 while the 200-by-hand order is up, and `crew.botSpeed` 4; 47 over 15 runs). Also D232:
  payback.start at draws 1 and 2 measured, not changed; the policies' Coin gives nearly the same first
  flips on the small seeds (a tools change to measure as its own job). The tile-order swap LG-6 tried is
  kept as `docs/held/lg-6-tile-orders.patch`. `npm run check` on the merged main: PASS (11/11 steps,
  225 s; rules 509, content 52, tools 77, the @check browser tests 8). Ledger: PACE-029 done; PACE-037,
  PACE-056, PACE-057, VER-027 and MS-018 doing, with the new figures. The game did not change, so the
  demo page stays as it was. Usage by the session's own count about 28% ($428 in its cost units at
  16:50 UTC).
- Asked the user (2026-12-18, about 17:00 UTC) how to settle novelty.max and payback.outliers, with a
  recommendation: keep both as the brief words them, recorded as misses with LG-6's evidence (the
  brief: "record the problem and the evidence and choose the smallest change of plan that keeps the
  fixed points"), go on to M5-13 (the M5 exit) and M6, and close them before M7's final review; or
  another tier 5 job now.
- The user's answer (2026-12-18, about 17:25 UTC): "Retry balance job". No looser reading was approved.
  Running since about 17:35 UTC: LG-7 (tier 5; brief in the session's scratchpad, `briefs/lg-7.md`) in
  its own worktree on `job/lg-7`, from be29330e. It first seeds the policies' Coin through a mixer, so
  the five seeds' openings are independent (D232). Then it closes novelty.max and payback.outliers by
  changing the game, robust over the reference's draws 0 to 2. Its decisions take D233 on. Then M5-13,
  the M5 exit, with a demo.
- LG-7 outcome (2026-12-18, about 17:31 to 21:45 UTC; D233-D236): stopped under its stop rule, nothing
  merged, main unchanged. (1) The policies' Coin really was flawed: seeds 11, 22, 33 and 44 started from
  nearly the same flips at every draw, so the matrix's five seeds were close to two players (reproduced by
  the main session with its own script). Seeded through fmix32 it is fair, held as
  `docs/held/lg-7-coin.patch`. (2) On the fair coin the unchanged game misses 19 gated bands at draw 0
  (payback.start on all five seeds, seed 11's share at 4:00 and stars, seed 33's finds, seed 22's expert,
  besides the two open bands). (3) Why: the reference's one random pick in five spreads its bell with an
  sd of about 3.3 minutes, while the pace bands together leave a corridor of about 6 to 7.5 minutes, so
  five single runs all fit about one time in four to seven; no table set tried changed the spread much.
  (4) The candidate W1 (`docs/held/lg-7-candidate-W1.patch`: share-tied arrivals, the fork's needle and
  readout as system beats, tile orders, busbot speed in three levels with save schema 10, many prices)
  brings novelty.max to one run of 15 over (15:08) and the outliers from 42 to 6, but it is about two
  minutes fast, misses several other bands and fails four tests. The game did not change, so the demo
  page stays as it was. Usage by the session's own count about 33% ($494 in its cost units at 21:45 UTC).
- Asked the user (2026-12-18, about 22:00 UTC; D236): judge each band on a seed by at least two of that
  seed's three runs on the fair coin, then one more balance job from W1 (recommended); or record the
  misses and go on to the M5 exit, taking the bands up again before M7's final review.
- The user's answer (2026-12-19): "Judge on two of three" (D237). On the fair coin a band is met on a
  seed when at least two of the seed's three runs meet it; the pooled readings are read the same way
  over the three draws; the brief's limits are unchanged. Running: LG-8 (tier 5; brief in the session's
  scratchpad, `briefs/lg-8.md`) in its own worktree on `job/lg-8`: W1 as the start, the coin merged, the
  reading built, then every band met. Its decisions take D238 on. Then M5-13, the M5 exit, with a demo.
- Merged: LG-8 (tier 5, 2026-12-19, 07:05 to 12:30 UTC; D238 to D249). The reading of D237 is built into
  the matrix, `--quick` and their tests (`tests/tools/draws.test.ts`); LG-7's candidate W1 is merged part
  by part with the fair coin (rows that arrive with the progress, tile orders, save schema 10, new
  prices); novelty.max and payback.outliers are met on every seed, and `OPEN_UNTIL_M5_EXIT` is gone. The
  matrix (157 runs in about 12 minutes) misses one gated band, against main's 8 before: the best-payback
  policy's longest gap between purchases on seed 22, 4:10 against 4 minutes (D249). Left for LG-9 (tier
  4): that gap; room on the tightest edges; the unjudged draws 3 to 5, where the middle run meets every
  band on 3 seeds of 5; the fan's purchase hint in `fan.spec.ts` (D248); the screens that stage
  share-tied rows; `npm run verify`. `npm run check` passed on the merge (11/11 steps, 264 s). The held
  patches are gone (all in main).
- Demo for LG-8 (a tier 5 job) shown 2026-12-19 at about 12:50 UTC: the private page on claude.ai updated
  from 4f640706 (`npm run build:demo`; booted locally to the title screen, no failed requests), with demo
  saves of the house shift at 2:00, 3:00 and 4:00 and two screenshots: the Glazier's card "Arrives when
  12% of the donut is clear" at 2:00, and Table 11's "Finish 25 tiles" on the rail. Asked the user for
  their opinion and their usage figure, whether to run LG-9, and again about TOOL-016 (a gust called from
  the Glazier's seat). Usage by the session's own count about 29% ($579 in its cost units at
  12:50 UTC, on the user's 26% at $525 and about $18 a point).
- The user's answer (2026-12-19, about 13:00 UTC): "Run LG-9"; no change asked for in the demo, no usage
  figure. Running: LG-9 (tier 4; brief in the session's scratchpad, `briefs/lg-9.md`) in its own worktree
  on `job/lg-9` from e347ace2: seed 22's best-payback gap closed with every other band kept, room on the
  tightest edges, the unjudged draws, the fan's purchase hint, the staged screens and `npm run verify`.
  Its decisions take D250 on.
- Merged 2026-12-19 at about 17:30 UTC: LG-9 (tier 4, D250 to D255), back at about 17:10 after 3 h 50 min. The
  late price ladder is filled (seniority 4 cheaper and 5 to 7 dearer; more posts, the swarm, the flag and four
  $10M rows cheaper; tips 4 at $26M), so the best-payback policy's longest gap is 3:15 to 3:45 (seed 22 had
  4:10), and under D237 every gated band is met for every policy on every seed: the matrix exits 0 (157 runs,
  in LG-9's run and in verify's). The fan's lost purchase hint was staging's and is fixed in
  `tests/e2e/stage.ts` (the game unchanged); the screens read their stars from the tables and step past a
  staged clear; the lunch-rush test reads its next ticket from the deck. Room is thinner on seed 33's share at
  4:00 (79.9% against 80%) and seed 11's cadence after 3:00 (118 s against 120 s): job LG-10, before M7's
  final review. On the unjudged draws 3 to 5 the middle run meets every band on 4 seeds of 5 (3 before). `npm
  run verify` at LG-9's tables: 12/13 steps; its one red test, the fifteen-minute real-input test, stops at
  14:00 on main before LG-9 too (D254): job M5-15 (tier 3), then M5-13. Ledger: PACE-035, PACE-056 and VER-027
  done; VER-030 and VER-032 back to doing. `npm run check` on the merge: PASS (11/11 steps, 297 s; rules 513,
  content 53, tools 91, sound 12, the @check browser tests 8). JOBS.md's order still listed M5-14, which ran
  on 2026-12-16 (D213, D214): corrected. Usage by the session's own count about 31% ($611 in its cost units at
  17:15 UTC).
- Demo for LG-9 (a tier 4 job) shown 2026-12-19 at about 17:30 UTC: the private page on claude.ai updated from
  1b4af08e (`npm run build:demo`; booted locally to the title screen with no test hooks and no failed
  requests), with demo saves of the house shift at 2:00, 3:00 and 4:00 (the 4:00 save now 7,737,932 left, the
  fan owned) and two screenshots of the catalog at 3:00: Seniority's next level at $6.50M (x1.52 to x1.75)
  with the Tip Jar at $26.0M, and More Posts at $7.00M with Stronger Pull at $8.50M. Asked the user for their
  opinion and their usage figure, whether to go on with M5-15, and again about TOOL-016 (a gust called from
  the Glazier's seat). Usage by the session's own count about 31% ($612 in its cost units at 17:25 UTC).
- The user's answer (2026-12-19, about 19:07 UTC): "Run M5-15"; no change asked for in the demo, no usage
  figure. Running: M5-15 (tier 3; brief in the session's scratchpad, `briefs/m5-15.md`) in its own worktree on
  `job/m5-15` from 72fad3a3: why the game lets go of the pointer at 14:00 of the fifteen-minute real-input
  test (D254), fixed in the game if a player loses it there too, otherwise in the test's player. Its decisions
  take D256 on. Then M5-13, the M5 exit, with a demo.
- Merged 2026-12-19 at about 19:45 UTC: M5-15 (tier 3, D256), back at about 19:35 after 28 minutes. The game
  never let go of the pointer: on a shopping trip the test's player stood at the inlet it had just placed, its
  pouch emptied there, and it pressed Tab 5.32 m from the Pass, beyond the Supply Locker's 4.2 m (without a
  pager the catalog opens only at the Pass, as the brief means). D254's "Click to get back to work" was the
  hidden overlay, which is only transparent and stays in the page's accessibility tree (job M6-26, tier 1).
  The player's `doPour` now follows the reference's; the fifteen-minute test passed three times (at minute 15:
  10.1% to 11.2% fewer removed, 12.7% to 13.0% less earned, 30 purchases against 31; limit 20%). The game is
  unchanged, so no demo. Ledger: VER-030, VER-032, VER-014 and DEL-020 done. `npm run check` on the merge:
  PASS (11/11 steps, 308 s). Next: M5-13, the M5 exit, with a demo.
- Running from about 19:45 UTC: M5-13, the M5 exit, in two parts. First a job (tier 2; brief in the session's
  scratchpad, `briefs/m5-13.md`) on `job/m5-13` from 4ad909f6: the staged screens finish the tutorial first
  (D252), every picture in `docs/screenshots/m5` retaken and looked at (they predate D197 and the late
  prices), the fan's footprint pictured for TOOL-024. Then, in the main session: `npm run verify` on the
  merged main, the exit's decision record, the ledger (MS-017, MS-018), PROGRESS, commit, push and the demo.
  Its decisions take D257 on.
- Merged 2026-12-19 at about 21:30 UTC: M5-13's job (tier 2, D257 to D260), back at about 21:24 after about
  1 h 40 min. Staged screens now play the tutorial through the rules first and stand in the light their
  clear brings; every picture in `docs/screenshots/m5` was retaken and opened, and gust-aim and gust-away
  show the fan's footprint (TOOL-024 done). Tests changed with the staging: candy, fan, finds, perkview and
  screens; a fixtures test checks the fixtures are past the tutorial. The job found a render fault nobody
  can see in play (the daylight ease's last frame is never drawn: job M6-27), a check that depends on where
  a glow's swell falls (M6-28) and a hint that is lost when another covers it (M6-29). Nothing a player sees
  changed. `npm run check` on the merge: PASS (11/11 steps, 252 s). Running since 21:30 UTC: `npm run
  verify` on main at 218c324e (about 1.5 h); then the exit's record (D261), the ledger (MS-017, MS-018) and
  the demo. The demo page needs no rebuild: since its build (LG-9) only the test hooks changed, which the
  demo build leaves out.
- The M5 exit, 2026-12-19 at about 23:10 UTC (D261): `npm run verify` on main at 218c324e passed all 13
  steps in 5,400 s; the policy matrix exits 0 and reproduced LG-9's report to the digit, and 175 browser
  tests passed, among them the whole-game test and the fifteen-minute real-input test. MS-017 and MS-018
  done (the ledger: 286 done, 66 doing, 309 todo). The exit's demo is LG-9's page, unchanged (only the test
  hooks changed since), with the new pictures. Next: M6, once the user answers the demo (D194). Usage by the
  session's own count about 33% ($654 in its cost units at 23:00 UTC).
- The user's answer (2026-12-20, about 06:20 UTC): "Start M6"; no change asked for in the demo, no usage
  figure, no word yet on TOOL-016. Running from about 06:25 UTC, each in its own worktree from 9bacd4ed
  (briefs in the session's scratchpad, `briefs/m6-*.md`): M6-a (tier 1: M6-1, M6-26, M6-27), M6-b (tier 2:
  M6-2, M6-29), M6-c (tier 2: M6-28, M6-3) and M6-17 (tier 4: art direction, with a demo after it). M6-4
  (tilt-shift) waits for M6-17, which may add the post-processing pass it goes in. Usage by the session's
  own count about 33% ($657 at 06:20 UTC).
- Merged 2026-12-20 at about 06:50 UTC: M6-a (tier 1, D262 to D264), back after 12 minutes. The page's icon
  is files of its own (an SVG and two PNGs by relative links; the title already followed the language;
  UI-022 done); the click-to-resume card, the fork's dial, the prompt line and the hint line leave the
  accessibility tree once faded; the daylight ease hands over its last frame, and staged screens draw the
  whole ease. `npm run check` on the merge: PASS (11/11 steps, 406 s, with three jobs running). The browser
  specs that read those elements run together once M6-b and M6-c are merged.
- Merged 2026-12-20 at about 08:00 UTC: M6-c (tier 2, D265 to D268), back after 85 minutes. The straggler
  glow test is staged past the tutorial and takes its frames at the fullest and the faintest of the swell
  (threshold kept; 6 of 6 runs alike). The type is checked against the brief: a content test opens every
  bundled file for the Turkish letters and tabular figures, no text shows before its face (the page waits
  for all 7 faces, at most 3 s; `font-display: block`), every family comes from one table
  (`src/content/type.ts`), the compass distances and the catalog's payback line are in tabular figures, and
  the catalog's saving bar lost its browser tooltip. UI-010, UI-011 and UI-012 done. `npm run check` on the
  merge: PASS (11/11 steps, 602 s, with two jobs running). The new `tests/e2e/type.spec.ts` (5 tests, about
  2 minutes) is not tagged `@check`; it runs with the other specs once M6-b is merged.
- Merged 2026-12-20 at about 08:45 UTC: M6-b (tier 2, D269 to D271), back after 2 h 16 min. The tool card
  names the dowsing fork, with its icon and its key, while it is held; the compass marks sit where their
  targets lie as seen from the player (a rule test against a camera placed as the renderer places it, within
  1° near, at 20 m, at 80 m and across the hole; the old bearings were up to 12° off at 80 m and 61° across
  the hole); a hint covered by another comes back with the time it had left, except answers to what the
  player just did. The fork's needle still takes the old bearing: job M6-31 (tier 2). `npm run check` on the
  merge: PASS (11/11 steps, 276 s, with one job running).
- The browser specs that read the hint line, the prompt, the overlays, the fork and the compass, and the new
  font test, ran on the three merged jobs (19 specs, 61 tests, 28 minutes): 59 passed. The two title screens
  of `saves.spec.ts` (English and Turkish) failed: after clocking out, the shift's last prompt and hint
  showed over the title, because M6-a's `visibility: visible` on them overrode the title's hidden heads-up
  display. Fixed in `src/ui/title.css` (D263, its last part); both pass now, and `npm run check` on the fix:
  PASS (11/11 steps, 309 s).
- Merged 2026-12-20 at about 09:25 UTC: M6-17 (tier 4, art direction, D272 to D277), back after 3 h. A post
  pass on Medium and High (bloom, a filmic tone curve that keeps the hues, sRGB, dither); one light rig and
  one room made in code, drawn on the walls and reflected in the glaze; clean glaze glossy with a lit bead
  along the edge of the work, covered glaze matte; four plainly different times of day (morning to lunch:
  light +11.9%, window ΔE 17.8; review B's finding 8) with D168's floor kept; toasted almond, which had all
  but vanished on zone 7's cream; a "Glow round lights" slider. The simulation is untouched. ART-002,
  ART-004, ART-012 to ART-015 and CMF-022 done; ART-001 waits for the user's view of the demo, ART-010 for
  M6-32 (tier 2, its contrasts as lit). `npm run check` on the merge: PASS (11/11 steps, 266 s). On the
  merged tree the browser specs the look touches (look, perkview, candy, ending, honesty, locker, fan and
  type: 19 tests) passed in 10.8 minutes, and 18 of 19 screens (the art stages, the times of day, the fork,
  Last Call, the ending's reach and others). The 19th, ticket-radar, had failed since M6-b and M6-c were
  both in (the build before M6-17 fails the same way), unseen because those merges' spec runs left out the
  screens: the compass's tabular figures made a name 4 px wider. Its staging moved 2 m (D278) and it passes;
  a full run of the screens follows the demo.
- The M6-17 demo, 2026-12-20 at about 09:55 UTC (D194): the preview page updated to the merged game (version
  1797760442-5bc9, with the icon files of D262), before-and-after pictures of the glaze, the room, the zones
  and the edge of the work, the four times of day, the ending's reach and the fork on the tool card, and
  saves at 2, 3 and 4 hours. Asked: the user's view of the new look, their weekly usage figure, and whether
  calling a gust from the Glazier's seat feels easy (TOOL-016). Waiting for the answer. Meanwhile the full
  run of `screens.spec.ts` on the merged tree: 116 of 116 passed (43.7 minutes). Usage by the session's own
  count about 39% ($757 at 09:35 UTC).
- The user's answer (2026-12-20, about 10:55 UTC): "Continue"; no change asked for in the new look, no usage
  figure, no word on TOOL-016. Running from about 11:00 UTC, each in its own worktree from e7297627 (briefs
  in the session's scratchpad, `briefs/m6-d.md`, `m6-e.md`, `m6-5.md`): M6-d (tier 1: M6-30, the italic
  faces), M6-e (tier 2: M6-4 tilt-shift, M6-31 the fork's needle in 3D, M6-32 ART-010's contrasts as lit)
  and M6-5 (tier 3: the tools in first person). No tier 4 job in this wave, to stay inside the usage limit:
  by the session's own count about 39% ($762 at 10:56 UTC); the session stops to ask near 44% ($850).
- Merged 2026-12-20 at about 11:45 UTC: M6-d (tier 1, M6-30, D279), back after 12 minutes. The italic lines
  (the check's quote, the receipt's quote and its maker line, the map's flavour line) and the check drawn on
  the table are set in real italic files from the same @fontsource packages, only in the weights used (6
  files, about 90 KB), waited for at start with the other faces; the font test fails on a slanted upright
  face. `npm run check` on the merge: PASS (11/11 steps, 331 s, with two jobs running).
  `tests/e2e/type.spec.ts` (7 tests) and 29 screens (the ending's ticket, receipt and credits, Last Call's
  map, the map with and without a find, the tickets, and 22 Turkish screens) ran together: 35 of 36 passed
  in 18.3 minutes; the Turkish receipt timed out at 240 s with two jobs' browser tests running, and passed
  alone in 3.8 minutes (job M6-33). The credits' maker line was looked at: a true italic.
- Merged 2026-12-20 at about 12:15 UTC: M6-e (tier 2, M6-4, M6-31 and M6-32; D280 to D282), back after 58
  minutes. A subtle tilt-shift on Medium and High: the top and bottom of the frame soften toward the scene's
  small levels and the middle two fifths stay exactly as they were; none on Low, the test preset or with
  reduced motion; the tool in the hand is drawn after it, never softened (ART-003 done). The fork's needle
  takes its bearing in 3D as the compass does, checked against a camera at six distances and 72 headings; no
  save, hash or balance figure moves. The palette's contrasts are checked as lit (every zone, every time of
  day and every 24th of each ease, through the tone curve, now one file for the shaders and the tests); zone
  7's cleaned glaze became a clearer cream, `#FFFDF5`, the only colour that fell short (ART-010 done). `npm
  run check` on the merge: PASS (11/11 steps, 300 s). The look tests, the fork's tests in the browser (finds
  and perkview) and 8 High screens (the art stages, the fork, the Glazier's seat, the ending's reach, a tube
  ride): 13 of 13 passed in 4.5 minutes, the look's figures as the job's.
- Merged 2026-12-20 at about 12:25 UTC: M6-5 (tier 3, the tools in first person, D283), back after 65
  minutes. Each tool has its own outline and its accent from the tool table: steel tweezers with a ribbed
  grip, a wide butter-yellow pastry brush, the scraper's aqua D-grip in view at rest, the vac's carry loop,
  a dark upright Fan Remote with a pink antenna ball, a mint-handled fork. The tweezers are about two thirds
  of their old size on screen (1.9% of the view, about 300 px; PROGRESS's open problem since M1 is closed).
  The steel is brushed: no facet flashes white under the room's lamps. Each use moves the whole tool within
  0.25 s; at rest a tool only breathes; with reduced motion only what tells the player something moves. The
  brush, scraper and vac sounds moved apart in the spectrum. ART-006, ART-008 and ART-009 done. No demo is
  owed (tier 3). `npm run check` on the merge: PASS (11/11 steps, 278 s). On the merged tree, with M6-e's
  tilt-shift: the 13 tool screens, art-room, ceiling-fan and the look, fan and ride tests, 22 of 22 passed
  in 6.7 minutes. The outline test's name said "more than half" where its limit is 0.55; renamed to "55%".
- The wave 2 demo, 2026-12-20 at about 12:25 UTC (D194; no demo was owed for tier 1 to 3 jobs, but the tools
  are in view all the time): the preview page updated to the merged game (version 1797769404-3169; boot
  check: the title shows, no test hooks, no failed requests), with the tools before and after and the
  tilt-shift off and on. The saves at 2, 3 and 4 hours from the M6-17 demo still load (no save change
  since). Asked: the user's view of the new tools and the tilt-shift, their weekly usage figure, and whether
  calling a gust from the Glazier's seat feels easy (TOOL-016). Usage by the session's own count about 42%
  ($813 at 12:22 UTC); the next wave would pass 44%, where the session stops to ask. Nothing is running;
  waiting for the answer.
- The user's answer to the wave 2 demo, 2026-12-20 at about 12:30 UTC: "Looks good continue". No change was
  asked for; no usage figure and no word on TOOL-016, both asked again at the next demo. Wave 3 started at
  about 12:45 UTC from 97e1f5a1: M6-33 (tier 1, the stagings after the bell made cheaper), M6-6 (tier 3, the
  staff figure) and M6-22 (tier 4, the music: nothing played any before; a demo follows it). M6-11, the
  other two moods, builds on M6-22's band and waits for it. Usage by the session's own count about 42% ($816
  at 12:26 UTC); no new job starts past about 46%, and the work stops to ask before 48%.
- Merged 2026-12-20 at about 13:25 UTC: M6-6 (tier 3, the staff figure, D284 to D286), back after 48
  minutes. The driver on the Glazier now reads as diner staff from behind: a white apron tied cross-back
  over a butter-yellow shirt, hair under the paper hat, a lower seat back; it leans a little into turns (not
  with reduced motion). Behind the Glazier it gives way in a small disc round the point a gust would land,
  so the reticle shows the glaze there (D215's first open point closed: the point hid behind the head for
  140 of 312 aims measured). The ending's body is the figure seen from the seat; on foot the first-person
  ending needs none (D286, after D174). ART-007 done; TOOL-016 has the new evidence and still waits for the
  user. `npm run check` on the merge: PASS (11/11 steps, 387 s); the look tests and the staff-aim and
  staff-side screens on the merged tree, 5 of 5 in 1.3 minutes, the retaken picture matching the job's.
  Usage by the session's own count about 44% ($852 at 13:26 UTC).
- Merged 2026-12-20 at about 13:50 UTC: M6-22 (tier 4, the music, D287 to D291), back after 63 minutes.
  Nothing played music before. Now a band made in code plays at the jukebox: Morning Shift, 76 beats a
  minute in F, electric piano with tremolo and an upright bass from the start, brushes from zone 2, a
  walking bass from zone 3, the vibraphone from zone 5, kick and ride from zone 7; composed by rules from a
  seed drawn each visit, so no four bars of notes come back within an hour; mixed a bar ahead, memory flat,
  about 0.3% of a core. Interact at the jukebox goes round Off and the mood, named in the prompt; the
  settings offer the same choice under Sound; the band ducks under the last sprinkle's silence and comes
  back after the bell; the party's new records add a bridge a fourth up. AUD-010, AUD-011 and AUD-013 done;
  VER-046's music half has a test that covers M6-11's rows too. `npm run check` on the merge: PASS (11/11
  steps, 351 s); the jukebox tests and the settings menus in both languages, 5 of 5 in 2.3 minutes; the
  fifteen-minute real-input test still passes with the jukebox at the Pass (4.2 minutes). Nobody has
  listened to it yet: the demo asks the user's ear. Usage by the session's own count about 44% ($858 at
  13:46 UTC).
- The wave 3 demo, 2026-12-20 at about 13:55 UTC (D194: owed after M6-22, a tier 4 job): the preview page
  updated to the merged game (version 1797774680-f13d; boot check: the title shows, no test hooks, no test
  analyser, no failed requests; the band's bars are scheduled after the first click). Sent with it: a minute
  of the band at the start of a shift and a minute of the full band late in one, and the staff figure's
  pictures. Asked: how the music sounds (tempo, warmth, level, whether it bears listening for hours), the
  staff figure, whether a gust from the Glazier's seat now feels easy (TOOL-016), and the weekly usage
  figure. Usage by the session's own count about 44.5% ($860 at 13:51 UTC). M6-33 (tier 1, test stagings
  only) is still running and is merged when it reports; nothing new starts until the user answers.
- The user's answer to the wave 3 demo, 2026-12-20 at about 14:35 UTC: "Looks good continue". No change was
  asked for; no usage figure and no word on TOOL-016, asked again at the next demo. M6-11 (tier 3, the other
  two moods, Lunch Rush and Closing Time, and the kit's slow build) started at about 14:40 UTC from
  323c2c82; M6-33 still runs. Usage by the session's own count about 44.6% ($863 at 14:36 UTC); this is the
  last job started before about 46%, and the work stops to ask before 48%.
- Merged 2026-12-20 at about 14:55 UTC: M6-33 (tier 1, the screens staged after the bell made cheaper,
  D292), back after 2 hours (it ran beside two other jobs). Test stagings only: each staging built on `RUNG`
  now draws one frame in ten through the ride home, the last pluck and the ending, and the last 3 s before
  its picture in full; the simulation still steps every frame. The job's own runs: the 15 `ending-` stagings
  pass in 54 s to 1.7 minutes each (before 1.9 to over 4 minutes, three at or past the limit), every picture
  within 3.6% of its pixels of the full-draw one. On the merge M6-6's `staff-ending` was drawn the same way.
  `npm run check` on the merge: PASS (11/11 steps, 387 s, with M6-11 running); `ending-near`,
  `ending-receipt-tr` and `staff-ending` on the merged tree, one worker: 3 of 3 in 4.0 minutes (50 s, 1.4
  and 1.8 minutes; 3.8 and 3.6 minutes before for the last two), the pictures looked at next to the
  full-draw ones (within 2.4% of their pixels; only the confetti and the fund's rate differ).
- Merged 2026-12-20 at about 15:45 UTC: M6-11 (tier 3, the other two moods and the kit built off the page,
  D293 to D296), back after 53 minutes. The jukebox now offers three moods besides Off, the brief's three:
  Morning Shift (F major, 76 beats a minute), Lunch Rush (D major, 82: the brushes from the first bar,
  chains of dominants, the piano higher and busier, a quicker tremolo) and Closing Time (C minor, 71: chords
  held two bars, the piano lower and sparer, a slow deep tremolo, the bass walking only from zone 5).
  Interact goes round all four and the settings show them on one line in both languages. Measured apart:
  within two bars each stretch lies nearest its own mood 38 to 40 times in 40; each at about the same level
  (RMS -23.5 to -25.3 dBFS). The band's kit is built in a worker: in the demo build, drawn in software, the
  first bar came 4 to 8 s after the click (40 to 119 s before), which closes the open problem from the wave
  3 demo. AUD-012 and VER-046 done; AUD-010, AUD-011, AUD-013 and CTX-029 have the new evidence. `npm run
  check` on the merge: PASS (11/11 steps, 364 s; the sound step 77 s with the three moods);
  `tests/e2e/jukebox.spec.ts` on the merged tree: 6 of 6 in 5.4 minutes (the kit made in a worker in 71 ms;
  without workers on the page in 9.1 s, its longest task 12.3 ms). Nobody has listened yet: the demo asks
  the user's ear.
- The M6-11 demo, 2026-12-20 at about 15:50 UTC (D194: the user is to hear the moods): the preview page
  updated to the merged game (version 1797781548-b452, seven files with the kit's worker; boot check: the
  title shows, no test hooks, no test analyser, no failed requests; in this container the first bar came 5.5
  s after the click with the worker, 12.7 s without one). Sent with it: a minute each of Lunch Rush and
  Closing Time at the start of a shift and with the full band, and the settings' music row. Asked: how the
  two new moods sound beside Morning Shift, the weekly usage figure, and whether a gust from the Glazier's
  seat feels easy (TOOL-016). Usage by the session's own count about 45.6% ($881 at 15:45 UTC): no new job
  starts, and the work waits for the user's answer.
- The user's answer to the M6-11 demo, 2026-12-20 at about 16:00 UTC: "Moods sound good" and "usage 38". The
  three moods stay as they are. The weekly usage, 38%, is below the session's own count (45.6%): the count
  is re-anchored to it (38% at $881, about $18 a point), so no new job starts past about 46% (about $1,026)
  and the work stops to ask before 48% (about $1,062). No word on TOOL-016 yet; asked again at the next
  demo. Wave 4 started at about 16:10 UTC from the commit that records this: M6-18 (tier 4, the diner around
  the donut and the customer at Table 7; a demo follows it), M6-8 (tier 3, the cold open and control at the
  Pass) and M6-13 (tier 3, colour-blind mode, the reticle naming the variant, a high-contrast reticle).
- Merged 2026-12-20 at about 16:50 UTC: M6-13 (tier 3, colour-blind mode, D297 to D301), back after 41
  minutes. The option (now "Colour-blind palette and patterns") swaps in a safe palette judged as lit at
  every time of day and through protanopia, deuteranopia and tritanopia (Machado 2009), and lays a coarse
  pattern on each variant (half, a middle band, both ends, three stripes, one side; one plain variant a
  topping), the same up close and in the painted field. Zone 1's purple is now blue-violet, clear of the
  pink frosting (D282's finding). The reticle always names the piece under the tweezers ("Green jimmy"),
  stepping aside for half a second after each pluck; the high-contrast reticle is a wide yellow ring
  outlined in black, the hole unchanged. What still carries meaning by colour or sound alone is listed in
  D301. CMF-028, CMF-029, CMF-034 and VER-055 done; CMF-027 doing. `npm run check` on the merge: PASS (11/11
  steps, 498 s, with two jobs running); on the merged tree `tests/e2e/colourblind.spec.ts` (6) and
  `type.spec.ts`'s menus in both languages: 8 of 8 in 4.2 minutes. Pictures of every zone with and without
  the option in `docs/screenshots/m6/colour-blind/` (8.2 MB, the largest folder; looked at: zone 1 off and
  on).
- Merged 2026-12-20 at about 17:25 UTC: M6-8 (tier 3, the cold open, D302 to D307), back after 69 minutes.
  New Shift and a Second Helping open with an 11 s wordless cold open (9.4 s with reduced motion) made of
  the game's own things and sounds: the order prints on the rail, the red stamp lands, the camera lifts
  about 58 m over the Pass while the counter rolls up to 31,415,926, comes down to the spawn, and the
  tweezers rise into the hand. Any key, click or button skips it and does nothing else; Continue never plays
  it; no tick runs before control. Test pages start at work unless they add `&coldopen` (D306); the
  real-input specs meet it as a player does. The spawn already met ONB-002 (D307); the rail's tickets moved
  in 6 cm to clear the uprights, which shifts every picture of the rail a little. ONB-001 and ONB-002 done.
  `npm run check` on the merge: PASS (11/11 steps, 373 s); on the merged tree the cold-open spec 7/7, the
  colour-blind spec 6/6, toy.lock, smoke 2/2 and the monkey's two new-shift tests all pass (18 tests, 12.4
  min). Pictures in `docs/screenshots/m6/cold-open/` (looked at: the stamp, the whole donut, control). Open:
  the high shots are hazy with the game's own distance fog (the user may want them clearer); Escape skipping
  it under a real pointer lock is written but untested (the shell refuses the lock).
- Started 2026-12-20 at about 17:35 UTC, while M6-18 runs: M6-10 (tier 3, the audio mix: the five volume
  sliders, the -1 dBFS ceiling measured at the output, the voice cap and merging, starting and recovering
  the audio, one-shots only for hand plucks, small variations, and the podcast preset), from efe5c19b. Usage
  at the start, by the estimate anchored on the user's 38%: about 41%. New jobs stop at about 46%; at about
  48% the work stops and the user is asked.
- Merged 2026-12-20 at about 18:05 UTC: M6-18 (tier 4, the diner and the customer at Table 7, D308 to D312),
  back after 109 minutes. The giant customer sits at Table 7, left of the window from the Pass and 1.2 km
  out, as a soft, blurred shape hazed toward the room, with the drip moment's own silo-sized mug and a
  chrome napkin dispenser on the table; first 40 s into a shift and then every 80 to 130 s the customer
  slowly lifts the mug for a sip (never with reduced motion); the mug leaves the table for the drip, and the
  figure fades while its hand takes the plate at the ending. The glaze, the plate and the coffee reflect the
  same room from where they are. The giant's hands are lit as skin under every light (the mauve hand at the
  ending is gone). Contrast where the room meets the glaze is 1 to 7% lower in every view measured; the
  frame costs 1 to 8% more in most views and 18% close to the table. WLD-039, WLD-040 and FIC-001 done. `npm
  run check` on the merge: PASS (11/11 steps, 357 s); on the merged tree look.spec 3/3, moments.spec 3/3,
  the cold open's main test, the colour-blind VER-055 test and the 12 diner screens all pass (the merged
  diner-table and diner-morning are identical to the job's pictures). Pictures in
  `docs/screenshots/m6/diner/` (looked at: morning, closing, the table, the hand before and after). Open:
  the drip's mug still flies in from beyond the drip spot, not from Table 7's side; the Low preset's
  reflections leave the table out; the figure stands out most at lunch.
- Merged 2026-12-20 at about 18:20 UTC: M6-10 (tier 3, the audio mix, D313 to D319), back after 33 minutes.
  The Sound section has five sliders (master, music, effects, ambience, interface), each moving only its own
  bus, and a podcast switch that turns the music off, halves effects and ambience, keeps the cues that carry
  information and silences the rest, changing no stored value. After the limiter a fixed ceiling holds every
  peak under -1 dBFS (the busiest moment, rendered offline through the engine's own graph: -1.90 dBFS out).
  At the cap of 24 voices a sound is folded in or another gives way, none dropped. Frequent sounds wander a
  little in pitch and timing by a table; the crew have one quiet texture and the room a hum on the ambience
  bus. The sound starts on the first click, key or pad button and comes back after the page was hidden.
  AUD-004 to AUD-009 and AUD-014 done. `npm run check` on the merge: PASS (11/11 steps, 394 s; the @check
  browser tests now 10); on the merged tree audio.spec 8/8, jukebox.spec 6/6, the menus' type checks in both
  languages and the colour-blind settings test pass (17 tests, 8.9 min). Open: the first bar still waits 4
  to 8 s where frames are slow; the new levels are not yet heard by a person (the demo carries a late-game
  minute with the preset off and on).
- Demo 2026-12-20 at about 18:30 UTC, after M6-18 (tier 4) with the rest of wave 4 and M6-10: the preview
  page updated to version 1797791032-a9ca (the cold open on New Shift, the diner and Table 7, colour-blind
  mode, the five sliders and the podcast switch; booted clean with no hooks and no errors, and the cold open
  seen playing in it). Sent: the cold open as a silent video, the diner at the table and at closing, the
  giant's hand before and after, the colour-blind patterns up close, and one late-game minute with the
  podcast preset off and on. Asked: the user's opinion, their weekly usage, whether calling a gust from the
  Glazier's seat feels easy (TOOL-016, still open), whether the cold open's high view should be clearer, and
  whether the reticle's name tag should show only in colour-blind mode (D299). Usage by the estimate
  anchored on the user's 38%: about 42.6%. No job runs while the answer is awaited.
- The user's answer to the wave 4 demo (2026-12-20, about 18:40 UTC): "Looks good continue". Taken as
  approval of the update as it is: the cold open's hazy high view and the reticle's name tag in every mode
  (D299) stay; TOOL-016 (a gust from the Glazier's seat) stays open until a person has tried it. The smaller
  questions and the usage figure were not answered.
- Started 2026-12-20 at about 18:50 UTC: M6-23 (tier 4, the comfort controls: every option on the settings
  screen from the first minute, full rebinding with conflict warnings and reset, Steady Hands' slow pan at
  the edge, aim smoothing only when asked, screen shake, fullscreen, the on-screen shift clock, and a test
  for each option it touches), from 51891f3f, alone: M6-12 (Turkish) waits for it so that its read-through
  covers the new settings text. Usage at the start, by the estimate anchored on the user's 38%: about 42.8%.
  New jobs stop at about 46%; at about 48% the work stops and the user is asked. The demo follows M6-23's
  merge.
- Merged 2026-12-20 at about 20:25 UTC: M6-23 (tier 4, the comfort controls, D321 to D331), back after 78
  minutes. The settings have two tabs: Options, grouped as the brief groups them (hands, stomach, eyes,
  attention, sound, graphics) with the missing rows added (aim smoothing, screen shake, reduce flashing, the
  shift clock, full screen, the performance overlay), and Controls, where every action can be rebound on the
  keyboard and mouse and on the pad, with a notice that names a conflict and offers Swap, Keep both or
  Cancel, and Default and Reset all. Keys are physical and labelled as the player's layout prints them.
  Steady Hands takes the reticle to near the edge and pans slowly past it; at the merge its release glide
  was capped at about 69 degrees a second (the job's could swing at about 270). Aim smoothing exists and is
  off; the speed limiter also holds the Glazier's top speed; every view shake passes through one place; the
  shift clock shows at the bottom centre when switched on. CMF-002 to CMF-009, CMF-012 to CMF-016, CMF-020,
  CMF-039 to CMF-042 and CMF-045 done; CMF-001 stays doing until M6-14 has a test for every option. `npm run
  check` on the merge: PASS (11/11 steps, 373 s; 11 @check browser tests). On the merged tree comfort.spec
  and comfort.lock.spec pass, 22 of 22 (10.1 min; the Steady Hands test with the capped glide included).
  Pictures in `docs/screenshots/m6/comfort/` (looked at: the Controls page, a conflict, the Turkish hands
  group, Steady Hands at the edge).
- Started 2026-12-20 at about 20:25 UTC, straight after M6-23's merge (D320): M6-12 (tier 3, Turkish
  complete and natural: every Turkish string read through against its English in the same deadpan voice, one
  word for each term, the Sade Olsun pair checked on screen, the length limits held by a test in both
  languages, no text joined from fragments, the mouse key names from the string table), from 1328bbb7. Usage
  at the start, by the estimate anchored on the user's 38%: about 44.6%. The demo of M6-23 goes to the user
  while it runs.
- Demo 2026-12-20 at about 20:30 UTC, after M6-23 (tier 4): the preview page updated to version
  1797798346-e36f (the settings' two tabs, rebinding, Steady Hands' edge and pan, the shift clock; booted
  clean with no hooks, no failed requests, and the Controls tab opened in it with no errors). Sent: the
  Controls tab, a conflict notice, the Turkish hands group, Steady Hands at the edge with the centre dot,
  and the shift clock. Asked: the user's opinion and their weekly usage figure; the work does not wait for
  the answer (D320). By the estimate the usage is about 44.7%; with M6-12 it should end near 46%, where no
  new job starts unless the user's own figure is lower.
- The user's answer to the comfort controls demo (2026-12-20, about 20:35 UTC): "Looks good". Taken as
  approval of M6-23 as merged, the capped Steady Hands glide (D326) included. No usage figure was given, so
  the estimate stands (about 44.8%): M6-12 runs on, and after it no new job starts past about 46% unless the
  user's own figure is lower.
- Merged 2026-12-20 at about 21:45 UTC: M6-12 (tier 3, Turkish complete and natural, D332 to D338), back
  after 50 minutes. The Turkish was read through against the English: one register (the polite "siz";
  buttons and prompts in the bare stem; the handbook in the impersonal passive), one word for each thing (a
  glossary at the head of `src/content/strings/tr.ts`; the receipt is now "makbuz" and the Time Clock "Kart
  Saati"), and the jokes that rest on English made again in Turkish rather than carried across. The mouse
  buttons are "Sol tık", "Orta tık", "Sağ tık" and "Tekerlek" everywhere, the map's hints included, and a
  key cap takes the verb directly ("{key} basın"). No player-facing text is joined from fragments any more;
  `tests/content/fragments.test.ts` keeps it so. The brief's length limits (names 22 characters,
  descriptions 120, flavour and other one-line texts 64) are held in both languages by
  `tests/content/strings.test.ts`. Lettering in the world no longer shrinks to fit: each place has one size
  and a string that does not fit is shortened, measured with the bundled fonts by
  `tests/content/signfit.test.ts`. Seen in English too: the rail ticket shows its tip's amount without the
  word "tip", every typed line on a check is one size (15 px on the rail), and the stamp stays at its size.
  `tests/e2e/turkish.spec.ts` opens every card screen in both languages: whole, the same text sizes, no
  English left. At the merge a test was added that holds the Sade Olsun pair to the brief's words. LOC-001
  to LOC-004 and LOC-009 to LOC-011 done. `npm run check` on the merge: PASS (11/11 steps, 364 s). On the
  merged tree the cold open, ending, map, tickets, Turkish and type browser tests pass, 23 of 23 with the
  three picture-only tests skipped (21.4 min). Pictures in `docs/screenshots/m6/turkish/` (looked at: the
  Supply Locker's hands page, the cold open's stamp, the last ticket). No native speaker has read the jokes
  yet.
- Stopped 2026-12-20 at about 21:45 UTC, after M6-12's merge: by the estimate anchored on the user's 38%,
  the weekly usage is about 46%, where no new job starts (D194). The preview page updated to version
  1797803123-c570 (booted clean with no hooks and no failed requests; a browser set to Turkish opens it in
  Turkish). Sent to the user: three Turkish pictures for a native read. Asked: their weekly usage figure,
  and whether to go on. Next when the work goes on, in order: M6-14 (a settings test for every comfort
  option), M6-9 (the heads-up layout), M6-7, M6-15 and M6-16 (tier 3); M6-19, M6-20, M6-21 and M6-24 (tier
  4); then M6-25, the M6 exit with a demo.
- The user's answer (2026-12-20, about 21:50 UTC): "You can continue automaticly to other jobs without
  asking me", then "No there is no usage limit anymore" (D339). The work goes on with no usage limit and no
  asking, two jobs at a time in two streams (D340). Started at about 22:05 UTC, both from 0ff46538: M6-9
  (tier 3, the heads-up layout at 1280 x 800, scaling, small and ultrawide windows, text scale 80 to 150%,
  minimum text sizes) and M6-7 (tier 3, the zone outlines judged and the frosting's colour boundary softened
  in the shader, with the world generation left as it is).
- Merged 2026-12-20 at about 23:05 UTC: M6-7 (tier 3, the zone outlines, D341 to D344), back after 50
  minutes. The outlines were already organic at map scale (D10's warp); at tile scale clean ground showed
  straight edges and right-angle corners. The frosting's colour and the cleaned glaze's tint now run across
  a zone boundary over about 2 m, along a noise-warped line, from a zone field blurred once per world; where
  sprinkles remain the blend is capped per zone so that every piece keeps its contrast, so covered ground
  keeps a step at the 2/3, 3/4 and 6/7 boundaries until it is finished. The simulation, the world
  generation, every save and the map are unchanged; the frame was no slower at either preset. WLD-021 done.
  `npm run check` on the merge: PASS (11/11 steps, 391 s). The job's own runs, on code identical to the
  merged tree: the new `tests/rules/zoneblend.test.ts` and `look.test.ts`, 21 passed; `look.spec`,
  `colourblind.spec` and `honesty.spec`, 10 passed; 17 `screens.spec` entries; the new `zones.spec` (14
  pictures, about 2.5 minutes in verify). Pictures in `docs/screenshots/m6/zones/` (looked at: the 6/7
  boundary and zone 8's cleaned ground, before and after).
- Started 2026-12-20 at about 23:10 UTC, straight after M6-7's merge: M6-19 (tier 4, the near and far field
  agree: no ring at the field radius, true far colours, no ground that looks clean from afar), the world
  stream's next job (D340). M6-9 (the layout) runs on beside it. A demo follows M6-19's merge.
- Merged 2026-12-21 at about 00:50 UTC: M6-9 (tier 3, the heads-up layout, D345 to D350), back after about
  two hours and a half. The heads-up display is a grid in rem: a column 16.5 rem wide at each side and a
  centre. The right column stacks the wages with the stars, what is owed (now a slip of its own), the rate
  panel, the performance lines, and a plaque's card and a find's tag in the order they came, so nothing is
  placed by measured shoves any more; where the column would reach the pouch while a card is up, the debt,
  the panel and the performance lines step aside. On a window wider than 16:9 the corners keep to a centred
  16:9 area while the view fills the window. Body text is defined (D347) and is 16 px everywhere at 100%;
  narrow and short are measured in rem by container queries, so a large text size reflows the display and
  the screens as a small window does: in a short display a milestone's banner prints in the rail's place for
  its moment, the hint takes the compass's place and the tickets after the first fold to their heads. The
  fan's two hints are shorter. The layout check's 12 px floor follows a text size under 100% (D349). UI-016
  and CMF-030 to CMF-033 done; UI-004's 'largest' half is checked at every size. `npm run check` on the
  merge: PASS (11/11 steps, 439 s), with the production build's no-hooks test, which the job could not run
  on its own ports. The job's own runs, on the same interface code: the new `hudlayout.spec` (15) and
  `textsize.spec` (14), `layout.spec`, 22 `screens.spec` entries, `comfort.spec`'s settings tests,
  `turkish.spec`'s LOC tests and the tests of the plaques, finds, milestones, the lunch rush and the fan,
  all passed. Pictures in `docs/screenshots/m6/layout/` (looked at: the display at 1280 x 800, at 150% in
  1280 x 720 with a banner, and at 3440 x 1440). The short display's choices (folded tickets, the banner
  over the rail) go to the user with the next demo.
- Started 2026-12-21 at about 00:55 UTC, straight after M6-9's merge: M6-14 (tier 3, a settings test for
  every comfort option, and the fault of a card or hint that kept its language when the language changed),
  the interface stream's next job (D340). M6-19 (the near and far field) runs on beside it. On the merged
  tree the layout job's browser tests passed again: `hudlayout.spec`, `textsize.spec`, `layout.spec`,
  `turkish.spec` and the two plaque tests of `seconds.spec`, 37 passed with the two picture-only tests
  skipped (19.0 min).
- Merged 2026-12-21 at about 02:45 UTC: M6-14 (tier 3, a settings test for every comfort option, D351 to
  D356). Every setting now names the browser tests that show it working, in a content test that fails when a
  setting, a row or a named test goes missing (`tests/content/settingstests.test.ts`, D351); nine new tests
  in `comfort.spec` (sprint hold or toggle, pouring on arrival, the Glazier's camera rows, the tube fade,
  reduced motion's confetti and mirror ball, the text size, pausing in the background, payback estimates,
  the graphics rows) and the gust's half of reduce flashing in `fan.spec` (0.5 flashes a second off and on;
  on, about 8% less change a frame; D356). Reduced motion's effects are each shown gone; the game has no
  camera moves in menus (D352). Fixed: words already on screen (the hint line and the hints waiting to come
  back, the banner, the stat flash, the money pop, a find's tag, a plaque's card) now follow a change of
  language at once (D353; `tests/e2e/language.spec.ts`, which fails with the fix taken out), and confetti
  that has landed stays down when reduced motion is turned off again (D354). VER-047 to VER-054 and CMF-001,
  CMF-019, CMF-021, CMF-023, CMF-024 and CMF-026 done. `npm run check` on the merge: PASS (11/11 steps, 434
  s). The job's own runs, on the same code: `comfort.spec` 30 of 30 (7.5 min), the 29 tests the inventory
  names in 13 other specs 29 of 29 (15.8 min), `language`, `turkish` and `candy` 8 passed with 2 picture
  tests skipped, `fan.spec` 3 of 3 (8.3 min), five more specs that use the display 19 passed, vitest 707
  passed. Pictures of the tube ride and the fade in `docs/screenshots/m6/settings/` (looked at).
- Started 2026-12-21 at about 02:50 UTC, straight after M6-14's merge: M6-20 (tier 4, the interface made of
  diner things: the counter as a mechanical counter, enamel key-tag buttons everywhere, the thermal sales
  slip for a pour's pay, the motion timings, the generic looks avoided), the interface stream's next job
  (D340). M6-19 (the near and far field) runs on beside it. On the merged tree M6-14's browser tests passed
  again: `language`, `comfort`, `turkish`, `candy`, `fan` and `pause`, 44 passed with the two picture-only
  tests skipped (20.7 min).
- Merged 2026-12-21 at about 04:55 UTC: M6-20 (tier 4, the interface made of diner things, D357 to D361),
  back after about two hours and twenty minutes. The sprinkle counter is a mechanical counter: eight shaded
  drums seen through a chocolate window set in a chrome plate, the same size and face as before (D357).
  Every button on every screen is an enamel key tag drawn by one rule, sized in rem: 10 px corners, a 3 px
  outline and a hard 4 px shadow at the design size; it moves 1 px under the pointer and 3 px into its
  shadow when pressed, a chosen tab is held in, and a focus the pad moves is ringed (D358). A pour's pay and
  a hopper's unload print a thermal sales slip over the pouch (how many sprinkles, the price of one, the
  total, and the credit's share in words), merged while pours come quickly, in both languages (D359). Every
  transition and animation in the interface is in a register that a test holds to the brief's timings; the
  tube ride's rings no longer loop forever (D360). The generic looks are checked in the stylesheets and on
  every element of every screen; the Lost & Found pills were the one fix (D361). UI-004, UI-005, UI-008,
  UI-009, UI-013 and UI-014 done. `npm run check` on the merge: PASS (11/11 steps, 435 s). The job's own
  runs, on its final source: the new `diner.spec` 7 of 7, `textsize` 14 of 14 and `layout` 2 of 2 (13.4 min
  together), `hudlayout` 15 of 15 (6.6 min), `turkish` 4 passed with 2 picture tests skipped, vitest 721
  passed; `away`, `comfort`, `ending`, `language`, `money` and `tickets` passed before its last change,
  which touched only the map's busbot rows. Pictures in `docs/screenshots/m6/diner/interface/` (looked at:
  the counter before and after, the display at its fullest, the slip in Turkish, the catalog, a tag at rest,
  hovered and pressed).
- Started 2026-12-21 at about 05:00 UTC, straight after M6-20's merge: M6-24 (tier 4, complete gamepad play:
  every menu, the catalog, the map and placement on the pad, glyphs that follow the device last used, the
  stub pad and the opening played on it), the interface stream's next job (D340). M6-19 (the near and far
  field) runs on beside it. M6-20's browser tests, and the specs it did not run (`screens`, `map`,
  `coldopen`, `moments`), run on the merged tree at the same time. On the merged tree: 204 passed and 1
  skipped (the cold open's pictures, taken only on request) in 1.2 hours: `diner`, `map`,
  `coldopen`, `moments`, `hudlayout`, `money` and every screen of `screens`.
- Merged 2026-12-21 at about 05:15 UTC: M6-19 (tier 4, the near and far field agree, D362 to D370), started
  2026-12-20 at about 23:10 UTC. The far field is drawn from a texture of every cell's pieces, filled from
  the grid with the simulation's own choice of each piece's colour, so from any distance it shows the
  colours the grid holds there; the honesty check compares every cell's far colour with the grid, on the CPU
  and read back from the GPU (D362). The near field hands over to the frosting piece by piece in a band at
  the edge of its reach, so the ring is gone (D363); far pieces are lit as they are seen and cover what
  their models hide (D364, D365); LOD 1 and 2 shade like LOD 0 (D366); without a post pass the far mix is
  made in display space (D367); ground with a few pieces left reads as worked glaze, never as clean (D368);
  High's reach is 15 m, inside the instance budget (D369); the field tests' bounds come from measurement
  (D370). In review the far colour's choice of variant was changed to call the simulation's own functions
  instead of a copy of them, so the honesty check's truth cannot drift from the near field. ART-011 and
  VER-067 done; VER-055's evidence updated. `npm run check` on the merge: PASS (11/11 steps, 694 s), run in
  a separate worktree on its own ports while M6-20's merged-tree tests ran. The job's own runs on its final
  source: the new `field.spec` 9 of 9 (17.5 min), `colourblind`, `honesty` and `look` 10 passed, `zones` and
  the far screens 10 passed, vitest 82 passed in the files it ran. Costs: the frosting about 10% more in
  software rendering, the test preset about twice the instances, and a whole fill of the pieces texture 0.33
  to 0.42 s. Pictures in `docs/screenshots/m6/field/` (looked at: the ring standing before and after, sparse
  ground at 20 m before and after, thinned against cleaned ground at 10, 20 and 40 m). Two open problems are
  solved (the ring, the muted far colour) and a stale one removed (the flat backdrop: the diner room has
  been drawn since M6-17 and M6-18).
- Started 2026-12-21 at about 05:20 UTC, straight after M6-19's merge: M6-21 (tier 4, the full feedback
  table: a sight and a sound for every event, caps that merge, the shake tiers, no full-screen flashes), the
  world stream's next job (D340). M6-24 (complete gamepad play) runs on beside it. On the merged tree
  M6-19's browser tests (`field`, `colourblind`, `honesty`, `look`, `zones` and the far screens) passed but
  one: 36 passed and 1 skipped (the field's pictures, taken only on request) in 22 minutes. The one that
  failed was the colour-blind test, whose painted palette read 1.94 against its band of 2, because the
  heads-up display covers 41% of the rows it averages since M6-9 and M6-20. The test now hides the display
  for its pictures (D371), and its six tests pass: the palette 3.3 up close and 2.8 painted, the patterns
  4.8 and 9.8.
- Merged 2026-12-21 at about 07:25 UTC: M6-24 (tier 4, complete gamepad play, D372 to D381), started at
  about 05:00 UTC. Every screen is worked from the pad: the d-pad or the left stick moves a ringed focus in
  reading order, A presses, B goes back one step (straight back to work from a screen opened over play), X
  is the screen's second action, and left and right step a slider or a choice (D372); the bumpers turn tabs
  and pages (D373). On the map the left stick moves the cursor and the right stick reads the panel; placing
  on the glaze, A sets the thing down and B puts it away (D374). Every prompt, footer and hint names the
  pad's button while the pad is the device used last, drawn as the game's own caps, and goes back to the key
  at the next key press or click; a drifting stick or a resting trigger never switches the device (D375).
  The pad cannot open the browser's file window, and Import says so (D376); a player on the pad alone is
  told on the title why there is no sound yet (D377). One stub pad serves every test, and the opening is
  played on it with the same checks as the keyboard and mouse: five minutes in `npm run check` (within 3.3%,
  8.9% and 8.3% of the headless reference at minute 5), fifteen in the full suite (every gap within 11.8%)
  (D378). On the pad the focus is never lost and every list is read to its last line (D379), and the pad
  needs no pointer (D380). The ticket test that plays the tutorial frame by frame now sets its own
  eight-minute limit: it takes 3.8 minutes alone, before this job as after it (D381). CMF-010, CMF-011,
  TECH-015, TECH-039, VER-033, UI-018 and MS-008 done. `npm run check` on the merge: PASS (11/11 steps, 638
  s). The job's own runs on its final source: the new `gamepad.spec` 11 of 11, the pad's opening 5 minutes
  (1.6 min) and 15 minutes (4.3 min), `opening.lock` @check, 60 of 62 of the specs it touched (the ticket
  test timed out at 4 minutes, now D381; `handbook`'s issued-page test failed once beside a second worker),
  vitest 721 passed. Pictures in `docs/screenshots/m6/gamepad/` (looked at: the catalog's focus on the pad,
  the map on the pad, placing on the pad).
- Started 2026-12-21 at about 07:30 UTC, straight after M6-24's merge: M6-15 (tier 3, the screenshot matrix:
  six window sizes, English, Turkish and a pseudo-locale, with the overflow, overlap, off-screen and
  text-size checks), the interface stream's last job before the M6 exit (D340). M6-21 (the full feedback
  table) runs on beside it. M6-24's browser tests and `smoke` ran on the merged tree at the same time
  (`screens` is left to M6-15, whose matrix runs it): 97 passed, 6 failed and 2 skipped in 1.3 hours beside
  the two jobs' browser tests, the six failures the load's and not the game's (D382, below).
- Committed 2026-12-21 at about 09:35 UTC: tests wait in the game's time, not the machine's (D382). Beside
  the two jobs' browser tests a drawn frame took about 1.5 s (the load average 6 to 7 on four cores), and
  six of M6-24's merged-tree tests failed on that alone; run again with one worker, five failed the same
  way. The handbook's two issued-page tests polled for their hint for 20 s of real time, which held three
  seconds of display time where the hint comes at the sixth: they now take up to 20 s of display time inside
  the page. Two of the four monkey tests that ask for more than two Escape checks made only two in their 75
  s: the monkey now goes on until it has made three. The pause test, which runs the world in real time with
  every frame drawn, ran out of its four minutes at its last click: it now sets eight minutes for itself, as
  the ticket test does (D381). The perks milestones test ran out of its four minutes once and passed on the
  re-run; it is left while M6-21 works on what it checks. Under the same load afterwards: the handbook spec
  3 of 3, both failing monkey tests (80 actions and 5 checks; 53 and 3 under the real pointer lock) and the
  pause test (3.9 minutes) pass. `npm run check`: PASS (11/11 steps, 936 s).
- Merged 2026-12-21 at about 10:40 UTC: M6-15 (tier 3, the screenshot matrix, D383 to D390), started at
  about 07:30 UTC: the interface stream's last job (D340). Every screen is every cell of
  `tests/e2e/matrixcells.ts`, which a content test holds against the code (every interface class that draws,
  every screen, overlay, settings tab and fixture); the fixture moments are the seven fixtures (D383). Six
  window sizes in English, Turkish and the pseudo-locale, 30 cells with the keyboard and mouse and 19 again
  with the pad: 882 pictures, all clean of overflow, cut or off-screen text, text under the floor, two
  controls that meet (the new overlap check in `layoutProblems`, D384) and, with the pad, a focus out of
  view (D386, D387). The pseudo-locale judges the page; its lettering in the world is looked at only, and
  its padding is words of at most 10 letters (D385). Kept in `docs/screenshots/m6/matrix/`: 18 contact
  sheets, every cell at 1280 x 800 in English and Turkish (and in English with the pad), and the display at
  its fullest at the five other sizes, 21 MB with a README (D388); the matrix runs in `npm run verify` (14
  minutes on two workers), its inventory test in the check (D389). What it found and fixed (D390): the hint
  line met a milestone's banner after the window, text size or language changed (the banner is measured
  again now); the money pop hung over the stars in a narrow display (placed under them now); the pad could
  press a control it had scrolled out of view (never now: A first brings it back, D387; the merge adds that
  a control taller than its room counts as in view while any of it shows); `openAway` failed after a screen
  over the break card. VER-037, VER-038, VER-040 and DEL-012 done; CMF-031's evidence adds the matrix. `npm
  run check` on the merge: PASS (11/11 steps, 621 s). The job's own runs: the matrix 23 of 23 tests in 14.1
  minutes (882 cells, no problem), `textsize` 14, `hudlayout` 15, `layout` and `padfocus` 5, `turkish` and
  `language` 6, part of `screens` 18, `gamepad`, `money` and `zones` 27, the content tests 113, all passed.
  Looked at: the pseudo-locale's contact sheet at 1280 x 720, the Supply Locker in Turkish and the display
  at its fullest with a banner at 1280 x 720. On the merged tree, beside two jobs' work (`matrix`,
  `padfocus`, `gamepad`, `screens` and `layout` on two workers, 10:30 to 12:02 UTC): 207 of 207 passed in
  1.5 hours.
- Merged 2026-12-21 at about 12:20 UTC: M7-2 (tier 2, away progress against a clock set a year either way,
  D392 to D394), started at about 10:45 UTC in the slot the interface stream left, beside M6-21 (D391: M7
  jobs that keep to none of the world stream's files take that slot until M6-16 is merged, M7-2 and then
  M7-9; M6-25's verify then runs alone). Both measurements of an absence (the page hidden and shown again, a
  saved shift opened again) already gave no time for a clock set back and the cap for one set ahead; they
  are now tested a year either way, in the rules and through the page with Playwright's page clock, the
  receipt's ants number for number what Node credits the same shift. What was wrong was the order: Continue
  opened the slot with the newest stamp, and a slot's copies at the same tick were told apart by their
  stamps, so a shift saved after the clock went back lost to an older one. A save now carries an order that
  follows the clock forward and never goes back with it (D392); saves without one load as before (D393); a
  time card prints a stamp in the future as it was made, and a stamp past what a date can hold, which made
  the title fail to draw, prints nothing and earns no time away (D394). `tests/e2e/saves.spec.ts`'s
  storage-off test had failed since M6-24's merge, its locator meeting the title's new sound note too: it
  now names the note it means. TECH-020 and VER-062 done; PACE-049 and TECH-046 hold. `npm run check` on the
  merge: PASS (11/11 steps, 774 s). The job's own runs: the rules (621 tests; the 8 new clock tests fail 5
  of 8 with the old order and date guard put back), `away.spec.ts` 6 of 6 (5.3 minutes), the storage-off
  test alone, all passed; neither new browser test is in the check (1.4 minutes and about half a minute). On
  the merged tree (767067cc), beside two jobs' work: `away.spec.ts` and `saves.spec.ts`, 21 of 21 passed in
  8.4 minutes.
- Merged 2026-12-21 at about 13:45 UTC: M7-9 (tier 3, save migrations from every earlier schema, D403 to
  D411), started at about 11:45 UTC in the second slot (D391). Saves written by the last build of every
  earlier format and schema with that build's own code (format 1, schemas 2 to 10: 31 saves, their IndexedDB
  records and export files, kept under `tests/fixtures/saves/`, D410) all open in this build, every check
  passing and the same bytes saved, loaded and saved again; none is refused. Where a save holds what this
  build no longer has, it is brought forward honestly, for older saves only: a level that no longer exists
  is capped and paid back at its schema's last price, into the fund when it is open (D404); perks that cost
  more than the stars earned are put back, dearest first (D405); a schema 4 save's tickets are found again
  by id (D406); a save of today's schema that does not add up is still refused (D408). An intact earlier
  save that still cannot be opened is called older, not damaged, in both languages, with its backup offered
  and storage unchanged; Import says the same (D407). The world generated at all 69 commits that touched the
  rules or tables since M1 is the same for six seeds, so the version numbers are right;
  `tests/rules/worldpin.test.ts` now pins it beside them (D409). Settings stored by six earlier builds load
  with every value kept but the gone `tiltShift` (D411). SAVE-003, SAVE-004, SAVE-005 and SAVE-007 hold with
  the new evidence; MS-021's migrations part done. `npm run check` on the merge: PASS (11/11 steps, 698 s).
  The job's own runs: `oldsaves.test.ts` 22, `oldsettings.test.ts` 7, `worldpin.test.ts` 1 (and it fails in
  each of its three wrong cases), the rules 651, the content tests 113, `oldsaves.spec.ts` 14 of 14 (5.1
  minutes on one worker), all passed. Left for later: the player is not told what was paid back or put back,
  and such a save's card still says Damaged (M7-13). On the merged tree (9da6a597, with M6-21's merge),
  beside two jobs' work: M6-21's and M7-9's specs (`juice`, `comfort`, `candy`, `diner`, `fan`, `field`,
  `finds`, `honesty`, `hudlayout`, `money`, `perks`, `toy.lock`, `tickets`, `oldsaves`, `saves`, `away`,
  `matrix`), 146 of 146 passed in 1.8 hours, `tickets.spec.ts`' tutorial test among them (one skipped: the
  field's screenshot frames, made only when asked).
- Merged 2026-12-21 at about 18:00 UTC: M6-16 (tier 3, the sound checks: every row of the feedback table
  fired and recorded, sight and sound, D423 to D428), started at about 13:29 UTC, the world stream's last
  job before M6-25. Every row now names its sights (`seen`, from a table of 64), and the presentation
  records each where it starts to show (`src/platform/sights.ts`, test builds only, D423).
  `tests/e2e/feedback.spec.ts` fires all 62 rows through 56 cases, the crew, the moments and the end played
  with real keys and the mouse, and checks that each row's sights and sounds fire as it says; a row with no
  case fails its coverage test in the check (D424). Its late-game window (the 4-hour fixture, the crew, a
  415-pop candy chain, the scraper and a gust, sound and sight together) holds every cap it reaches: at most
  12 of 24 voices, none dropped, and no piece cut short in any pool (D425). Five faults found and fixed: a
  gust wrote over pieces still in the air, the player's included, until popping candy's and the gust's
  pieces got pools of their own (D426); a moving colony was heard from its new place, 60 m off at Last Call
  (D428); the bell rung by hand showed nothing, now the hand presses it (D428); a marked find showed
  nothing, now its pin shows on the map, and the `ticketBack` row said what the rules do not (D427).
  VER-044, JUICE-003 done; VER-045 doing, five caps left (M6-16b); JUICE-015 with new evidence. `npm run
  check` on the merge: PASS (11/11 steps, 629 s). The job's own runs (on M6-21's merge): `feedback.spec.ts`
  7 of 7 in 7.4 minutes, `juice.spec.ts` 15 of 15 in 55 minutes, `fan`, `candy`, `ending`, `audio`, `map`,
  `tickets`, `perkview`, `coldopen` and `moments` all passed; the sound and content tests 182, the rules 625
  (30 find seeds); the colony's new sound test failed without its fix. Looked at: the vac's skid
  (`docs/screenshots/m6/juice/vac-skid-1280x800.jpg`, `vac-skid-strip.jpg`), small at that size; the figures
  are the evidence.
- Started 2026-12-21 at about 18:05 UTC: M6-16b (tier 2, the five caps M6-16 could not show at late-game
  rates, D425), alone, from M6-16's merge; its final runs of the `feedback`, `juice`, `audio` and `perf`
  specs are also M6-16's on the merged tree. Then M6-25 (D391).
- Started 2026-12-21 at about 18:10 UTC: M6-25a (tier 2, the M6 exit's ledger sweep, read only: the open
  rows in M6's scope and those whose rest came in M6, with drafts of MS-019's and MS-020's evidence), beside
  M6-16b; it runs no browser tests, so M6-25's verify still runs alone (D391).
- Reported 2026-12-21 at about 18:45 UTC: M6-25a, the M6 exit's ledger sweep. Each of its 36 proposals was
  checked (the 47 tests it names exist under the names it gives) and 34 applied; MS-019's and MS-020's wait
  for M6-25's verify. Done now (19): GLO-003, WLD-003 (the edge picture committed,
  `docs/screenshots/m6/art/edge-1280x800.jpg`, opened), WLD-007, WLD-017, WLD-030, LOOP-016, TECH-042,
  ART-001, UI-001, CTX-029, PIL-008, FIC-006, WLD-025, LOOP-002, LOOP-018, TOOL-007, ECO-019, VER-021,
  VER-064. MS-003 doing: feel came from M1, but seven sights were first drawn in M6 (D429). Kept open with
  their evidence brought up to date, each naming the job that takes the rest: TOOL-016, PACE-050, CMF-027,
  CMF-038, CTX-027, GLO-001, ECO-020, ECO-021, VER-060, VER-066, DEL-021, FIC-004, PIL-006, CTX-010
  (TECH-059 as it was). Three faults found, for M6-25b before the exit: on the compass an inlet and a
  suction post are the same circle, told apart by colour alone (CMF-027); two achievement lines write "gold
  star" in lower case (GLO-001); a busbot that finishes its block with no planner is heard everywhere but
  seen only where it is in view, or later on the map (CMF-038, proposed done, kept open for it). Three tests
  found missing are M7-15's (ECO-020, ECO-021, PACE-050).
- Started 2026-12-21 at about 19:00 UTC: M6-25b (tier 2, the three faults the sweep found: the compass's
  post mark, "Gold Star", a busbot done out of view), from 6c1428a0, beside M6-16b (D340): the two share
  only the `botDone` row of `src/content/feedback.ts`, and M6-25b holds its browser tests until M6-16b's
  runs are over. Then M6-25 alone (D391).
- Merged 2026-12-21 at about 20:45 UTC: M6-16b (tier 2, the last caps at late-game rates, D430 to D433),
  started at about 18:05 UTC. Three of the five caps broke and are fixed, each with a test that fails
  without its fix: confetti from zones finished close together was written over and lost (100 papers cut
  short, 80 never thrown) and is now one fall of at most 240 papers, none written over (D430); a merged
  gloss wipe spanned 34 tiles or was dropped, and now spans at most 6 each way and waits for a slot instead
  (D431); a pour begun and ended in one tick (Instant Deposit) was never heard, and its rattle and tally now
  run on for 0.6 s before the register (D432). The inlets' 8 counters and the stars' pop held, and are now
  shown in two staged cases (D433). VER-045 done; JUICE-015 and VER-044 with new evidence. `npm run check`
  on the merge: PASS (11/11 steps, 800 s). The job's own runs, which are also M6-16's on the merged tree,
  each passed the first time: `feedback.spec.ts` 9 of 9 in 8.5 minutes, `juice.spec.ts` 15 of 15 in 61
  minutes, `audio.spec.ts` 8 of 8, `perf.spec.ts` 5 of 5; the rules 669 (30 find seeds; the new
  `tests/rules/wipes.test.ts` 3), the sound 67, the content 130. Found on the way, for M7-16: after an inlet
  is picked up, the counters of the inlets after it show their neighbours' last totals until their next run.
- Merged 2026-12-21 at about 22:00 UTC: M6-25b (tier 2, the three faults the M6 exit's sweep found, D434 and
  D435), started at about 19:00 UTC beside M6-16b and rebased onto its merge for its final runs. On the
  compass strip an inlet is an aqua disc with a dark dot and a suction post a cherry disc with a pale bar
  (the map's glyphs), and a ticket's square has its cherry rule across it where the Pass's is plain: apart
  by shape and lightness with each kind of colour blindness simulated and in grey
  (`docs/screenshots/m6/colour-blind/compass-*`, opened; D434). A busbot done with its block is said on the
  hint line wherever the player is, in both languages, busbots done together in one line (D435), and a
  content test fails any feedback row heard with nothing seen. Two achievement lines write Gold Star with
  capitals. CMF-027 and CMF-038 done; GLO-001 doing (the read against the glossary is M7-14's). `npm run
  check` on the merge: PASS (11/11 steps, 833 s). The job's runs on the rebased tree passed: the rules 680
  (30 find seeds; the new `tests/rules/botline.test.ts` 11), the content 131, the sound 67; on one worker
  `feedback.spec.ts` 9 of 9 (twice: before and after the ticket's rule, with no failure), `hudlayout` 15 of
  15, `colourblind` 6 of 6, two comfort tests and a Turkish one.
- The M6 exit's first `npm run verify`, alone, on main at a590e84f from 2026-12-21 at 21:55 to 2026-12-22 at
  02:45 UTC: 12 of 13 steps passed in 17,406 s. The rules with 1,000 find seeds (716 tests), the content
  (131), the model players (93), the policy matrix (157 runs to the bell in 965 s, every gated band met on
  every seed; its report the committed one but for run times, so the committed report stands, as at D261),
  the sound (67), random actions to the bell three times, the budgets in Node (8) and in the browser (1, in
  2.2 minutes) all passed. The browser step ran 459 tests on two workers in 4.3 hours: 452 passed, 4
  picture-making tests were skipped, as they are unless asked for, and 3 failed. Two late-shift tests ran
  out of their four minutes side by side (the ending's and the Fan Remote's first) and now draw one frame in
  ten in their long waits (D436; run again, 2.2 minutes and 51 s); the jukebox's Turkish walk-up read the
  voices before the band's was given back and now waits for it (D437); 18 tests that used over 60% of their
  limit now set about twice their time (D438). Four of the run's matrix pictures were opened (the Turkish
  catalog at 1280 x 800, the pseudo-locale map at 3440 x 1440 on the pad, Last Call at 1280 x 720, the
  Turkish controls at 1366 x 768): clean. `npm run check` on the fixes: PASS (11/11 steps, 778 s). The
  verify runs again, alone, on this commit; the exit's record and its demo follow it.
- The M6 exit's second `npm run verify`, alone on cd33863d from 03:08 UTC on 2026-12-22, was stopped at
  04:04 when the machine it ran on restarted, 73 browser tests in. Before that the rules (716 tests), the
  content (131), the model players (93), the policy matrix (the committed report again, figure for figure;
  its files were put back as committed), the sound (67), random actions to the bell and the budgets in Node
  (8) had passed, and one more browser test had failed: the reduced-motion party test read the title's
  camera before the page had drawn its first frame. It is fixed in the test (D439): it passed six times of
  six on two workers, 1.9 to 2.1 minutes each. `npm run check` on the fix: PASS (11/11 steps, 775 s). The
  verify runs again, alone, on this commit; the exit's record and its demo follow it.
- The M6 exit's third `npm run verify`, alone, on main at feb883da, from 2026-12-22 at 04:32 to 09:45 UTC:
  13 of 13 steps passed in 18,785 s (`docs/VERIFY_REPORT.txt`). The rules with 1,000 find seeds (716 tests,
  5.5 minutes), the content tests (131), the model players (93), the policy matrix (157 runs in 15.7
  minutes, matching the committed balance report figure for figure; only the run times differ), the sound
  checks (67), random actions to the bell three times and the budgets in Node (8) all passed; of the browser
  tests 455 passed and 4 were skipped by design (picture tests that run on request), in 4.7 hours on two
  workers; the autosave budget, alone after them, passed. Matrix cells opened after it: the Turkish house
  rules at 1920 x 1080 on the pad, the pseudo-locale tickets at 1366 x 768, the handbook at 1280 x 720 on
  the pad and the credits at 2560 x 1440. The exit's record is D440; MS-019 and MS-020 are done in the
  ledger. ORIG-007's evidence adds the user's answer of 2026-12-21 to whether the disclosure's sentence on
  where the brief came from is right: "Sentence is right"; it stays as written. VER-022, a content test that
  fails while any row is still planned, had no job: it is M7-17 (tier 1). The exit's demo follows, without
  waiting for the answer (D320); then M7.
- Merged 2026-12-21 at about 15:23 UTC: M7-3 (tier 2, the out-of-scope and originality audit, D412 and
  D413), started at about 13:29 UTC in the second slot (D391). Nothing from elsewhere and nothing sent
  anywhere is now mechanical: `tests/content/offline.test.ts` (8 tests, under a second, in every check)
  finds that the source, the page and the production bundle open no connection and name no address but two
  namespace names, that the build holds only code, styles, the bundled OFL faces and the icons, that each
  font package is OFL-1.1, and that the icon is plain shapes in the game's palette;
  `tests/e2e/offline.spec.ts` (about 3 minutes, in verify) plays the production build through real input for
  about 150 s and sees 24 requests, all GETs of the build's own files while it loaded, none after, no
  socket, no service worker, and the export a `blob:` download of the page's own origin (D412). The name
  check is recorded in `docs/NAMECHECK.md`: 55 searches, the rule, what was kept and why, the set pieces
  beside the nearest games. Four plaques and three lines that borrowed a game's title, a mark or a
  catchphrase are renamed in place, in English only: Order Up is Served at Last, Needle in a Haystack is No
  Complaints, Snap, Crackle is Something Popped, Licensed to Glaze is Licensed Operator, and the lines that
  echoed Mind the gap, Wax on and Shaken, not stirred are new; Hold the Sprinkles and Sade Olsun are kept
  (D413). OOS-001 to OOS-019, TECH-004 and ORIG-001 to ORIG-006 done, ART-005 done, SAVE-014, UI-010 and
  AUD-001 with new evidence. `npm run check` on the merge: PASS (11/11 steps, 928 s). The job's own runs:
  the static test 8 of 8 (and it fails on a planted fetch, an absolute path and a colour outside the
  palette), the browser test three passes in a row (3.0 to 3.3 minutes; it fails on a copy that sends a
  beacon and a fetch after load), `smoke.spec.ts` 2 of 2, the content tests 126. On the merged tree
  (d95c3a03), beside two jobs' work: `offline`, `smoke` and `matrix`, 26 of 26 passed in 18.2 minutes (the
  offline test 3.5 minutes: 24 requests, all while loading, none after; the matrix's screens fit with the
  new names). Left for later: the fonts' licence text did not ship with the build (shipped since M7-4a,
  D418).
- Merged 2026-12-21 at about 16:40 UTC: M7-7 (tier 3, the performance overlay and the run log, D414 to
  D417), started at about 15:25 UTC in the second slot (D391). The overlay (`src/ui/perf.ts`, the backquote
  key or the setting) shows every figure the brief names, over the last 5 s of frames: the frame time's
  median and 95th percentile, frames a second, long frames over 50 ms (in the window and since it was turned
  on), the rules' time a tick and their share of the frame, the frame's script and drawing time, draw calls,
  triangles, live instances, the canvas and the preset; nothing is measured while it is off, and nothing
  grows while it is on (D414). The run log adds unlocks (a handbook page issued, the fund opening),
  milestones and the shift's end at their own ticks (D415), and its CSV starts with a header line and gives
  each minute's sprinkles a second and dollars a minute for each of the Time Clock's rows, time away kept
  apart on its own row, adding up to the totals (D416); it is exported from the Time Clock, and `node
  tools/runlog.ts` reads it out of an exported shift (D417). TECH-025 and TECH-026 done. `npm run check` on
  the merge: PASS (11/11 steps, 669 s). The job's own runs: the rules 663 and `runlog.test.ts` 10, the
  content tests 126, `perf.spec.ts` 5 of 5 (its export test in the check, about 19 s), `hudlayout.spec.ts`
  15 of 15 with the eight-line overlay, the saves run-log test and comfort's overlay test, all passed.
  Looked at: the overlay at 1280 x 800 in English and Turkish (`docs/screenshots/m7/perf/`; in Turkish its
  first two lines wrap only when frames take thousands of milliseconds, as in the headless browser). On the
  merged tree (b3e23f2f), beside two jobs' runs: `perf`, `saves`, `hudlayout`, `matrix`, `textsize`,
  `padfocus`, `gamepad`, `diner` and `comfort`, 122 of 122 passed in 1.1 hours.
- Merged 2026-12-21 at about 17:50 UTC: M7-4a (tier 2, the deliverable documents but KNOWN_ISSUES and the
  final BALANCE, D418 to D422), started at about 16:42 UTC in the second slot (D391). New: the game's README
  (what it is; install, run, build and verify; the 20 rows of controls as the defaults bind them; the
  comfort options; where everything lives), and a root README that points to it; `docs/PLAYTEST.md`, one
  page for a person's first session (seven checks, from the first minute's plucking and each camera mode to
  the frame rate, with how to open the overlay, export the run log and what to send back); `docs/CREDITS.md`
  (every package at its exact version with its licence and use, and the typefaces with their designers,
  D419); `docs/DISCLOSURE.md` (what the AI system made, what it did not, and what a person did, D421); and
  `docs/STORE_PAGE_DRAFT.md` (a hook, a short description, five feature bullets, the model players'
  playtimes said as such, and the comfort features, D420). Every build now carries `licences.txt`, the
  notices and licence texts of three.js, Rolldown and the three typefaces, word for word from their packages
  (D418), which closes the fonts' open problem. The README's controls and map and the credits' packages are
  checked against the code (D422). DEL-002, DEL-006 to DEL-011, TECH-003 and ORIG-007 done. `npm run check`
  on the merge: PASS (11/11 steps, 909 s). The job's own runs: type check and lint, the content tests 130 in
  16 files, a production build whose `licences.txt` equals the source's, and each new test failing on a
  planted mistake. Checked at the merge: the typefaces' designers against Google Fonts' metadata, the store
  page's counts against the tables, and the disclosure's account against the history. Nothing starts in the
  second slot after it: the M7 jobs left share the world stream's files (M7-1, M7-8, M7-10, M7-13) or are
  better run late (M7-5, M7-11, M7-12, LG-10), and M6-25 waits for the slot to be empty (D391).
- Merged 2026-12-21 at about 13:30 UTC: M6-21 (tier 4, the full feedback table, D395 to D402), started at
  about 05:20 UTC. The table is typed content that the renderer, the display and the map read: 62 rows, one
  for every kind of event and two for what is noticed without one, each with what is seen and heard, its
  weight, caps and shake (D395). New on screen: a finished tile's stragglers leap to whoever finished it
  while a gloss wipes across it in 300 ms; the brush's and the scraper's pieces skitter before they lift and
  leave a wet, glossy trail; the pouch tag swells from 80% and turns solid cherry when full, and a press
  then is a dull jab of the tool; each inlet has its own counter whose wheels spin through a pour; a
  purchase's stat flash stacks up to three lines, and the money pop adds up what is paid while it is up; a
  certified zone gets a colour wave, and its outline draws itself on the map; a finished zone gets a gloss
  wipe, confetti and a wipe on the map; a time-of-day step lands with a milestone's ceremony (D402). The
  shake tiers are 2, 4 and 8 px of an 800-line view, as a turn of the camera: measured 1.90, 4.00 and 8.06
  px at 100%, half at 50%, none at 0%; with reduce flashing a tier is one jolt (D396). No full-screen flash
  at the biggest moments, measured on the view's light (D397); the flash meter no longer reads one picture
  change as several swings, a fix to the check (D398); flash measures keep the page's CSS animations on the
  frames' clock (D399). New sights are light, never paint (D400); caps merge into puffs that stand for the
  rest (D401). The merge adds that a new shift clears the map's waiting news, and names `MapFx` (lines and
  light in the map's canvas while a zone's news plays, no text or controls) among the interface classes the
  screenshot matrix need not take, with why: the matrix's inventory test caught it, as D383 means it to.
  JUICE-001, -004, -005, -006, -007, -009, -010, -011, -015, -016 and -017 done; JUICE-003 waits for the
  vac's skid (M6-16). `npm run check` on the merge: PASS (11/11 steps, 645 s). The job's own runs:
  `juice.spec.ts` 14 of 14 (57 minutes; its five flash and map tests again after the meter's fix), `comfort`
  30, `candy` 2, `diner` 7, `fan` 3, `field` 10, `finds` 2, `honesty` 1, `hudlayout` 15, `money` 2, `perks`
  1, `toy.lock` 1, and the rules, content, sound and tools tests 886, all passed (`fan`'s gust once out of
  time beside other jobs, passed again); a late-game frame no slower (the renderer's median 1.2 ms against
  1.8). `tickets.spec.ts`'s tutorial test failed on the job's base (f039fb5f) with and without the job, and
  passes on main (4.7 minutes on 767067cc). Looked at: a zone's finish over 2.6 s, the brush's trail wet and
  dry, the map's outline, the pouch tag.
- Demos: M6-20's at about 04:55 UTC (the demo page updated from its build; seven pictures: the counter
  before and after, the display at its fullest, the slip on the display and alone, a tag at rest, hovered
  and pressed, the catalog, the display in Turkish at 150% text in 1280 x 720), M6-19's at about 05:17 UTC
  (the page updated from the build of f039fb5f, which boots in English and Turkish with no page errors; six
  pictures: the ring before and after, far colours at High before and after beside near pieces, thinned
  against cleaned ground at 10, 20 and 40 m, the long view before and after), M6-24's at about 07:30 UTC
  (the page updated from the build of a1227cee, which boots in English and Turkish with no page errors; ten
  pictures: the first tutorial ticket's prompt with the keyboard and mouse and with the pad, the Pass's
  reminder with each, the Supply Locker's focus on the pad, the map on the pad, placing on the pad, the
  title's note on the sound, the break card on the pad, the handbook's controls page) and M6-21's at about
  13:32 UTC (the page updated from the build of afdc9064, which boots in English and Turkish with no page
  errors; six pictures: a finished tile's gloss wipe and its stragglers leaping, the brush's pieces
  skittering and its trail wet and dry, the pouch tag filling to cherry, a finished zone over 2.6 s, a
  certified zone's outline drawing itself on the map, the three shake tiers; asked also whether the faint
  colour wave and zone light should be stronger). The user answered M6-24's: "Gamepad looks good"; nothing
  to change. No answer yet to M6-20's, M6-19's or M6-21's; the work goes on (D320).
- Merged: M5-3 (tier 1, the ledger catch-up of review A's finding 8): 13 rows, each checked against its
  test before it was set. Done now: FIND-010, FIND-011, PACE-045, VER-024, VER-025, VER-028, VER-029,
  CREW-007. Evidence corrected, status kept: VER-014 (needs the browser runs of `determinism.spec.ts`
  and the whole-game bell hash), VER-027 (open bands until the M5 exit; `tool.ahead` is LG-3's), TECH-043
  (the tick budget leaves out the flies and the fan: M7), END-010 and ECO-038 (their figures are from
  before the M5 exit; the exit's matrix refreshes them). TOOL-015 and TOOL-016 wait for LG-2, which
  changes how a gust is called. Left todo, small tier 1 work for later: VER-022 (a content test that fails
  while any row is still planned), VER-021 (text length limits for every table, not only the catalog and
  tickets), TECH-003 (the licence list it names, `docs/CREDITS.md`, does not exist yet: M7).

## Current milestone: M7 Hardening (running since 2026-12-22)

(M6 is done, exit met 2026-12-22, D440; its notes follow M5's below.)

### Next in M7
- The order in `docs/JOBS.md`, two jobs at a time where their files differ (D340): the graphics pass the
  user asked for (D468). Merged: M7-20 (the diner as a real room and its light), M7-21 (the tools in the
  hand and the Pass), M7-28 (the ride down a tube), M7-22 (glaze, candy, shadows, the donut from afar),
  M7-23 (machines, crew, the giant's hands), M7-29 (photographs in the menus), M7-24 (the title, the cold
  open, the ending) and M7-27 (the effects and the aim marks), the last of them; then M7-4b (the known
  issues and the other documents). M7-14, the final independent review, ran in two halves, and the findings
  of both are fixed. M7-30 (candy to be seen from afar, clear rock candy, the glaze's last weak points) is
  merged. Left: M7-6, `npm ci && npm run verify` from a clean clone and the final report, and the demo.
  Done: M7-1, M7-16, M7-15, M7-17, LG-10 (nothing changed, D449), M7-5 (the gallery, D450), M7-18 (nothing
  carried into another game, D451), M7-8 (the graphics preset chosen by a benchmark, D452), M7-19 (six
  faults seen in the gallery, D453), M7-11 (the ledger, D455), M7-10 (hot paths and hashes, D457 to D461),
  M7-13 (the known-failure sweep, D462 and D463), LG-11 (the late prices, D469), M7-25 (a stutter, D470),
  M7-12 (every budget measured, D471 to D473), M7-26 (the pointer after a quick key or Escape, the drawing
  order, D474 and D475), M7-20 (D483 to D485), M7-21 (D486 to D489), M7-28 (D491 and D492), M7-22 (D503 to
  D510), M7-23 (D511), M7-29 (D515), M7-24 (D516), M7-27 (D518 to D524), M7-4b (D527), M7-31 (D529 to D531)
  and M7-30 (D537, D552 and D553).
- 2026-12-24, about 23:55 UTC (main session, M7-6): the first `npm ci && npm run verify` from a clean clone,
  of 7809913a: 13 of 14 steps in 9,583 s, with two of 603 browser tests failed. Both faults were in the
  tests, not in the game, and are mended; on the way a hint turned out too long for 150% text in a 1280 x
  720 window, and names two new pages of the handbook at most now (D557). All 85 pictures of its matrix at
  1280 x 800 and the contact sheets of every other size and language were looked at: no fault. Every browser
  spec touched passed on the mended tree, the whole game, the matrix and the layout among them, and `npm run
  check`, 11 of 11 steps. Next: the same again from a fresh clone.
- 2026-12-24, about 20:30 UTC (main session, M7-6 begun): the gallery's thirteen pictures and the layout's
  thirteen were taken anew from the finished game and looked at, and the two other engines tried with it:
  the whole shift replayed in Firefox 162 and WebKitGTK 2.52 with the same state after all 27 parts, 36
  views each, a real mouse, the shipped build (TECH-006, KNOWN_ISSUES section 4). The strict shader test
  found nothing in its 18 views on High and on Low. Three of the gallery's scenes had to be staged again
  (`tests/e2e/gallery.spec.ts`): the fixtures move with every change to prices, so a scene now takes a tube
  inlet from elsewhere where none is free, waits for the fuse, and looks for gold leaf where some is left.
  The display at 100% is pictured by the screenshot matrix alone (D461), so its eight old pictures in
  `docs/screenshots/m6/layout/` are gone. Next: `npm ci && npm run verify` from a clean clone.
- Committed 2026-12-24 at about 19:43 UTC: the colour-blind marks (main session, D556). What D552 had done
  to them mended the far view and spoiled the near one. They are painted at their own width again, and the
  two faults behind it are mended: the blur over a pixel counted what lies past a piece's ends, and the far
  colours came from a rough count. `npm run check` 11 of 11; the browser specs `colourblind`, `field` and
  `numbers` 22 passed and 1 skipped (it takes pictures only when asked).
- The user on the looks, 2026-12-24 at about 19:22 UTC: "grafikler şimdilik iyi sen bitir gerekirse sonra
  değiştiririz" (fine for now; finish it, and we change them later if need be). The demo then was that of
  2026-12-23, without M7-30 and M7-31. So nothing more is done to the graphics but this mend, and M7-6 is
  next.
- Merged 2026-12-24 at about 19:10 UTC: the second and third part of M7-30 (tier 4) and the last of the
  final review. Rock candy lets light through and shows the glaze below it, and the frosting paints its
  pieces with the grain and the light of the models they take over from, so that no edge goes round the
  player any more (D552); glaze stands round in the corner beside a drip (D553). The giant hand waits, ten
  seconds at most, for a player who still looks down at the bell (D554), and a shift opened with the gamepad
  alone says why it is silent (D555). Three small things: the swap button says when a new ticket comes only
  later (D549), flying pieces no longer vanish in mid-air (D550), and "The picture is back." can be read on
  a slow machine too (D551). `npm run check` passed, 11 of 11 steps, and beside it 61 browser tests of the
  shaders, the comfort options, the ending, the Second Helping, the colours and the field.
- Merged 2026-12-24 at about 17:37 UTC: the final review's findings, both halves (M7-14; main session, D538
  to D548). The tweezers' twelve later levels open one after another at prices that pay back for a player
  who plucks (D538; the whole matrix played again: 157 shifts, every gated band met on every donut). The
  title with saved shifts stands whole in short windows, also with a slot in trouble, the donut on its cards
  and its own two lines in the corner (D539). The tutorial's line leads at the Pass (D540), the shop's jokes
  fit their line (D541), Turkish names a key as Turkish does (D542), the colour wave waits until it can be
  seen, and can be (D543), E closes what it opened (D544), the display takes two columns in narrow windows
  (D545), the shop's rows say what is so after every purchase (D546), the press that opens a menu, and the
  stick held from walking, choose nothing in it, on the pad or with Enter (D547), and the rate panel keeps
  to its column in Turkish too (D548). The kept copies of both reviews are `docs/reviews/M7-review-A.md` and
  `M7-review-B.md`. `npm run check` PASS, 11 of 11 steps in 2,289 s beside other work. A wider run of 138
  browser tests on the same code had 14 failures. Thirteen took for granted where the model player of the
  old prices stood, or what it had put down: they stage it themselves now (D538) and pass, all but the caps
  at late-game rates, which found pieces cut short in the air. The last looked for words that stand for
  three seconds, and on a busy machine they were gone. Those two are faults of the game, if small ones, and
  the next commit mends them.
- Merged 2026-12-24 at about 12:15 UTC: the first part of M7-30 (tier 4, D537). From the title's camera and
  in the opening flight the donut showed ten fields of flat colour; now it is strewn with candy that can be
  made out, drawn larger than life and only where sprinkles are left. In play nothing changes.
  `npm run check` PASS, 11 of 11 steps in 1,688 s beside other work. On the same code 25 browser tests of
  the glaze, the title, the opening flight and the strict shader rules passed; on the job's own tree 76 more
  had passed: the candy, the effects, the settings, the colour-blind patterns, a lost picture and the memory
  each frame takes.
- Merged 2026-12-24 at about 11:45 UTC: what the final review found in the saves. The most serious: "Save
  and clock out" went to the title even when the save had failed, and the play since the last good save was
  gone without a word. It asks now, says how much would be lost, and offers the shift as a file; and while
  saves fail the break card and the title say so (D534). Two rare ones: a slot the browser could not read
  was called empty, so that New shift could write over it, and once the browser had closed its database
  under an open shift nothing could be saved until the page was loaded again (D535). The head of the balance
  report now says how the reference's runs read one at a time (D536). `npm run check` PASS, 11 of 11 steps
  in 1,314 s beside other work. On the same code 54 browser tests of the saves, the title, the Second
  Helping and a lost picture passed, and on D534's alone 65, those with a gamepad among them.
- Merged 2026-12-24 at about 11:10 UTC: small weak looks outside the glaze (M7-31, main session). The candy
  in the tubes, the domes and the Glazier's tank is what lies round them, in shape too (D529); ants are ants
  out to sixty metres (D530); the end of the crumb vac's reach is a line across the candy, the coffee drop
  is smooth, the handbook's prints are sharp in large windows (D531; before and after in
  `docs/screenshots/m7/weak/mended.jpg`). With it the first two faults the final review found. An order to
  bring back a find was thrown away at the bell, though the finds can be picked up after it, and never
  printed for a player who had every find before its time: it stays now, and comes filled (D532). A save
  slot that had lost its index said "empty" over saves that were spoiled (D533). `npm run check` PASS, 11 of
  11 steps in 1,737 s beside other work. On the same tree 41 browser tests of the finds, the orders, the
  saves, the ending and a whole shift passed, and the strict shader test on High.
- Merged 2026-12-24 at about 09:00 UTC: the known issues and the other documents (M7-4b, tier 2, D527), with
  small pieces of the main session's. D525: names are written one way everywhere, the screenshot matrix
  shows the menus with their photographs, three shaders no longer ask for the angle of a middle point, and
  the unit tests' time limit is five minutes. D526: the house rule for the swarm's flag never costs anything
  now. D528: the ants carry what lies where they work, the plate's crumbs keep their whole shadows, the
  gallery's Last Call has a new place, and the strict shader test really has the patterns on. The balance
  matrix with the new house rule: every gated band met on every seed (157 runs, 2,640 s beside other work).
  `npm run check` PASS, 11 of 11 steps in 941 s; its first run failed two (the README named a control as it
  was called before D525, and the test of what one game leaves to the next did not know the ants' new buffer)
  and passed the other nine. Browser tests before the merge: the menus' (46 passed), the shaders' and the
  effects' (25), the matrix (23, in 12.1 minutes, 882 pictures), the strict shader test (2). The other half
  of the whole browser step on M7-27's tree: 130 passed and 1 failed in 24.5 minutes (the offline test,
  which took the page's own photographs for requests: mended, D525).
- Merged 2026-12-24 at about 07:30 UTC: M7-27 (tier 3, D518 to D524), the last of the graphics jobs: the
  things that last a moment, and the marks that show where a tool will work. The marks are rims pressed into
  the glaze and stand out on every frosting; wet glaze is deeper in colour where the brush has been; a
  finished tile is wiped by a band of light that crosses it; the pluck, the pour, the candy chains, the
  gust, the coffee and the zipline are drawn anew (`docs/screenshots/m7/effects/`). With it go repairs to
  four browser tests that read something else than they were there for (D517), and the title keeps the whole
  donut above the time cards. `npm run check` passed 10 of its 11 steps (1,559 s, beside two other test
  runs); in the eleventh, `tests/tools`, one test ran out of its two minutes, and the step passed when run
  again (98 tests). Browser tests on the merged tree: the eight specs the merge touches (44 passed) and the
  real-mouse tests (15 passed). Of the rest of the whole browser step one half had run before the last
  repairs (337 passed, 14 skipped, and the three failures of D517); the other half is in the next entry. A
  frame drawn in software costs what it did, but for the second in which every effect goes off at once (9%
  more at 0.2 s, 19% at 0.4 s). Not measured: that cost on High and Medium.
- Merged 2026-12-24 at 00:40 UTC: M7-24 (tier 3, D516), the first and the last pictures. The title shows the
  whole donut on its plate in the diner at closing time, with the customer behind it, in place of a pale
  wash; with a shift saved it is that shift's own donut. The cold open pulls back until all of the donut is
  in the picture and comes down to the player's eyes, 15 s in place of 11, still skipped by any key. In the
  ending nothing stands before the giant's hand any more. `npm run check` PASS, 11 of 11 steps in 710 s. Its
  first run on the merged tree failed two steps, both in the tests: a table that named a test by its old
  title, and the real-input player, whose mouse started from the clock-in card's new place near the window's
  foot and could not look down from there (a player's mouse can). The job had not run the real-mouse tests
  (`*.lock.spec.ts`); all of them pass now, and the opening agrees with the reference as before (738
  sprinkles for 761 at five minutes, 7,051 for 7,084 at fifteen). The title's picture costs about what the
  view at work does, drawn in software: 652 and 683 ms for 633 and 669 on High, the best of nine.
- Merged 2026-12-23 at about 23:40 UTC, done in the main session beside M7-24 and M7-27: M7-29 (D515) and
  the player's own shadow (D513). The Supply Locker, the Lost & Found and the Employee Handbook show
  photographs of the game's own models: 97 of them, taken once by a booth in the game, 3.0 MB of the 4 MB
  allowed. The player's shadow is a person's in place of a grey slab. Three other looks for the covered
  glaze were tried and dropped (D514). `npm run check` passed 11 of 11 (1,158 s). Browser tests run on it:
  the photographs, the menus' layout, text sizes, languages, the handbook, the finds, the gamepad's focus, a
  lost picture, the budgets of a frame and the strict shader test on Low and High. Firefox 162.0.2 and
  Safari's engine (WebKitGTK 2.52.6), tried by hand, take all 97 as well and show them, with nothing in the
  console. Not measured yet with the booth in the build: the time to play (TECH-053) and the heap over half
  an hour; both wait for a quiet machine.
- Done 2026-12-23 at about 22:00 UTC, in the main session: every topping is as light at each of its three
  levels of detail as close by (D512, ART-011 done). The nuts, the rock candy and the gold leaf came out 3
  to 7 L* darker between 8 and 15 m on High, a ring on the ground that went where the player went. A new
  test draws the same ground with each level and holds them together: within 1.6 L* in nine zones, the gold
  leaf within 1.7 where its simplest model serves. `npm run check` PASS 11/11 (1,276 s); the densest-view
  budget test as before (134 draw calls, 1,014,670 triangles, 127,001 pieces); the strict shader tests and
  the picture tests of the field, the glaze, the candy, the colour-blind views, the look and the room
  passed. The whole graphics pass so far, measured in software in eleven views against the build before it
  (medians of three rounds): on High 0.57 to 1.12 of the old frame's time, cheaper in four of the eleven.
  The same run on Low had a busy machine beside it: by the fastest of its three rounds 0.81 to 1.07 in ten
  views and 1.24 at the start of a shift, which is to be measured again on a quiet machine.
- Merged 2026-12-23 at about 21:05 UTC: M7-22 and M7-23 (tiers 5 and 4, D494 to D511), the second two jobs
  of the graphics pass the user asked for. The glaze is thick and wet, with a lip of its own where work
  stopped in place of a stepped band; every kind of candy has a shape with a lit and a shaded side and the
  colours of its palette, near and far; what stands on the glaze casts a shadow of its own shape; from afar
  the donut is clean fields of frosting. The Glazier is a small machine with lamps, a grille and a driver
  with a face; a busbot is a waiter with a screen for a face and a tray; the ants, the flies, the inlets and
  posts, the party and the giant's hands are modelled anew. Beside them, in the main session: every shadow
  fitted to the new models with a test that holds it, the shader test's count put right, the wear on painted
  edges that no longer repeats, no more specks round the customer's head in Firefox and in Safari's engine,
  sprinkles that lie on one another instead of cutting through each other, every sprinkle drawn exactly
  where the rules and the crosshair have it (they were up to half a sprinkle off, by the graphics driver's
  rough sine), and the view from behind the Glazier brought within the triangles budget, which nothing had
  looked at before. The pieces near the player hand over to their far picture within its limit at High too;
  ART-011 stays open for one thing found on the way: between 8 and 15 m the simplest models of the nuts, the
  rock candy and the gold leaf come out 3 to 7 L* darker than the closest ones, a step the tests had not
  looked for. It is being mended next. The densest views come to 134 draw calls, 1,014,670 triangles and
  127,001 pieces (budget 200, 1.2 million and 150,000). Drawn in software a frame costs what it did: in
  M7-22's six views 0.92 to 1.08 of the build before on Low and 0.93 to 1.04 on High; covered ground on Low
  is the one dearer by more than a hair. On the merged tree `npm run check` passed 11 of 11 (1,008 s), and
  the browser tests run on it so far passed (60 on this very code, 298 on the join before the last mends,
  its three failures mended since); the whole browser step runs once M7-27 and M7-24 are in.
- Done 2026-12-23 at about 17:09 UTC, in the main session: the compass strip under the counter shows only
  while something is on it (D493). At the Pass, and whenever all it marks lies behind the player, it was an
  empty dark bar. It fades out and in within the interface's 150 ms and nothing else moves. `npm run check`
  PASS 11/11; the browser specs that touch the display (hudlayout, tickets, type, perkview, the screens of
  the display) 22 passed.
- Merged 2026-12-23 at about 16:50 UTC: the ride down a tube (M7-28, in the main session, D491 and D492). It
  was two seconds of a teal page that a player sees all shift long; now one goes through a clear pipe in the
  donut, crumb behind it and candy alongside, whose far mouth opens on the place the trip goes to. Two
  faults of every trip went with it: the picture came up on the place left behind, and then swept across the
  donut to the right one. No test had looked at the frames of a trip; `tests/rules/rideview.test.ts` does
  now. With "Reduce flashing" on, the ride holds to the brief's limit (1.5 flashes a second where 3 are
  allowed; the first version had 13), from the palest frosting to the darkest, and without it the view as a
  whole never flashes. A frame of it costs a quarter to three quarters of the view it sets off from. It
  fills a window of 3440 x 1440 as well as one of 1024 x 600, and Firefox and Safari's engine draw it as
  Chrome does. The 61 tests of the seven specs that a trip touches passed on it, and so did the strict check
  of every shader; `npm run check` passed 11/11 (991 s, beside M7-22 and M7-23).
- Recorded 2026-12-23 at about 15:35 UTC: the whole browser step has run on the merged tree (19e05c40),
  beside M7-22 and M7-23: 526 tests passed and 3 failed (17 more only make pictures, when asked). One of the
  three is the hand-over at High that M7-22 mends (ART-011). One found a fault of the game: 48 corners of
  the vac's model and one of the seashell's, where a sheet runs out to a point, had a normal of no length,
  so that one pixel at Low took the direction of nothing; such a tip now takes its normal from just inside
  (`MeshBuilder.sheet`), and `tests/rules/models.test.ts` asks every corner of every tool, prop and find for
  one (nothing else that the game makes in the twenty scenes of `numbers.spec.ts` lacks it). One was the
  test's own: it read a list's place while the browser was still gliding there; it now waits until the list
  has come to rest, as does one like it (`turnWheel`). Both specs pass on the mended tree. The tweezers'
  white trim is metal now (D490, `docs/screenshots/m7/tools/tweezers.jpg`). Firefox 162 and Safari's engine
  (WebKitGTK 2.52) draw the merged tree as Chrome does, in 21 views on High, Medium and Low, and report
  nothing. `npm run check` passed 11/11 (895 s, beside the two jobs).
- Merged 2026-12-23 at about 13:53 UTC: M7-20 and M7-21 (tiers 5 and 4, D483 to D489), the first two jobs of
  the graphics pass the user asked for. The diner is a real room, modelled in code and drawn by the game,
  out of focus, into textures of its own, and the glaze, the plate and all metal reflect it, on Low as at
  High; the customer at Table 7 reads as a person; the candy on the opening view has its palette's own
  colours; the tools, the whole Pass and the 25 finds are made anew, rounded, each surface its own. The
  densest views keep to the budgets (179 draw calls, 1.06 million triangles, 126,644 instances); a frame is
  4 to 25% cheaper to draw than before at High and about as dear on Low, in software drawing; the page can
  be played after 1.3 to 1.5 s; the heap keeps still (0.2% in half an hour). On the merged tree `npm run
  check` passed 11 of 11 steps, and the specs of the room, the shaders and their numbers, the reflections,
  the look, honesty, the far field, the feedback, the diner and what a frame allocates passed but for one
  test: the step in colour where the pieces near the player hand over to their far picture, at High, is over
  its limit by a hair (3.912 against 3.908); ART-011 is open again until M7-22 has mended it. The whole
  browser step follows beside the next two jobs.
- Recorded 2026-12-23 at about 12:41 UTC: the timed browser tests on the merged tree (e86c448b), beside two
  jobs: six of seven passed (the densest views at 177 draw calls, 0.99 million triangles and 126,879
  instances; 3.9 ms of script a frame; the heap 0.4% larger after a second half hour; 2.1 s to playing; 5.6
  ms for an autosave). The seventh, what a steady frame allocates, hung on the engine's mood; it counts what
  the code makes apart from the numbers the engine boxes now, and the game makes and boxes less (D482). With
  that the whole browser step has run on the merged tree. `npm run check` PASS 11/11 (1,077 s beside two
  jobs).
- Recorded 2026-12-23 at about 11:32 UTC: repairs in the main session, most of them from the whole browser
  run on da8462de (504 passed, 7 failed, all seven mended here; the timed part ran after it). The pouch's
  tag could lie over the prompt line at a large text size, or in a small window, while the hose is hooked up
  (D478); the tool card could be larger than the counter, in Turkish with the Fan Remote, and with the lane
  lock on (D479): both faults a player could see. Two tests hung on the machine's pace (D476). Firefox and
  Safari's engine were tried for the first time: the whole shift replays to the same state in both, the
  shipped build plays in both, and two faults that only they show are mended: a pointer refused in Firefox
  (D480), and one bad pixel that the bloom spread into a black patch at Last Call on High (D481, with a test
  that every shader asks only what has an answer). And `docs/BALANCE.md` says what the model players assume
  and what was changed while tuning, as the brief asks (D477). A sixth graphics job is planned, M7-27: the
  effects and the aim marks, looked at one by one. `npm run check` passed 11/11 (905 s, beside two jobs).
- Merged 2026-12-23 at about 08:49 UTC: M7-26 (in the main session, D474 and D475). A quick Tab, Tab goes
  straight back to work, and so does a click right after Escape, which in Chrome had left the player looking
  around by dragging until the next break: a fault a player meets in the first hour, found by pressing a
  real key in a real window. The glaze is drawn after the candy that hides it (4 to 9% of a frame, up to a
  third over covered ground, in software drawing). `npm run check` passed 11/11 (1,285 s, beside two other
  jobs); the drawing specs and all others follow in the whole browser step.
- Merged 2026-12-23 at about 08:07 UTC: M7-12 (tier 4, D471 to D473), started at about 00:36. Every row of
  the brief's budget table has a check in `npm run verify`, which now ends with the table. All are met, most
  by a wide margin: a tick 0.026 ms of 1.5, a playthrough 12 s of 180, a half hour away 55 ms of 250, script
  time at Low 2.3 ms of 8, a save 0.12 MB of 1, the build 0.49 MB of 1.5, the page playable after 1.4 s of
  3; the counts at High are the tight ones, 177 draw calls of 200 and 0.99 million triangles of 1.2. The
  densest view had been 1.66 million until this job looked for it in every zone. The browser step takes
  about a quarter of its time. Changes a player could notice: the title answers sooner, and High draws less.
  `npm run check` on the merge: PASS (11/11 steps, 887 s, two jobs beside it).
- Still open from it: the figures were taken before LG-11's prices, so the last verify's table is the one
  that counts; no whole browser run has finished on the merged tree yet (the last one, on the job's own
  tree, had 492 passed and 15 failed: 11 were repaired on main already, and of the other four, two were the
  test's staging, one is a timing that a busy machine passes, and one was a gap in the game, M7-26); nobody
  has run the suite with `HTS_PAINT=always`.
- Recorded 2026-12-23 at about 07:44 UTC: the demo updated from 2097c2f8 (LG-11, M7-25 and the shaders
  compiled ahead; nothing new to see), checked first: it opens with no error in English and Turkish, and a
  new shift reaches the Supply Locker. The user is asked again after M7-20, when there is something new to
  look at.
- Merged 2026-12-23 at about 07:30 UTC: M7-25 (in the main session, D470), a stutter found by measuring
  every frame of the reference player's whole shift: when an order ticket was dealt late in the shift, the
  rules counted up to nine million sprinkles by colour in one frame (82 ms). They are counted ahead now, a
  few tiles a tick. Measured again over the same shift with the same probe: the longest frame before the
  last sprinkle has 15 ms of the game's own work. Two are over 20 ms, both staged moments in which nothing
  moves fast: the last sprinkle's (32 ms: the plaque board's plates, the display laid out) and the bell's
  (39 ms, two fifths of it the test build's hash). In Node the longest tick of the rules is 6 ms, against
  82. The shift itself is the same to the bit. `npm run check` PASS, 11/11 steps, 1,085 s, with two jobs
  beside it.
- Merged 2026-12-23 at about 07:06 UTC: LG-11 (tier 4, the late prices, D469), started the evening before at
  about 23:57. Two habits of the model player that a band's figure had chosen are gone, and the late prices
  are fitted without them: every gated band is met on every seed, 157 runs, the matrix exits 0.
  `docs/BALANCE.md` is written again, on the rules since M7-13. A player notices that the Glazier and its
  first levels cost about twice as much, though it comes at the same time, and that the fan costs 14 million
  dollars where it cost 35, still at 66% of the donut. WORK-019 and PACE-056 are done. `npm run check` on
  the merge: PASS (11/11 steps, 895 s).
- Recorded 2026-12-23 at about 06:03 UTC: the user on the demo after M7-13, at about 05:43 UTC: "demo looks
  good but i think you need to improve graphics". They were told that a graphics pass comes before the final
  review and that an updated demo follows, and asked what looks weakest to them (the donut and its
  sprinkles, the diner, the light or the menus) and which setting the title names. The main session took 32
  fixed views, the title and the cold open at Low and High and judged them; what it saw and the five jobs
  that follow from it are D468.
- Recorded 2026-12-23 at about 05:52 UTC: two causes of a short freeze in the middle of play are gone, both
  found through the allocation test. Every find picked up made the whole Lost & Found shelf again (25 to 35
  ms in one frame late in the shift): the finds and the shelf are made once now, behind the title (D466).
  And most shaders were compiled the first time something came on screen; they are compiled behind the title
  now, and a test counts that none is left to play (D467). `npm run check`: PASS (11 of 11 steps).
- Recorded 2026-12-23 at about 03:27 UTC: the wide browser specs on the tree merged with M7-13 (666fdf0f),
  26 of the 65 spec files in the main session: 163 tests passed, 2 skip themselves here, 9 failed. None of
  the nine showed a fault in the game: the tests took for granted what the model player's shift happened to
  hold, or gave the software-drawn browser too little time. They stage what they need now and pass (D464).
  So does the test of Last Call and the ending in `feedback.spec.ts`, with two more there that M7-12 found
  the same way. The other specs run on M7-12's branch, which has made them about ten times faster. On the
  pictures: Last Call's beacons came to a wall of light where many stand close, and to white on Low; they
  share their light now (D465). `npm run check`: PASS (11 of 11 steps, 1,201 s).
- Merged 2026-12-23 at about 00:29 UTC: M7-13 (tier 4, the known-failure sweep, D462 and D463), started the
  evening before at about 21:43. Each of the brief's known ways to go wrong was looked for and has a test
  now that fails when it comes back. Found and fixed: the display never said that an inlet's intake was the
  limit; two finds did nothing; an inlet's intake could be bought for nothing after Instant Deposit; the
  full vac lost a fifth with the seashell find; idle crew stood still when Last Call came while the player
  was away; an old save was called damaged; the page was blank when opened from the disk; a slip stood
  behind the title. `docs/BALANCE.md` shows the rules before this merge until LG-11 writes it again. `npm
  run check` on the merge: PASS (11/11 steps, 749 s; rules 781, content 256, balance 93, sound 68, browser
  18).
- Merged 2026-12-23 at about 00:20 UTC: M7-10 (tier 3, hot paths and hashes, D457 to D461), started the
  evening before at about 21:02. A frame late in the shift allocates 18 KB of the game's own where it
  allocated 61; nothing kept grows without an end; the whole reference shift, and the production build
  played with real keys, reach the state Node reaches; clocking in on the title's world no longer stops for
  half a second. `npm run check` on the merge: PASS (11/11 steps, 1,298 s, 18 browser tests). The job's own
  runs: `allocation.spec.ts` 1 (it fails on the code before), `determinism.spec.ts` 3, `flat.test.ts` 1,
  `growth.test.ts` and `byplace.test.ts` with the rules, and 11 specs that touch what changed, 36 of 39 at
  the first go: two ran out of their time beside other work and passed alone, one only makes pictures. The
  rest of the specs run on the tree merged with M7-13.
- Jobs on tiers 2 to 5 start on the newer version of the main model since 2026-12-22 at about 12:12 UTC, as
  the user asked (D446); LG-10 and M7-15 finish on the one they started with.
- Waiting for the user's word, without stopping the work (D320): the demos of M6-20, M6-19, M6-21, the M6
  exit and LG-10; whether the zones' colour wave and light should be stronger (D400); whether a plaque
  renamed by the name check should change again (D413); TOOL-016, a gust called from the Glazier's seat, by
  feel.

### Done in M0
- `docs/SPEC.md` saved unchanged; project skeleton; `npm run check` / `npm run verify` pipeline; the
  requirements ledger (661 entries); simulation foundations (deterministic math, hashing, torus grid,
  world generator with the exact total, zones, finds, candy veins; state, movement, tweezers, pouch,
  pouring, digest).

### Done in M1 (exit met 2026-12-09)
- Renderer: frosting shader with three honest bands of sprinkles (instanced near field, painted from the
  mask, mean coverage from a mipmapped density texture; D16, D17), the Pass and its eight props on a
  clean pad (D18), solid furniture (D19), the tweezers hand, pluck feedback (flyer under 180 ms, shine,
  reticle pulse, hand jab), a pour stream into the funnel (D31), backdrop room, quality presets,
  context loss and restore.
- Input: one input layer for keyboard, mouse and gamepad with hold/toggle; pointer lock and the
  clock-in overlay (a real button).
- HUD: rolling counter (screen-reader friendly, D25), money, pouch, prompts (pouch full, pouring, end of
  frosting, not certified), a percentage that moves with the first sprinkle (D21).
- Strings: key-based table, English and Turkish for everything shown so far; tests for same keys, same
  placeholders, no unused keys, every character drawable in every bundled face (D24).
- Settings store (separate from progress) and the save skeleton (region format, validation on load; D22).
- Audio: synthesised sound bank (D23) with the climbing pentatonic pluck tick.
- Tests: rules (counter, total, conservation, pouch full, saves, formatting, collision, movement, loop
  closure, finds over 1,000 seeds), content (tables, strings, glyphs), sound (layer 10), browser (a first
  shift through real input, Node/browser determinism, the honesty check with GPU read-back proven on two
  broken builds, screen fixtures with layout checks).
- Exit evidence: rule tests for the counter and total (`tests/rules/world.test.ts`,
  `tests/rules/toy.test.ts`); the real-input test `tests/e2e/toy.lock.spec.ts` (clock in, pluck, walk to
  the chute, pour, get paid); screenshots looked at, listed in `docs/screenshots/m1/README.md`.

### Done in M2 (exit met 2026-12-10)
- Simulation: the catalog table for the whole game (planned rows marked; `src/content/catalog.ts`),
  purchases and derived stats, certificates with credit when stuck (D40), brush strokes and the scraper
  with its loaded-blade slowdown (D38), funnel, intake and instant deposit (D39), tube inlets and ant
  colonies placed and moved for a full refund (D42, D43), tiles and Clean Sweep paid at once (D44), the
  activity record and history ring behind the Time Clock (D45), the payback estimate (D46), save format 2
  with migration from format 1 (D48).
- Balance simulator: the three model players as bots that drive the real simulation through the input
  frame (D35; `tools/balance/bot.ts`, `policies.ts`, `models.ts`), the bands (`bands.ts`) and the runner
  (`run.ts`: `--quick` for `npm run check`, the matrix writes `docs/BALANCE.md` and `docs/balance/*.csv`).
  Prices fitted to planned purchase times (D34; `fit.ts`, `design.ts`); pouch, pour and ant values
  resized to the work (D47); the scraper gated by the bus tub (D49).
- Result: every gated band met on all five seeds (share 0.121-0.132% at 0:30, 0.70-0.81% at 1:00; first
  inlet 19:04-19:53; zone 2 certificate 19:16-20:06; first crew 21:07-21:56; player's own work at least
  59.6% of removal in every 30-minute window). The reference player finishes the oldest zone first (D52):
  zone 1 is done at about 0:28 and zone 2 at about 0:55.
- Tests added in M2: `tests/rules/economy.test.ts` (buying and refusals, the path rule, certificates,
  credit, Clean Sweep, zone bonus, placement, ants, and 45 minutes of the reference player checked every
  tick), `area-tools.test.ts` (brush discs and stroke rate, scraper strip and slowdown),
  `timeclock.test.ts` (activity record, snapshot ring, payback estimate), save format 2 round trip,
  refusals and the format 1 migration (`serialize.test.ts`), `tests/content/catalog.test.ts` (the
  brief's skeleton, the 10% rule, the surface arithmetic), `tests/tools/yardstick.test.ts` (model players,
  policies and band limits pinned to the brief).
- Tuning aids (not in the pipeline): `tools/balance/try.ts` (one run, a line a minute), `probe.ts` (where
  the time goes in a window), `paybacks.ts` (every open item's payback at a minute), `fit.ts`.
- The player-facing side (commits dc7bd797, bd8fe454): the Supply Locker catalog screen (cards with
  state, payback line, PAID stamp, hold to buy, blinking branch tabs; D53), the Interact order and
  placement mode with a ghost (D54), tool switching and the lane lock with the scraper's lane guide
  (D55), inlets and colonies drawn with honest ant trails (D56), the brush and the scraper blade in
  view, the Time Clock (activity shares, rates by source with trend arrows, removal sparkline, one
  suggestion; D45, D57), the heads-up rates panel once a crew exists (D58), ten new synthesised sounds
  (D62). Autosave 1.5 s after a purchase.
- Tests added for it: `tests/rules/clockdata.test.ts` and `uilogic.test.ts` (Time Clock data, card
  values and stat formats, row states, visible items, ant march, lane guide), the real-input test now
  buys an item at the Supply Locker and comes back to play (`tests/e2e/toy.lock.spec.ts`, @check), eight
  new staged screens with layout checks (`tests/e2e/screens.spec.ts`), the sound bank test covers every
  kind (D62). Screens looked at: `docs/screenshots/m2/README.md`.

- Saves and the title screen: three slots, each with its newest save and three backups of different
  ages (the previous save, one 10-20 minutes of play old, the session's start; D64), CRC-32 sums per part
  and per record, damage detected and the newest good backup offered with a plain explanation, the
  damaged save kept and exportable (D65, D66), a Web Lock per slot (D71), export and import as a file
  (D67), Clear with a confirmation, persistent storage asked on the first shift click, a plain note and
  working export when storage is missing or full (D72), the older single save moved into slot 1 (D74),
  autosave every 30 s, after purchases, certificates and finished zones, and when the page is hidden
  (D69). A save keeps the main thread at most a few ms at a stretch: only changed regions are encoded,
  many are copied and encoded a slice at a time, and the untouched world's parts are made while the
  title is up so a new shift's first save encodes nothing (D70). The run log with CSV export from the
  Time Clock (D68, D81).
  The title screen with Continue, New shift, three time cards, Settings, Credits and a language switch
  (D73); the settings screen built from a table of what already works (D75); credits naming every tool,
  library and font with its licence and a marked placeholder for the maker. Break card actions
  (settings, export, leave to the title), keyboard and pad navigation of every menu (D76, D77), and the
  late pointer lock handed back (D78).
- Tests added for it: `tests/rules/slots.test.ts` (19: CRC-32 and base64, every part sealed, only
  changed regions encoded again, a new shift's first save from the prepared parts, the game captured
  at once while play goes on, the save file round trip and refusals with no settings inside it, backup rotation and ages over
  50 minutes, the session backup, time cards, damage by checksum and by numbers that do not add up,
  recovery keeping the damaged save, no good backup, foreign saves kept, a slot open in another tab, a
  full disk, import into another slot, the legacy move, the run log), and `tests/e2e/saves.spec.ts` in
  the browser: the save round trip through real
  clicks with persistent storage asked on that click (@check, an M2 exit item), a save soon after a
  purchase clicked at the Supply Locker and at once when the page is hidden, the autosave budget
  (median of several saves), a damaged save recovered from its backup, two tabs on one slot, export
  and import (including a junk file), Clear with its confirmation, play without storage, the run-log
  CSV, a Turkish browser starting in Turkish with the language changed on the title and in settings,
  the title by keyboard alone, and the title, settings and credits screens in English and Turkish with
  the layout check. A credits test checks that every package the game is built with is credited with
  the licence it declares; `strings.test.ts` checks the language picked from the browser's list.
  Screens looked at: `docs/screenshots/m2/README.md`.
- Layer 8 begins: `tests/budgets/save.test.ts` times saving in Node (D80), run by `npm run verify`.
- Evidence: see the ledger entries for SAVE-001 to SAVE-013, ONB-006, LOC-012, TECH-026, TECH-040,
  TECH-041 and TECH-051.

- Content tables for the rest of the game, first values, every row marked planned (D82):
  `src/content/crew.ts` (the four crew types with caps, control and arrival windows), `finds.ts` (24
  finds in the world generator's zone order plus the Hair, each with stars and a small permanent
  bonus, three also paying dollars), `milestones.ts` (the 1-2-5 ladder, the tenths with a few extra
  shares, the countdown; D84), `tickets.ts` (40 tickets: the tutorial four, then one every 7.3 minutes
  of the planned curve; slots and swap; D85), `perks.ts` (24 rule-changing perks costing exactly the 154
  stars of a complete run), `moments.ts` (mug drip, housefly, lunch rush), `achievements.ts` (33 plaques
  and two Second Helping badges), `beats.ts` (46 planned beats with target times, median gap 5 minutes,
  longest 14). The planned progress curve `PLAN_SHARE` in `tools/balance/design.ts` (D83) places them;
  three plan times moved to keep the beat gaps under 15 minutes (D86). The balance report lists the
  planned beats beside the measured ones.
- Tests added for it: `tests/content/systems.test.ts` (21: shapes, unique ids, planned marks, crew caps
  against the catalog and the colony rule, finds against the house donut's placements, milestone
  spacing on the planned curve, ticket pace, certified-zone and tool requirements, the star budget, the
  beat cadence and its agreement with the plan); `tests/tools/yardstick.test.ts` gained three saving
  tests that probe the reference run each minute: the reference player saves for a gate 89 s away and
  not 91 s away, takes the best payback four times in five, and the expert waits 179 s for the best
  buy and not 181 s (each fails when its number is changed in the policy; checked by mutation).
- Two more planned tables: `src/content/daylight.ts` (the four time-of-day stages; the renderer now
  reads its light from the morning row, values unchanged) and `party.ts` (the Staff Party Fund's eight
  decorations). Their tests check the thresholds, that no stage is darker than nine tenths of the
  morning (a deliberately dimmed stage fails it), and the fund's rising totals.
- Fixtures (D87): `tools/balance/fixtures.ts` plays the reference player from a fresh house-seed game
  to 5 minutes, 30 minutes, 2 hours, 4 hours or one sprinkle left; the test hooks load them in the page
  (`__hts.fixture`) and take game time in milliseconds (`advanceMs`). The balance runner and the
  fixtures share their per-tick bookkeeping (`settleTick`), and the 5- and 30-minute fixtures are, hash
  for hash, the states of the reference run (skipping the bot's bookkeeping breaks the test).

- Exit: the first independent review (a fresh subagent with no part in the build) found five things,
  all fixed in 982088ef: the HUD's dollars a minute after a Continue (D89), the credit in view (D89),
  the Supply Locker's lamp (D90), the scraper's notice at an uncertified zone (D91), and the early
  paybacks, which are repriced in M3 (D93; reported, not gated, in M2). `npm run verify` passed all 12
  steps in 792 s (`docs/VERIFY_REPORT.txt`) once the test servers stopped tripping over Vite's lock
  (D94).

### Done in M3 (exit met 2026-12-10)
- Built on a local work branch while M2's exit ran (merged into the main branch next): hookup and the crumb vac; the
  Glazier with its hopper and self-unloading; tube rides between inlets (tube pass), the pager and the
  zipline; suction posts; busbots sweeping blocks in lanes with the duty a trip to the nearest inlet
  leaves them, and the route planner (a waiting planned bot looks again about once a second); moving
  anything placed in one go; save format 3 with migration from 2. The M3 catalog rows stayed planned
  (not offered) until their interface was in; they are now unmarked (below).
- Away progress (rules): `src/sim/away.ts` credits an absence as crew time a second at a step, at most
  `awayMinutes` (30; the night-shift perk doubles it), stopping early when the crew run out of work;
  the credited time goes on the shift clock and into the Time Clock's record; the player's tools stop.
  The page measures the absence on the wall clock (`src/platform/away.ts`: hidden to visible, and the
  last save to a Continue; a clock that went backwards counts as nothing, a jump is held to a day and
  then capped by the rules) and sends one `away` command; the "while you were away" receipt
  (`src/ui/away.ts`) prints what the crew did. An imported shift is stamped with the import time.
- Balance to 2:00 (D105-D109). The model players use the vac, the Glazier (bands of lanes over fresh
  glaze), hookup, tube rides, the pager, posts and busbots, and move inlets and crew on the map. The
  payback pass: friction levels (pouch, funnel, intake, hopper, walking, skates) are their own kind,
  outside the payback band; rows that earn nothing state a worth; the start of the band is the first
  five minutes; a new tool's levels are judged at the time the tool will get; crew levels wait for the
  crew they improve; the Glazier starts at 3.3 m and 5.6 m/s so that it opens ahead of a full vac; a
  new post is judged at its full pull. The rest of the policy matrix (best payback, cheapest first,
  random, the saver, the far-zone rusher, no crew, the crew manager) runs beside the three model
  players, one worker thread a core (`tools/balance/pool.ts`; 50 runs of 2:02 in about 50 s), and the
  report reads the matrix's finishing bands early, as a pace against the reference
  (`docs/balance/policies.csv`). With the M3 rows played as built (`HTS_UNPLAN=m3 npm run balance`)
  every gated band is met on all five seeds: 0.75-0.86% removed at 1:00 and 8.1-8.7% at 2:00; the
  player's own work at least 54% of every half hour; payback medians of 6-8 minutes in the first half
  hour and 13-19 minutes after, with no level over three times its half hour's median and a start
  median of 77-108 s; purchase gaps 44-46 s (median) and at most 3:17.

### The M3 interface
- Drawn and played: the vac in the hand with its cone on the glaze and pulled pieces flying into the
  nozzle; the Glazier with its third-person camera (and a seat view), its hopper and self-unloading;
  tube rides and the zipline seen from inside; suction posts pulling; busbots sweeping their lanes and
  driving to the inlet to unload (D110); the waypoint on the compass and in the world.
- The map (D111-D113; `src/ui/map.ts`, `src/ui/mapgeom.ts`): the frosting unrolled onto a placemat ring
  with the Pass at six o'clock; coverage from the per-tile counts, zone outlines and numbers, inlets,
  posts and colonies with their reach, busbots with their blocks, the zipline, the waypoint and the
  player; zoom 1-8x and pan; set and clear a waypoint (kept in the save with the screen memory), move
  anything placed for a full refund, give a busbot a block, ride the tube to another inlet (Interact at
  an inlet opens it). Mouse, keyboard and gamepad all work it; M (pad View) closes it straight back to
  play. The busbot list and a key on the side.
- The Time Clock and the heads-up panel have a row for each crew hired: ants, busbots, suction posts;
  the graph's second line is all crew.
- Every M3 catalog and crew row is unmarked: the shipped game offers them, and a plain
  `npm run balance` plays them (every gated band met on the house seed in `npm run check`).
- Tests: `tests/rules/mapgeom.test.ts` (the projection: rims, the Pass at six o'clock, every tile on the
  image, headings, reach circles, blocks), `tests/e2e/map.spec.ts` (real keys and clicks: a waypoint set
  and cleared, zoom, an inlet moved, a busbot given a block, M closing to play, a tube ride chosen on
  the map, the zipline, a waypoint kept with the shift), the Time Clock rows in
  `tests/rules/clockdata.test.ts`, screen moments for the vac, the Glazier (and its seat), a post,
  busbots, the zipline and a ride on it, a tube ride, the map (whole, zoomed with a busbot being given a
  block, in Turkish), the Time Clock and the heads-up panel at two hours.

- Sounds (D114): the vac's motor and a texture for what it pulls, the Glazier's engine (by speed,
  settling when parked) and its deck, a whoosh for a tube ride, the zipline's pulley, busbot chirps,
  and the pouch's cues reused for the Glazier's hopper; every hum stops while the world is stopped.
  `tests/sound/bank.test.ts` renders each one and drives the cues through a recording stand-in for the
  audio engine.
- Browser tests for away progress (`tests/e2e/away.spec.ts`: a shift continued twenty minutes after
  its last save, and a page hidden for ten minutes, both credited to the crew only, with the receipt
  read and closed) and for the Glazier and the M3 lines (`tests/e2e/ride.spec.ts`: its key climbs on
  with the hint on climbing off; the camera sits behind it by default, does not turn with it unless
  that option is on, sits in the seat when chosen; another tool's key climbs off; hooked up near an
  inlet, the tube prompt at an inlet with the pass, the zipline prompt at its tower). The map spec
  also reads the tube ride's travel line. The balance report is regenerated with the M3 rows as
  shipped.
- Budgets (D116, D117): 30 minutes away with the crew at its caps takes 54 ms (median of five; budget
  250 ms), and the crew soak, ten minutes of the reference player's game at 2:00 raised to every cap
  (8 inlets, 8 colonies, 8 posts, 8 busbots, every tool row maxed), averages 0.010 ms a tick (budget
  1.5 ms), with the player and every crew type still removing in the last minute and the count
  conserved every minute. Both timed in plain Node in a child process (`tests/budgets/time.ts`). The
  crew's tile caches became numeric with a cursor past finished tiles, which halved the absence; the
  state hashes are unchanged.
- With the pager the Supply Locker still opens anywhere, but the "Tab Supply Locker" reminder shows
  only at the Pass instead of for the rest of the game (D119; checked in `ride.spec.ts`).
- The browser tests' occasional out-of-memory kills are explained and gone (D120). The headless shell's
  emulated pointer lock sends a page that holds the pointer about 50,000 input messages a second; on a
  busy machine the page could not drain them and grew by gigabytes (not the game, and not audio: the
  same with the frame skipped and the AudioContext never started). In the shell project the browser
  now refuses the lock and the game looks around by dragging, its own fallback; the lock is still
  tested in full Chromium. The locker test beside three busy loops, which reached 6 GB in 72 s before,
  stayed under 320 MB.
- The second hour's unlocks arrive when the tables say (D121): the reference player buys the vac at
  71-75 minutes (was 66-69; table 70-80), busbots at 77-81 (about 1:20), suction posts at 105-110 (about
  1:50) and the Glazier at 117-122 (about 2:00). 25 rows repriced with the payback fit and the path
  rule; nothing bought in the first 53 minutes changes price; every gated band met on every seed.

### M3 exit
- Two independent reviews by fresh subagents with no part in the build: one of the simulation and the
  saves, one of the interface and its glue. Fixed from the interface review: a thing picked up could fall
  out of the hand when a frame was drawn before the tick that applied the pickup
  (`tests/rules/interact.test.ts`); the map zooms by the character typed and names its keys by the
  keyboard's layout; hints no longer appear from behind a menu; Interact on yourself closes the map
  (D124); the pour and the hopper each have a rattle of their own, so one ending does not stop the other;
  the compass marks are labelled in both languages and allocate nothing a frame; a second absence is added
  to a receipt still on screen, and one held to a day reads "at least 24 h 0 min" (D125); a busbot given
  the block it is sweeping keeps its place (D125). Fixed from the simulation review: a hidden page closed
  later lost the time it spent hidden (D125); a parked Glazier moved at -0 and changed the hash on a round
  trip; waiting busbots searched all 1,024 blocks once a second (D126); `place` accepted a kind that does
  not exist; the ant lines and the posts' targets lagged a pickup or a move (D126).
- Found while looking at the screenshots: the wages, the heads-up panel and the Time Clock read the
  rates on three clocks and disagreed by a few cents; now they share one reading (D122). And the break
  card left the world running, against the brief; now it is the pause menu and stops the world, while
  the catalog, the map and a click-to-resume prompt leave it running (D123; `tests/e2e/pause.spec.ts`,
  `tests/e2e/pause.lock.spec.ts`), with the reticle and the play prompt out of the way under it (D127).
- Budgets at the exit, in Node: 30 minutes away with the crew at its caps (now with every busbot given a
  block) 72.9 ms, and an absence with five of the eight busbots waiting for a block 8.4 ms (383 ms
  before D126), both medians of five against 250 ms; the crew soak averages 0.015 ms a tick against
  1.5 ms.
- Screens looked at: `docs/screenshots/m3/README.md` (the vac, the Glazier, a post, busbots, the
  zipline, a tube ride, the map, the Time Clock and the panel two hours in, the away receipt, the break
  card and the click-to-resume prompt).
- `npm run verify`: all 12 steps passed in 1,234 s on 2026-12-10 (`docs/VERIFY_REPORT.txt`).

### Done in M4 (exit met 2026-12-11)
- Gold Stars, milestones and perks in the rules (D128): stars by source, the milestone cursor, perks set
  stats and are put back for their full price at the Pass; schema 4 saves. Tests:
  tests/rules/stars.test.ts, the schema 4 tests in tests/rules/serialize.test.ts.
- Popping candy in the rules (D129): fuses lit by the player's tools, chains planned at lighting and
  popped ring by ring every 40 ms, paid at once; perks candyJump, chainSweep, handChains, postCandy;
  chains saved mid-burn. Tests: tests/rules/candy.test.ts. Chains moved the second hour's paybacks; the
  vac's suction levels were repriced (D130), and every gated band is met on every seed again.
- Finds and the dowsing fork in the rules (D131): uncovered by anyone through both removal paths, seen
  from 4 m (30 m with glintRange), reported by the crew only with crewReports, picked up within 2.5 m
  for stars, a permanent bonus folded into the derived stats and, for three finds, seconds of the last
  ten minutes' income; the fork (held, hand tools put away, the Glazier drives on) feels the nearest
  unmarked find in a certified zone, warmer nearer, with needle and readout, pins within 6 m and quietly
  widens; the Hair only with the full fork. Saves keep the finds, marks, pick-up ticks, the fork's dry
  spell and the tips. Tests: tests/rules/finds.test.ts, the save tests there, the cover check in the
  find placement tests.
- Order tickets and the tutorial in the rules (D132): the deck dealt by progress into one, two, then
  three slots (one more with thirdHand); the tutorial four one at a time from tick 0; the player's own
  work counted (plucks, pours, purchases, their tiles, a tool's removal, colours as they go, the largest
  chain, finds); a star and a tip fixed at print, paid on completion; replaced at no cost once what is
  left cannot fill it (exact colour counts per zone, a cached walk over the veins); swapped once a
  minute, back into the deck next in line; saved with every check. Tests: tests/rules/tickets.test.ts
  (23 tests; of 57 mutations of the rules and save checks one survives, and it changes no answer).
- Busbot upgrades judged by the bots at work (D133): the payback estimate for fleet, width and speed
  takes the bots' modelled rate at their blocks at what their sprinkles earned lately, instead of their
  income over the window, which trails a fleet that has just grown. Test in tests/rules/crew3.test.ts.
- The small moments in the rules (D134): the mug drip (four open tiles near the player, paid at their
  zone's rate, counted for nobody), the housefly (lands a few steps off on certified ground with a tip
  fixed as it lands, waits, follows, tips when walked up to) and the lunch rush (the next ticket's tip
  doubled); clocks of play time drawn from the seed; the Lucky Mug perk; saved in schema 4. The balance
  runs count the moments for nobody. Tests: tests/rules/moments.test.ts (19 tests; of 70 mutations
  of the rules and save checks one survives, and it changes only which random draws a fly spends while
  a tube ride holds the player still).
- The last M4 perks in the rules (D135): Colonies on the Move (an idle colony moves itself, every ten
  seconds of play or absence, to the nearest open tile where a colony may stand), the busbot that
  follows (the first bot, out of work, takes the player's block or the nearest with work to it) and the
  fork that feels popping candy (the nearest piece in place takes the needle when nearer than any find;
  never pinned). Nothing new in the save. Tests: tests/rules/perks2.test.ts (25 tests; of 43 changes to
  the three rules, three survive, and none of them can change an answer).

- The M4 balance step (D136, D137): the model players take tickets by their habits (the reference
  keeps what lies in its area and swaps the rest, the expert what pays for its time, casual and the
  completionist work every ticket), use the fork and its needle, fetch finds, shoo the housefly and take
  perks at the Pass in their own order of taste; the completionist joins the policy matrix. The fork's
  four rows and the tip jar are sold (the jar from the third certificate, $3,000 and $6,000). A tip is
  seconds of the income of the ten minutes before it prints, the time before a young shift counted as
  nothing. The payback estimate reads the player's last two minutes of play, and the standing of the
  last ten minutes (D137). The bots' route planner leaves a spot it is wedged in beside the Pass
  furniture. Result (docs/BALANCE.md): every gated band met on every seed; the novelty gap is gated now
  (median 2:37-4:16, longest 11:39-13:38); a ticket every 6:34-6:42; the brush at 3:06-3:37; the worst
  payback 2.9 times its half hour's median (limit about 3).
- Tests added in the step: tests/rules/stuck.test.ts (no order of purchases leaves the player stuck:
  twelve random games to the last sprinkle, 8 s), tests/content/flags.test.ts (every flag set is read,
  every unlock has a trigger), tests/tools/policies.test.ts (perk tastes), tests/tools/nav.test.ts (the
  planner gets out from every standable spot around the Pass), the habits in
  tests/tools/yardstick.test.ts, the play window in tests/rules/timeclock.test.ts, the planned-cells
  cache in tests/rules/candy.test.ts. The never-stuck test found that lighting a fuse rebuilt a set of
  every pop still to come, quadratic in a burst of fuses; the planned cells are now a cache kept by the
  planner and the popper (sweeping the whole donut in one tick: 34 s before, 0.09 s now; the balance
  runs' purchases are identical byte for byte).

- Order tickets on screen (D138): the rail at the top left of the HUD (pale green guest checks with
  red rules, typewritten, a torn edge; each prints in 250 ms in six steps, is spiked when filled and
  dropped when swapped or gone; reduced motion fades instead), its progress, star and tip; the tutorial
  prompts (pluck, pour, buy and tile, each until its action has been done once; the first three ahead
  of the Pass's locker reminder); the tickets screen (T, the pad's RS, or Interact at the rail): the
  rail as cards with the order, the zone, the note, progress and a Swap button that counts down its
  minute, then the spindle of filled tickets; the compass marks the nearest work for the first ticket
  with a target (a colour ticket's zone, a marked find); the printer's chatter as a ticket prints and
  the service bell as one is filled; the checks hanging at the Pass show the rail live. Interact at the
  Pass offers the nearest prop where their reaches overlap. Tests: tests/rules/ticketdata.test.ts (the
  text of every ticket in both languages, prompts, targets, the swap button), the ticket limits in
  tests/content/strings.test.ts, tests/rules/interact.test.ts (the nearest prop), tests/e2e/tickets.spec.ts
  (real keys and clicks; passes in 2.8 min), the screens 'rail', 'tickets', 'tickets-tr' and 'pass-rail'
  (docs/screenshots/m4/), and the printer and bell in tests/sound/bank.test.ts. A tip under a cent is paid
  without a "+$0.00" pop (the first-minutes real-input test caught it).

- Gold Stars, house rules and milestone ceremonies on screen (D139): the stars tag beside the wages
  (hidden until the first star; the stars free to spend; "+n" as they come; the first star's hint about
  the chalkboard); the house rules chalkboard, an A-frame on the open side of the Pass whose slate shows
  the free stars and the rules in force (Interact offers it at the Pass only, and never where a shift
  starts); its screen (in force, on offer, still to come; each rule's text with the numbers from its
  row; take and put back by click or Enter, the button saying why not; chalk and eraser sounds); the
  milestone ceremonies (a check banner under the counter, every wheel turning once, a fanfare and an
  80 ms hit-pause; less than a minute after the last, only the wheels and a ratchet; with reduced
  motion no hit-pause, a fade and a glow); a save soon after a milestone or a rule. The board is solid
  and changed the reference player's path at the Pass, so its fixtures and every M4 screenshot changed,
  and a Glazier test now runs up to the last sprinkle from the far side (D139). Tests:
  tests/rules/perkdata.test.ts, tests/rules/milestonedata.test.ts, tests/rules/interact.test.ts (the
  board's reach), tests/e2e/perks.spec.ts (real keys; 57 s alone), the screens 'perks', 'perks-tr',
  'milestone' and 'pass-board' (docs/screenshots/m4/, all eight retaken), the four new sounds in
  tests/sound/bank.test.ts.

- Finds, the Lost & Found and the dowsing fork on screen (D140): each uncovered find drawn where it was
  hidden as a small model of the object, its glint within the glint range, where the rules mark it
  seen; picked up with Interact on foot or from the Glazier's seat: it rises toward the eye and turns,
  a manila lost-property card slides in (name, line, stars, the bonus to a tenth of a percent, any
  dollars), a sting plays and the world runs at 0.6 of the pace for 0.6 s (not with reduced motion);
  hints that wait now queue in order, so the first find's follows the first star's. The finds stand on
  the Lost & Found shelf at the Pass, each in its own place, as large as the place allows; Interact at
  the shelf opens the Lost & Found screen (the count of 24, the bonuses in effect per stat, the zones
  with a tag per find and where the rest stand; the Hair apart, never placed). The fork on F comes out
  from the bottom right corner with its tines up toward the reticle, trembles and dips on each tick;
  one tick clock serves the sound (a small "tink" rising with the warmth) and the hand; its gauge says
  the warmth in a word and five segments, with the needle a dial and with the readout the distance; a
  pin and a crew report are said on screen; marked finds show on the map as manila tags. Tests:
  tests/rules/finddata.test.ts (15: the card, the screen, the bonuses, the gauge, the ticks),
  tests/rules/shelf.test.ts (every find fits its place; the first version let a die stand 3 cm into
  the side of the shelf and neighbours overlap, now fixed), tests/rules/interact.test.ts (the shelf,
  the pickup on foot and from the seat), the fork from the seat in tests/rules/finds.test.ts,
  tests/e2e/finds.spec.ts (real keys; 1.3 min with two workers), the screens 'find-card', 'lostfound',
  'lostfound-tr', 'pass-shelf', 'fork' and 'map-find' (docs/screenshots/m4/, opened), the sting and the
  tick in tests/sound/bank.test.ts.

- Popping candy on screen (D141): each piece drawn as its own model among the toppings (four fused
  granules, pink, blue and white, the size of the toppings around it, a glint now and then) and painted
  in their mixed colour in the far field; a chain's wave: per pop three sparks and a burst, and pieces
  its blast took blown off up and away; sparks, bursts and blown-off pieces held to rates under their
  pools, merging what is over a cap into fewer, larger effects; each pop heard on its own up to 12 a
  second, then a crackle that follows the pops a second; with reduced flashing no bursts, dimmer sparks
  and a gentler glint. The flash test: frames captured at 60 a second with the camera still while a
  chain fires, measured by a meter of the brief's flash definition (tools/flash.ts; 1 flash a second
  with the setting on, 2 with it off; the limit is 3). Fixed on the way: the spark shader did not
  compile (an undeclared camera uniform). Tests: tests/rules/pops.test.ts (the caps at four frame
  rates, merging, the blast square), tests/tools/flash.test.ts (the meter on made frames and the PNG
  reader), tests/e2e/candy.spec.ts (the chain and the flash test; about 1.2 min and 1 min), the
  candy model key in tests/content/tables.test.ts, the pops and the crackle in tests/sound/bank.test.ts,
  the screen 'candy-chain' (docs/screenshots/m4/, opened).

- The small moments on screen (D142): the giant hand brings the coffee mug in over a spot near the
  player and the key light dims; a drop swells at the rim, lets go and falls with its shadow gathering,
  and splashes into a crown of droplets and a coffee puddle over the tiles it took, which dries to a ring
  and fades; the drip now falls in the rules too (it lands 150 ticks after the lift; schema 4 keeps a
  drip on its way). The housefly (0.24 m) flies in buzzing, lands a few steps off, sits and fidgets as
  long as it takes, and flies off when walked up to, leaving its tip; a fly never lands among the Pass
  furniture (a rule change: `propAt`). The lunch rush hangs a tag under the rail until the ticket it
  doubles prints, stamped, and rings the bell twice. HUD pops and a first hint for the drip and the fly;
  nothing counts down. Tests: tests/rules/moments.test.ts (21), tests/e2e/moments.spec.ts (the drip, the
  fly walked up to with the W key, the rush, each checking that nothing on the HUD reads like a clock;
  2.7 min), the sounds in tests/sound/bank.test.ts, the screens 'drip-fall' (the giant hand and the mug
  overhead, the drop under the rim), 'drip' and 'fly' (docs/screenshots/m4/, opened). MOM-001 to 005 are
  done.
- Balance after the moments (D143): a payback longer than a whole game counts as none; the ant rate is
  judged from the colonies with work in reach now; tip jar 2 $4,000 (was $6,000), the zone bonus 20%,
  30%, 40% (was 10%, 20%, 30%), tile bonus 2 $12 (was $15). The house seed meets every gated band; the
  matrix misses on seed 33 only (the posts-to-Glazier gap, 18:48, and tile bonus 2 at 3.1 times; at
  eb07dd01 it missed on 33 and 44); 11 of 20 more seeds meet every band (9 before). The five causes
  of what is left are in D143 and are the refit's job.
- The ticket radar, the straggler glow, a colony on the move and the fork at popping candy on screen
  (D144). The radar marks on the compass the nearest place each ticket on the rail can be worked,
  named by its table. Compass labels sit beside icons on their bearings, keep their side, and are left
  off where there is no room; the tests check that no label touches another label or icon. Stragglers
  in a tile with a tenth or less left light up: a gold halo on the glaze about each piece near, a gold
  tint by what is left far off, steady with reduced flashing. A colony that moves itself is carried
  there, a little off the glaze, with a file of ants behind it, a soft sound and a first hint. The
  fork at candy needed only a test and a shot. Both perks are sold now, so every M4 perk is offered.
  The search for the nearest chain big enough, which walked every vein twice a second (4 to 18 ms),
  now walks lodes worked out once per world (0.05 to 0.25 ms; identical answers on 4,199 random cases
  and identical balance runs). The policies list the two perks last (a bot needs no help finding
  things); casual, cheapest-first and random take them as they come, and fall a little behind (casual's
  reported pace band 1.52x to 1.59x, limit 1.53). The balance report no longer lists unchanged text
  measures as changes. Tests: tests/e2e/perkview.spec.ts (four), the radar's places in
  tests/rules/ticketdata.test.ts, the shots 'straggler-glow', 'ticket-radar', 'colony-move' and
  'fork-candy' (docs/screenshots/m4/, opened).
- The Employee Handbook (D145): H opens it (the pad opens it from the break card's new Handbook
  button); 29 pages in the order a shift meets the systems, the first nine from the start (the
  employment contract among them, management's third voice beside the tickets and the rules), the rest
  issued as each system appears (a stat, the first star, the first find, each moment, the first candy
  zone's certificate), the rest of the binder folded into one line of the index. The controls page
  shows every control as bound now, keyboard and mouse beside the gamepad. Each page explains its
  system in a few plain lines, with the shift's own numbers (perks included) and keys, and most end on
  management's numbered rule, typed apart as a memo. A new page has one hint and a still dot in the
  index and on the break card until it is opened; pages read are kept with the save. The hint is a
  notice that waits behind any hint about what just happened and names every page issued while it
  waited (`Hud.queueNotice`, ui/hintqueue.ts). Up and down read
  on (a long page scrolls first), left and right turn. Fixed on the way: B that closed a screen opened
  from the break card also ended the break (`Screens.navTaken`). Tests: tests/content/handbook.test.ts,
  tests/rules/handbookdata.test.ts, the save field in tests/rules/uilogic.test.ts,
  tests/e2e/handbook.spec.ts (three, by real keys, clicks and gamepad buttons), the shots 'handbook',
  'handbook-tr', 'handbook-contract', 'handbook-page', 'handbook-page-tr' and the break card's
  'pause' and 'pause-tr' (docs/screenshots/m4/, opened). A content test now fails if a planned unlock
  or moment is built without a page.
- The whole browser suite, run after the handbook (D146). Three time-away tests had drifted with the
  two-hour fixture: the player rides the Glazier at 2:00 and it coasted after loading, and the one
  suction post had just cleared its circle. Their stage now moves the idle post on the map to work and
  lets the Glazier stop first, with every check kept. The moments tests and the colony test now wait
  for the hint line to clear after their purchases (`hintsDone` in tests/e2e/stage.ts). Then all 112
  browser tests passed (27.5 minutes), and `npm run check` (10 of 10 steps, 181 s).
- The balance refit before the exit (D147). Rows changed:
  - tile bonus 2 $9 (was $12), tip jar 2 $3,000 (was $4,000), zone 6's certificate $55,000 (was
    $40,000), scraper width 4 $350 (was $400);
  - the suction posts need three busbots (was two), and post count runs $80,000 to $500,000 (was
    $100,000 to $600,000);
  - the Glazier needs vac suction 5 (was 3).

  Also in this pass:
  - The payback estimate judges the fastest tool on foot on all the window's time on foot. A new
    brush's levels no longer read half as well while it takes over from the tweezers.
  - The start band now gates both ends of "a minute or two" (60 to 120 s). Cheaper first tweezers
    levels had opened at 24.6 s and passed the old band, which checked only the top. The tweezers stay
    at $0.20.
  - The D137 test compares each rule with itself across the pause, and a new test covers the takeover.

  Result: `npm run balance` meets every gated band on every seed (two misses on seed 33 before). The
  longest gap between new things is 13:18 at most (was 18:48). Seeds 101 to 120: 14 of 20 meet every
  gated band (11 before).
- The real-input layer (D148): `tests/e2e/opening.lock.spec.ts` plays the first 15 minutes of the house
  seed through the real interface, and `npm run check` plays its first five.
  - The player is `tests/e2e/hands.ts`, the reference bot's plan on foot, acting with Playwright mouse
    and keyboard events only:
    - pointer-locked aim, the left button, W, Shift and S, the number keys;
    - Tab and clicks on Buy in the Supply Locker;
    - E and clicks at the house rules board.
  - Time: the display loop is frozen, and a hook runs the game's own frame function a set number of
    times.
  - The hands read the shift through read-only hooks. They ask the reference rules what to buy, which
    perk to take, which tool a ticket asks for, and how much a brush disc covers. The ticket habit and
    the disc count became plain functions in `tools/balance/bot.ts`; four runs gave the same
    fingerprint before and after.
  - Human time is the model's (share, bank, idle, visits, reading). Where the view cannot look down at
    the feet, the hands step back.
  - The test follows the tutorial tickets in order and checks the first-minutes bands (now one table in
    `tools/balance/bands.ts`, `FIRST_MINUTES`).
  - Against the reference at minutes 5, 10 and 15:

    | Minute | Removed | Earned | Purchases |
    | --- | --- | --- | --- |
    | 5 | 758 / 795 | $9.28 / $9.30 | 12 / 12 |
    | 10 | 2,825 / 2,900 | $34.27 / $34.73 | 20 / 20 |
    | 15 | 6,251 / 6,381 | $85.19 / $85.70 | 29 / 30 |

    The brief allows 20%. earlySweep was taken at the board at 13:21 (reference 13:12).
  - The first runs found three places where the hands had left the bot's plan:
    - the hand order on the rail;
    - the disc count over the tile's edge;
    - moving on after a stroke that took nothing.

    All three are fixed in the hands.
  - Wall time: 2.9 minutes for the fifteen, 1.4 for the five. The stub-gamepad opening (VER-033) comes
    with M6's gamepad pass.
- The Hair on screen (FIND-009 done): `screens.spec.ts` 'hair' and 'hair-far' sweep the nine tiles round
  it with the crew (which uncovers it and reports nothing), then look at it from 2.5 m (a thin dark line
  on the swept glaze, no glint, no marker) and from 6 m with the full fork held out (a faint hairline;
  the gauge reads HOT, 6 m). The house donut hides it in zone 8, Coconut Flats.
- The ledger's pace rows were read again from `docs/BALANCE.md` after D147; PACE-025 (share at 2:00,
  gated over the 122-minute horizon) is done. MS-013 and MS-014, missed at the M3 exit, carry its
  evidence.

- The M4 exit's two independent reviews and their fixes (D149):
  - The simulation rules, saves and balance tools: no defect in saves (459 save-and-load round trips in
    full bot runs, none diverged), the count, money, stars or perks; two in the ticket rules, fixed.
    - A ticket whose target ran out in the certified zones was taken down for good, though the next
      certificate brought the target back. It now goes back into the deck next in line and is dealt
      again once its target is back; it is taken down only when the whole donut can never give it.
      Tutorial tickets wait on the rail.
    - A chain ticket counted a chain lit before it printed, and was taken down while the player's own
      chain burned through the last vein big enough. It now counts chains from the fuse number at its
      print, and a burning chain big enough keeps it on the rail; burning pieces are not counted as a
      chain to come.
    - A filled ticket can no longer be swapped in the frame it was filled.
    - Tests: tests/rules/tickets.test.ts, 28 (five new; each of them fails on the old rules).
    - The balance: every gated band met on every seed. Traced run by run, the two chain fixes are what
      moved it (seed 33's chain30 is filled by the chain that was burning, seed 44's chain40 by the next
      chain instead of an older one, and the review's own example, casual's chain30 at 92.8 min on the
      house seed, is filled 22 ticks later); no ticket ran out in the steady or casual runs to 2:02.
  - The interface and glue: two low findings and four suspicions fixed (the real-input test's minute
    totals read on time and asserted; the Lost & Found count through the string table; hints, a rising
    find and banked candy bursts cleared on a new shift, a load or reduced flashing; the layout check
    now holds aria-hidden parts to the 12 px floor and the screen).
  - Two screen stages had drifted with the 2:00 fixture: its last minute has the flies earning, so the
    panel and the Time Clock show "Other"; the rows carry `data-who` and the stages check them by who.

### M4 exit
- The two independent reviews (fresh subagents with no part in the build, one of the rules and saves,
  one of the interface and glue) and their fixes are listed under "Done in M4" above (D149; commit
  8225a154).
- Screens looked at: `docs/screenshots/m4/README.md` (tickets and the rail, the perk board, a milestone,
  finds, the fork, the Hair, the Lost & Found shelf, candy, the moments, the handbook; Turkish copies).
- `npm run verify`: all 12 steps passed in 2,113 s on 2026-12-11 (`docs/VERIFY_REPORT.txt`): 401 rule
  tests with 1,000 find seeds, the content tests, the model players and the policy matrix with every
  gated band met, the sound bank, the budgets in Node and in the browser, and 115 browser tests. The
  balance step reproduced the committed `docs/BALANCE.md` exactly (only run times and row order in
  `docs/balance/runs.csv` differed), so the committed report stands.

### Done in M5 (exit met 2026-12-19)
- M5b rules (D150-D153): the Fan Remote (a gust down a strip ahead, called by G or by holding use with
  the remote or from the Glazier's seat; a cooldown, not a resource), the trained flies (the swarm that
  follows multiplies the tool's own take from beside and behind; flag training parks it on a flag as
  crew, also while away; the swarmSplit perk), Last Call, the last sprinkle and the ride home, the bell
  and the review, save schema 5 with its migration. Tests: `tests/rules/fan.test.ts`, `flies.test.ts`,
  `endgame.test.ts`, the schema 5 round trip and refusals.
- M5b screen and ear (D154): the gust drawn (wind strips, the spray off the whole width, the fan's
  blades blurring overhead; the camera can now look straight up at it), the swarm and the flag drawn
  (flies seen from above; the pennant turns to face the player), the fan's key filling on the tool bar
  as it comes round, plain refusals, the fan hint, icons for every tool and late group, the gust rush
  and the swarm's loop. The parked swarm is crew on every report (D155): its own row on the rate panel,
  the Time Clock and the away receipt. Tests: `tests/e2e/fan.spec.ts` (a gust by real keys and a click,
  the key's charge, the refusal), `tests/sound/bank.test.ts`, the away and rate-row tests; screens
  `gust`, `ceiling-fan`, `swarm`, `flag` looked at.
- M5b balance (D156): the model players call their share of the gusts the cooldown allows along the
  fullest strip ahead, keep the swarm with their hands, plant the flag with the swarmSplit perk or once
  their hands are down, and at the end ride home, pluck the last sprinkle and ring the bell; the runner
  stops at the ending and records Last Call, the last sprinkle alone and the finish. A whole game plays
  in about 11 s (`node tools/balance/try.ts steady 480 house 10`).

- M5a so far (D157-D160): the runs go to the bell, with the finishing bands gated (D158); a fan order
  is filled by the gusts (D157); the late catalog re-planned in fewer, bigger levels (the Glazier, the
  fan, the late busbots, posts and swarm, tips; D159) and refitted to the planned times. Reference,
  five seeds: the bell at 4:21 to 4:30, 29.0% to 31.2% at 3:00 and 70.4% to 79.3% at 4:00, the
  catalog bought out between 89.1% and 91.8% of the donut (both near their bands' edges), the
  player's own work at 53% or more in every half hour; payback medians 18 to 22 minutes from 3:30 to
  4:00 (they were about 50).

- M5a since (D161-D165): seniority, a second pay item, posts two at a time and the fan back in the
  brief's 3,000 to 8,000 a second (D161); party orders and a deck dealt from the top, so that about a
  quarter of a complete run's stars lie off the reference's way (D162); the second half re-planned
  around the brief's arrival times (the Glazier at 2:06, the flies at 3:00, the fan at 3:40) with more
  late levels, prices refitted, the tip jar back on the zone 4 certificate in bigger steps, party orders
  at 9 stars (D163); the reference rides the tubes and the zipline (D164) and finishes a zone's last
  pockets on foot before the Glazier drives on (D165). House seed (`npm run check`): the bell at 4:18,
  30.7% at 3:00 and 79.5% at 4:00, the catalog bought out at 83.7%, every gated band met; the open
  bands are payback.rise and removal.rising.

- M5a since (D166-D167): the late catalog reshaped round the fan (the fan and its six levels at $50M),
  the swarm in even steps at the flies' $10M, seniority in nine levels, a sixth Glazier hopper level,
  busbot speed and post pull in four (232 levels), prices from a seventh fitting round (D166); the
  Glazier's levels and the swarm's follow gain judged on the last ten minutes while a zone's last
  pockets are finished on foot (D167). Twelve seeds (reference to the bell): the bell at 4:17 to 4:27,
  72.2% to 81.1% at 4:00, the last purchase at 83.3% to 86.4% of the donut, the median purchase gap
  after 3:00 84 to 112 s, the Glazier at 1:59 to 2:11, the flies at 2:57 to 3:08, the fan at 3:31 to
  3:44, no payback outliers on any seed; every gated band met on the five matrix seeds. House seed
  (`npm run check`): the bell at 4:27, 26.7% at 3:00 and 72.2% at 4:00, every gated band met; open:
  novelty.max (15:55) and removal.rising.

- M5c so far (D168-D171): time of day follows progress (four stages by share removed, eased over 6 s,
  never below nine tenths of the morning's light); Last Call on screen (soft beacons on every unfinished
  tile, the stragglers glowing, the map's list of what is left nearest first, a ranked banner and three
  bells); the last sprinkle staged (the banner and the ride home or a waypoint, the flies leaving, no
  placing until the bell, the spotlight narrowing to it, "Pluck the last one", 1.2 s of silence after
  the pluck and then the bell's call, the bell offered at the Pass from the end on). Tests:
  `tests/rules/daylight.test.ts`, `lastcalldata.test.ts`, `finale.test.ts`; screens `day-morning`,
  `day-lunch`, `day-golden`, `day-closing`, `last-call`, `last-call-map` (and Turkish), `last-one`,
  `last-spot`, `last-plucked` looked at.

- M5c, the ending (D172-D177): the progress record and the receipt's figures kept at the bell, in save
  schema 6 (D173). The ending is staged with the mechanics intact (D174). The giant hand comes down to
  the rim on the side the player faces, sized by its distance. The plate goes up, turned, and is set
  down: the room moves round the fixed plate, and with reduced motion it stays still. The bell goes
  first at Interact while it is due, and its call is taken down once it is rung. At the bell the rail's
  tickets come down as gone, and the last ticket, TABLE 7 with the customer's line, prints on the
  heads-up rail and the Pass's rail (D175). The receipt of the run comes up at 10.5 s with the credits
  rolling over it. It holds the order and its stamp, the shift clock, the ledger, the sprinkles by type
  and by source, wages and distance, the dotted graph, the review card and the credits with the maker's
  placeholder. Escape puts it away and the Time Clock reprints it; the compass steps aside under every
  screen (D176). The Hair found after the ending amends the review (D177). D172 checks the
  waiting-busbots budget's floor by its purpose. Tests: `tests/rules/ending.test.ts`,
  `receiptdata.test.ts`, `finale.test.ts`, `endgame.test.ts`, `serialize.test.ts`;
  `tests/e2e/ending.spec.ts` (the bell, the hand, the lift, the ticket, the receipt and its roll,
  Escape, the reprint, Turkish, the Hair after, by real keys and clicks; reduced motion). Screens
  `last-sign`, `ending-reach`, `ending-held`, `ending-lift`, `ending-letgo`, `ending-near`,
  `ending-ticket` (and Turkish), `ending-receipt` (and Turkish), `ending-graph` and `ending-credits`
  looked at.

- M5d, the continued save, Second Helping, the Staff Party Fund and achievements (D178-D183). 33
  plaques and two Second Helping badges, each a condition on the state, earned once and kept (save
  schema 7, with its quiet catch-up for older saves; D178). The fund opens at the buy-out and puts up eight
  decorations at the Pass as the wages pass their totals: bunting, balloons, string lights, a WELL DONE
  banner, a cake, records, confetti for the ending, a mirror ball. It takes no money (D179). After the bell
  the save continues; a Second Helping starts on a new donut with the perks and plaques kept and the
  catalog reset. It goes into the first empty slot, or in place of the finished shift if the player says
  so, optionally with No Crew (D180). Best times are kept per mode on the device (D181). On screen: a
  brass card that keeps clear of the rate panel and of a find's tag, plates on a board at the Pass, the
  board of commendations by Interact, a plaque chime and a party horn (D182). A Second Helping is faster
  than the first shift on the same donut, and No Crew finishes within twice the reference (D183, gated in
  the balance report, as is every plaque earned by some run of the matrix). Tests:
  `tests/rules/achieve.test.ts`, `plaquedata.test.ts`, `receiptdata.test.ts`, `seed.test.ts`,
  `clockdata.test.ts` (a crew hired gets its row at once), `tests/e2e/seconds.spec.ts` (three tests:
  the card and the board of commendations; the cards clear of the panel and of each other; the fund, the
  receipt, the best time and a No Crew Second Helping from the receipt and from the title),
  `tests/e2e/ending.spec.ts` (the Hair picked up after the ending earns its plaque). Screens
  `plaque-card`, `plaques` (and Turkish), `pass-plaques`, `ending-party`, `ending-receipt-party` (and
  Turkish) looked at.

- M5a, task 92d (D184-D190): the Glazier passes lanes already cleared and leaves a zone's leftovers to
  the crew (D184); the flag has a stated worth and the parked swarm takes 1,000 a second per unit of
  swarm, so the best-payback policy buys the flag (3:29 to 3:37) and every level before 95% (D185); the
  four-minute ceiling on purchase gaps is the best-payback policy's, as the brief words it (D186); a slower
  last hour: the Glazier's levels a tenth each, the swarm from 0.45 to 1.15, zones 8 to 10 at $1.10,
  $2.20 and $4.40, an even last hour in the plan and late prices refitted (D187); crew put on the fullest
  spot that would do (D188); the zone 6 certificate at $70,000, on its planned 1:39 (D189). The task's
  report items (task 82c) were already in place: every run goes to the bell, capped by policy, with the
  shares at 3:00 and 4:00, the finish, the expert's and casual player's limits, the matrix within twice
  the reference, the manager at least twice, the last purchase, every level before 95%, every perk, the
  rate to Last Call and the cadence to the end gated in `docs/BALANCE.md`. The late game's bands are
  still open (D190): matrix, 15 gated results missed (`npm run balance`); `npm run check` green.

- M5e, the whole-game, random-action and monkey tests (D191-D193). The whole game
  (`tests/e2e/wholegame.spec.ts`, VER-034, about 4 minutes, in `npm run verify`): the reference player's
  hands drive the live game's own loop (`window.__hts.drive`, `Game.autopilot`, frames mostly undrawn with
  `Game.skipDraw`) from tick 0 to the bell, which rings on the same tick (934,195) with the same state
  hash as the shift played headless in Node; then the last sprinkle, the bell, the ending, the credits,
  the continued save (the page loaded again, the finished card opened as saved) and a Second Helping
  start. The reference player now waits for the bell's call before ringing it, as the interface makes
  the player do (D170, D191). The random-action test (`tests/game/random.test.ts`, VER-035): the
  reference player broken every 40 s by random commands and random hands, checked for being stuck after
  every tick; three shifts to the bell in `npm run verify` (5:34 to 6:29 simulated), half an hour in
  `npm run check` (D193). The interface monkey (`tests/e2e/monkey.spec.ts` in the headless shell: three
  stretches of 75 s, from a new shift's first minute, with every system out and from the bell on, and 20 s
  of a new shift tagged @check; `monkey.lock.spec.ts`: 75 s two hours in, in full Chromium with the
  pointer lock real; VER-036): random keys, clicks, drags, the wheel, typing and resizes, the game's clock
  run between the actions (D192 also says why). One run of all five: 937 actions, no uncaught error, and
  in 70 checks Escape once, and again only if a menu was still open (52 times), always left no menu open
  ("two presses" read as at most two, D192). `advance` takes a `drawEvery` for the monkey.

### M5 exit
- Work after the review (2026-12-15 to 2026-12-19), as jobs by tier (D194, `docs/JOBS.md`): M5-1 to M5-15
  and LG-1 to LG-9, decisions D195 to D260. The second independent review's findings are fixed (D195 to
  D215) or are jobs (B8 is M6-17).
- The late game's bands (D190): every gated band met for every policy on every seed, judged two of three
  (D237); LG-9 (D255) met the last one.
- Screens looked at: `docs/screenshots/m5/README.md`, all 36 retaken or taken by M5-13 (D257 to D259): the
  gust, the ceiling fan, the swarm and the flag, the fan's footprint (gust-aim, gust-away), the four times
  of day, Last Call and its map, the last sprinkle, the ending in 15 pictures, the plaques; Turkish copies.
- `npm run verify`: all 13 steps passed in 5,400 s on 2026-12-19 (`docs/VERIFY_REPORT.txt`): 1,000 find
  seeds, the content tests, the model players, the policy matrix exiting 0, the sound bank, random actions
  to the bell three times, the budgets in Node and in the browser, and 175 browser tests with the whole-game
  test and the fifteen-minute real-input test. The matrix reproduced the committed `docs/BALANCE.md` to the
  digit (only run times in `docs/balance/runs.csv` differed), so the committed report stands (D261).

### Done in M6 (exit met 2026-12-22)
- Jobs by tier on their subagent settings (D194, `docs/JOBS.md`), from 2026-12-20 at 06:50 to 2026-12-21 at
  22:00 UTC, two at a time from the evening of the 20th (D340): M6-1 to M6-33 (the small ones in groups,
  M6-a to M6-e), M6-16b, and the exit's sweep and its three faults (M6-25a, M6-25b); decisions D262 to D402
  and D423 to D435. Beside them, five M7 jobs that kept to their own files (D391).
- Art direction applied everywhere: the glaze's material, light, tone mapping and a post pass (M6-17, D272
  to D277), the tilt-shift and the fork's needle (M6-e, D280 to D282), the tools in first person (M6-5,
  D283), the staff figure (M6-6, D284 to D286), zone outlines warped and their colours run across (M6-7,
  D341 to D344), the near and far field in agreement (M6-19, D362 to D370). Tests:
  `tests/rules/look.test.ts`, `hand.test.ts`, `tests/e2e/field.spec.ts`; pictures: `docs/screenshots/m6/`
  art, tools, staff, tilt, field and zones.
- The diner around the donut and the customer at Table 7 (M6-18, D308 to D312), and the cold open, at most
  20 s and skippable (M6-8, D302 to D307): `tests/e2e/diner.spec.ts`, `coldopen.spec.ts`;
  `docs/screenshots/m6/diner` and `cold-open`.
- Interface polish: the page's title and icon and hidden things out of the accessibility tree (M6-a, D262 to
  D264), the tool card and the compass (M6-b, D269 to D271), the type checked and set in real italics (M6-c,
  D265 to D268; M6-d, D279), the heads-up layout at 1280 x 800 and up (M6-9, D345 to D350), the interface
  made of diner things (M6-20, D357 to D361): `tests/e2e/hudlayout.spec.ts`, `diner.spec.ts`,
  `tests/content/dinerlook.test.ts`; `docs/screenshots/m6/layout` and `diner`.
- The full feedback table: 62 rows of typed content in `src/content/feedback.ts`, read by the code, with the
  shake tiers and a measured "no full-screen flash" (M6-21, D395 to D402); every row fired and its sights
  and sounds recorded, the caps at late-game rates (M6-16, D423 to D428; M6-16b, D430 to D433):
  `tests/e2e/juice.spec.ts`, `feedback.spec.ts`; `docs/screenshots/m6/juice`.
- Music moods: the late-night diner band at the jukebox, Off and three moods, the kit made in a worker
  (M6-22, D287 to D291; M6-11, D293 to D296), and the mix: five volumes, the limiter, the voice cap (M6-10,
  D313 to D319): `tests/sound/band.test.ts`, `tests/e2e/jukebox.spec.ts`, `audio.spec.ts`;
  `docs/screenshots/m6/audio`.
- The Turkish complete and read through (M6-12, D332 to D338): `tests/content/strings.test.ts`,
  `signfit.test.ts`, `fragments.test.ts`, `tests/e2e/turkish.spec.ts`; `docs/screenshots/m6/turkish`. No
  native speaker has read the jokes yet.
- The whole comfort set from the first minute: the comfort controls (M6-23, D321 to D331), colour-blind mode
  (M6-13, D297 to D301), a settings test for every option (M6-14, D351 to D356), the compass's marks told
  apart by shape and the busbots' turn said in words (M6-25b, D434, D435): `tests/e2e/comfort.spec.ts`,
  `colourblind.spec.ts`, `tests/content/settingstests.test.ts`; `docs/screenshots/m6/comfort`,
  `colour-blind` and `settings`.
- Gamepad through every menu, with its own glyphs, and the opening played on the pad against the headless
  reference (M6-24, D372 to D382): `tests/e2e/gamepad.spec.ts`, `padfocus.spec.ts`, `opening.pad.spec.ts`;
  `docs/screenshots/m6/gamepad`.
- The screenshot matrix (M6-15, D383 to D390): every screen and fixture moment at six window sizes in
  English, Turkish and a pseudo-locale, with the keyboard and the pad, 882 cells checked for overflow,
  overlap, text off the screen and text too small, in `npm run verify`; its inventory in `npm run check`
  (`tests/content/matrixcells.test.ts`); contact sheets in `docs/screenshots/m6/matrix`. The screens staged
  after the bell draw one frame in ten (M6-33, D292).

### M6 exit
- Work: the jobs above; the exit's sweep set 34 rows from their evidence and found three faults, fixed
  before the exit (M6-25a, M6-25b; D429, D434, D435). The exit's record is D440.
- `npm run verify`: the first run, alone on a590e84f (2026-12-21 at 21:55 to 2026-12-22 at 02:45 UTC),
  passed 12 of 13 steps; three browser tests failed and are fixed in the tests (D436, D437), and 18 slow
  tests set about twice their time (D438). The second, on cd33863d, was stopped by a restart of the machine
  after one more test had failed on a race in the test, fixed (D439). The third, alone on feb883da (from
  2026-12-22 at 04:32 to 09:45 UTC): 13 of 13 steps passed in 18,785 s (`docs/VERIFY_REPORT.txt`). The rules
  with 1,000 find seeds (716 tests, 5.5 minutes), the content tests (131), the model players (93), the
  policy matrix (157 runs in 15.7 minutes, matching the committed balance report figure for figure; only the
  run times differ), the sound checks (67), random actions to the bell three times and the budgets in Node
  (8) all passed; of the browser tests 455 passed and 4 were skipped by design (picture tests that run on
  request), in 4.7 hours on two workers; the autosave budget, alone after them, passed.
- Screens looked at: 390 pictures in 17 folders of `docs/screenshots/m6/`, each with a README, opened by the
  jobs that took them, 107 of them contact sheets of the matrix's 882 cells, which each verify takes again;
  eight cells of the first and the last run opened by the main session: the Turkish catalog at 1280 x 800,
  the pseudo-locale map at 3440 x 1440 on the pad, Last Call at 1280 x 720 and the Turkish controls at 1366
  x 768 from the first; the Turkish house rules at 1920 x 1080 on the pad, the pseudo-locale tickets at 1366
  x 768, the handbook at 1280 x 720 on the pad and the credits at 2560 x 1440 from the last.
- The user's answers in M6: "Start M6" and "Continue" (the M5 exit's demo and M6-17's), "Looks good
  continue" (the second, third and fourth waves), "Moods sound good" (M6-11), "Looks good" (the comfort
  controls), "Gamepad looks good" (M6-24) and "Sentence is right" (the disclosure's sentence on where the
  brief came from). Not answered yet: the demos of M6-20, M6-19 and M6-21.
- Demo: the page updated on 2026-12-22 at about 10:04 UTC from the build of fa95de8f, which boots in English
  and Turkish with no page errors, no failed requests and no test hooks; the message listed what is new
  since the last demo and asked again about D400, D413, TOOL-016 and the three earlier demos. No answer yet;
  the work goes on (D320).

### Done in M7
- Before the M6 exit, in the second slot (D391): M7-2 (D392 to D394), M7-9 (D403 to D411), M7-3 (D412,
  D413), M7-7 (D414 to D417) and M7-4a (D418 to D422); their notes are in the list under the status near the
  top.
- Merged 2026-12-22 at about 11:45 UTC: M7-1 (tier 2, no WebGL 2 or a picture lost while playing, D441 to
  D444), started at about 10:02 UTC beside LG-10. Without WebGL 2, or with a renderer that cannot be made,
  the title becomes a page that says why and what to do, with Reload, the language buttons and each saved
  shift's Export (D441, D442). A lost picture stops nothing: a card where the world was says so while the
  world, the autosaves, the heads-up display and the screens go on, and the picture that comes back is the
  one before it (the same draw calls and state hash, a pixel difference of 0); not back after 10 s, the
  break card comes up once with Save and reload, which reloads only once the shift is saved, and the title
  offers Reload (D443, D444). TECH-007 and VER-065 done. `npm run check` on the merge: PASS (11/11 steps,
  797 s). The job's own runs: `webgl.spec.ts` 10 of 10 (its production-build test is in the check),
  `smoke.spec.ts` 2 of 2, `saves` and `gamepad` 26 of 26, the content tests 131; on the merged tree, after
  the check, `webgl.spec.ts` 10 of 10 again (2.3 minutes). Pictures, each opened:
  `docs/screenshots/m7/webgl/` (the page without WebGL in English with a saved shift and in Turkish, the
  picture lost at work, the break card in Turkish once it is gone, the picture before and after a loss).
- Merged 2026-12-22 at about 12:23 UTC: M7-16 (tier 2, the inlets' counters after a pickup, D445), started
  at about 11:25 UTC from M7-1's commit. The rules' `pickup` event now names the place the thing had, and
  each part of the presentation that keeps something by place closes up with it: the inlets' counters, the
  colonies' carried boxes and where the sound hears a colony that moves itself. On the way it fixed a crash
  in the colonies' boxes that stopped the picture for good after a pickup, or in another game, once a later
  colony had moved itself. JUICE-005 and VER-044 have the new tests in their evidence. `npm run check` on
  the merge: PASS (11/11 steps, 1076 s). The job's own runs: `byplace.test.ts` 7 and the new case of
  `heard.test.ts`, which failed on the base and pass now; the rules with 30 find seeds (687), the content
  and sound tests (199), the random play (3); `juice.spec.ts`' counter test and `perkview.spec.ts`' colonies
  on the move, 2 of 2. Found on the way: the effects are never cleared for another game (M7-18).
- Merged 2026-12-22 at about 13:32 UTC: M7-15 (tier 3, the three tests the M6 exit's sweep found missing,
  D447), started at about 12:05 UTC. A row nearly affordable is seen on screen, with its half coin and its
  bar, in English and Turkish; a held mouse button, Enter and Space are timed and counted; the locker's page
  and scroll are checked to the pixel; and the page is hidden with the tool toggled on, and with the lane
  lock and auto-walk on, and nothing of the player moves. Two faults found and fixed in `src/ui/catalog.ts`:
  a held buy repeated every 0.133 s at 60 frames a second instead of every 0.12 s, and the locker opened
  scrolled to its focused row instead of where it was left. ECO-020, ECO-021 and PACE-050 done. `npm run
  check` on the merge: PASS (11/11 steps, 856 s). The job's own runs: `locker.spec.ts` 4 of 4,
  `comfort.spec.ts` 31 of 31, `gamepad.spec.ts`' three catalog tests, `toy.lock.spec.ts` 1 of 1, the content
  tests 131; the new tests failed before the fixes. Pictures, each opened: `docs/screenshots/m7/locker/`.
- Merged with it: M7-17 (tier 1, D448): `tests/content/planned.test.ts` fails while any row of any content
  table is still marked planned, and names the file and the row; no row is. Seen to fail with a planted perk
  (by the job) and a planted milestone (by the main session), both taken out again. The check above ran its
  content step with this test in place; typecheck and lint were run again with it. VER-022 done.
- Finished 2026-12-22 at about 13:24 UTC: LG-10 (tier 4, room on the thin band edges and the late bands of
  D190, D449), started at about 10:02 UTC. Nothing changed: 19 changed sets of tables, each measured over 30
  reference runs, and every one that widened a thin edge pushed another band out, so the tables stay as they
  are, with every gated band met. D190's late bands were looked at again and none is open. The matrix (157
  runs) exits 0 and gives `docs/BALANCE.md` figure for figure; 88 browser tests of the things that arrive
  with progress passed, with their screens opened; `npm run check` PASS (11/11 steps) on the job's tree. The
  model players' times stand as D420 has them (the bell at 4:18 to 4:26 for the steady player, 3:24 to 3:29
  for the expert and 6:14 to 6:19 for the casual one). The main session worked out the averages again from
  the raw runs, and they agree.
- The demo page was updated on 2026-12-22 at about 13:33 UTC from 12494f9b, after LG-10 (a tier 4 job). It
  carries M7-1, M7-16 and M7-15; it was started in English and Turkish, a shift begun and the locker opened,
  with no error and no test hooks. The user's opinion was asked for, without waiting (D320).
- Merged 2026-12-22 at about 17:08 UTC: M7-5 (tier 2, the gallery, D450), started at about 13:31 UTC.
  `docs/screenshots/gallery/` holds thirteen stills at 1920 x 1080 on the High preset, from the first pluck
  to the ending, each opened at full size by the job and by the main session; `tests/e2e/gallery.spec.ts`
  takes them again on request (`HTS_GALLERY_SHOTS=1`, 13 passed in 15.3 minutes) and is skipped otherwise.
  Nothing in `src/` changed. DEL-013 done. The pictures showed six faults, now job M7-19: a seam in the
  glaze through the middle of the Pass; a flat strip above the Employee Handbook, in every picture of it
  since M4, and sometimes the Supply Locker; the Fan Remote's line broken between a number and its unit; the
  tip's note over a commendation plate; the flies' flag offered during the ending; and the room's ceiling
  strips as fine lines on small round things. `npm run check` on the merge: PASS (11/11 steps, 950 s).
- Merged 2026-12-22 at about 19:26 UTC: M7-18 (tier 2, another game starts with nothing left from the last,
  D451), started at about 13:19 UTC. The fault was wider than M7-16 had seen: wipes, wet glaze, pieces in
  the air, the last shift's cards, slip and hints, a pour's rattle, the tool in the hand and the counter's
  rolling all carried into the next game. Every part of the presentation now lets go of it where another
  game is put on screen, and a game saved in the middle of a pour, a gust, a drip or a ride goes on with its
  own. No rule, saved state or `hashState` changed. A new test in Node runs the whole game on a stub page
  and compares a used page with one just opened, field by field, so a later part that forgets to let go
  fails it. JUICE-003, JUICE-005, JUICE-007, JUICE-010, JUICE-011 and UI-004 have the new tests in their
  evidence. `npm run check` on the merge: PASS (11/11 steps, 912 s). The job's own runs:
  `anothergame.test.ts` 11 and `anothergame.spec.ts` 3, all of which failed on the base and pass now; the
  rules with 30 find seeds (698), the content and sound tests (205); and 81 more browser tests, the 15 specs
  that touch what changed, run before the job's last three lines (the zipline's pulley), 11 of them again
  after. Found on the way, for M7-13: a sales slip printed just before clocking out can stand behind the
  title.
- Merged 2026-12-22 at about 21:01 UTC: M7-8 (tier 3, the graphics preset chosen by a benchmark and the
  resolution scaled, D452), started at about 19:10 UTC. On the first visit the title times the graphics for
  two seconds while its buttons work, chooses Low, Medium or High and says so; the settings show the choice
  with a "Measure again" button; at work the resolution goes down to 50% in steps when frames run long and
  comes back when there is room. TECH-058 is done. Nothing in `src/sim/` changed. `npm run check` on the
  merge: PASS (11/11 steps, 1,091 s, 18 browser tests). The job's own runs: `quality.test.ts` 27 and
  `quality.spec.ts` 8 (all three outcomes, a shift started early, the resolution down and back with no empty
  frame, a lost picture, the last sprinkle, both languages); the `perf`, `smoke`, `webgl` and `padfocus`
  specs with it, 27 of 27; the settings' and the title's tests of `comfort` and `gamepad`, 11 of 11;
  `offline.spec.ts` 4 of 4 after a change to its patience: it walks back to the sprinkles by the clock, and
  on this loaded machine the 60 s it had ran out in 1 of 4 runs of the build before this job and in 2 of 3
  of this one; it has 150 s now, and what it checks is the same. In software rendering the production build
  draws Low where it drew the tests' preset.
- Merged 2026-12-22 at about 21:18 UTC: M7-19 (tier 3, the six faults seen in the gallery's pictures, D453),
  started at about 16:48 UTC. The glaze has no line where the ring closes, at any preset; no strip of the
  page shows above a screen; a tool card's line keeps each number with its unit and stands on one line; the
  money that pops stands on the wages' own plate and covers no word; nothing is offered to be put down, and
  no prompt stands, while the ending plays; and small round things have no net of bright lines. Nothing in
  `src/sim/` changed. `npm run check` on the merge: PASS (11/11 steps, 947 s, 18 browser tests). The job's
  own runs on its last build: the `moments`, `look`, `diner`, `money`, `layout` and `screens` specs 186 of
  186; `ending`, `hudlayout`, `reflections`, `toolcard`, `fan` and `finds` 29 of 29; `holes` 6 of 6, which
  all fail on the base, and in full Chromium with the keyboard 3 of 3; the gallery taken again (13 of 13,
  before one last line of the money pop, which none of its pictures shows), of which pictures 04, 08 and 12
  changed and are committed. On the merge, with one Turkish line said better: `toolcard` 2 of 2 and
  `hudlayout` 16 of 16 again.
- Tried early, 2026-12-22 at about 21:30 UTC (the main session): a fresh clone of the branch installs with
  `npm ci`, type-checks, lints, builds twice and passes the content tests (138), with no tracked file
  changed. It showed that the production build had printed a warning since M6 that no check caught; a build
  that warns fails now (D454).
- The demo after M7-19, 2026-12-22 at about 21:38 UTC: the preview page updated from 4c2f9dcf (version
  1797975490-64c2; booted locally to the title in English and Turkish and into a shift with the Supply
  Locker open, no test hooks, no failed request, no error). It is the first demo that times the graphics of
  the player's own computer (D452), so the question that goes with it asks which setting it chose and
  whether the game runs smoothly: no figure from a real graphics chip exists yet.
- Recorded 2026-12-22 at about 22:19 UTC: M7-11 (tier 3, the ledger read through, D455), started at about
  21:07 UTC. It wrote proposals only, and nothing in the game changed. 129 open rows are done with their
  evidence and the evidence of 86 done rows is put right; MS-003 is cut with its reason; LOOP-019 and
  WORK-019 stay open with what is missing, and PACE-056 is open again (D456). The job ran the rules,
  content, tools and game tests (964 of 964 in 102 files), the `map`, `game-fixtures`, `fan` and `toy.lock`
  browser specs (7 of 7) and 60 judged balance runs. The main session read all 215 texts, checked that every
  test and file they name exists (one test was misquoted, and is put right), and played 150 whole games more
  to settle WORK-019 (D456).
- The demo after M7-13, 2026-12-23 at about 00:33 UTC: the preview page updated from 666fdf0f (version
  1797985998-eb9c; booted locally to the title in English and Turkish and played through the opening shift,
  no test hooks, no failed request, no error), with the question of the demo before it: which graphics
  setting the game chose, and whether it runs smoothly.
- The user on that demo, 2026-12-23 at about 05:43 UTC: "demo looks good but i think you need to improve
  graphics": the graphics pass, D468.

### Open problems
- Two runs of the real-input fifteen with the same code differ by a sprinkle at minute 4 and by up to
  2% later (6,251 and 6,218 removed at minute 15; D148).
  - Pointer-locked mouse moves reach the page before the next frame (a probe: 60 of 60).
  - The source is not found. A suspect is the first movement reported when pointer lock returns after a
    screen closes.
  - The margins against the brief's 20% are wide.
- No native speaker has read the Turkish jokes made again in M6-12 (D338) yet.
- The late game's bands (D190) are met, judged two of three (D237, D469), some with little room: seed 11's
  share at 4:00 (79.93, 79.98 and 78.08% against 80%), the finds on the house seed (one every 10:55, 11:54
  and 12:31 against 12:00) and the best-payback player's longest wait (3:53 against 4:00). A change to the
  rules or the tables looks at these edges first.
- The drip's share of income and the moments' thresholds are judged with the whole arc (M5); at the
  ending (M5) the moments stop with everything else when one sprinkle is left.
- On seeds 101 to 120, 6 of 20 miss a gated band (D147):
  - five open at a start median of 2:51, because their first buy is random and the two speed levels
    then come before the apron;
  - seed 107 buys vac suction 4 at 13.6 times its half hour's median, and seed 110 busbot speed 1 at
    3.5 times.

  Two weak spots remain for the runs over the whole game (M5): the 90-120 median sits level with or
  under the 60-90 one, and 1:30 to 2:00 holds only zone 6, the posts, the Glazier and sometimes zone 7.
- Tips are about a third of the house seed's income late in the second hour (a lunch-rush find order, a
  find that pays dollars and the housefly in ten minutes): M5 weighs the tip jar's last two levels.
- Read over the whole run since M5 (D158), the bands that were reported to 2:00 are gated: a find every
  10:06 to 11:01 on the five seeds; every built perk taken by some player; the casual player rings the
  bell at 6:09 to 6:17 (limit 6:30) and the expert at 3:17 to 3:27, 0.76 to 0.82 of the reference
  (limits 3:15 and 0.75). The reference's stars are in D190's list.
- A new tool's delivered lead (reported, D109, D121): the vac opens 1.25-1.64 times ahead of the full
  scraper and the Glazier 0.69-1.84 times ahead of the full vac (runs to 2:02), against 1.35-1.5 and
  1.66 by work rate. The five minutes after the unlock hold shopping, map visits to bring an inlet
  along and drives back to unload out of hookup range: on seed 33 the reference player is idle a
  quarter to a third of each of those minutes. A model player that moved the inlet to the middle of the
  stretch it is about to drive would need fewer visits; judged with the whole arc (M5).
- Friction levels are partly bought by the reference player's random fifth purchase, where the brief
  wants them bought "at a sensible moment and not by accident". Over the whole matrix the best-payback
  policy buys every level before 95% of the donut on every seed (D185), so their stated worths hold.
- The best-payback policy (which never saves for a certificate) is at 0.88 to 1.06 of the reference's
  share at 2:00 and rings the bell at 0.96 to 1.03 of the reference's time.
- The scraper arrives at 37-39 minutes on four seeds and at 29:21 on seed 44 (the tool table says
  40-50): tips, finds and the first perks bring the money forward; M5 tunes the gates.
- The catalog visits cost the steady model 13-25% of its time in the first hour (5 s + 3 s a purchase,
  about 90 purchases); a leaner first hour would help if the later bands get tight.
- A whole fill of the far field's pieces texture blocks the main thread for 0.23 to 0.75 s when a game on
  another seed is put on screen and when the colour-blind option is turned on or off (D460); a game on the
  world already there fills only what differs.
- `tests/e2e/perks.spec.ts`'s milestones test is the longest of its file: 3.6 minutes in the M6 exit's first
  verify (D438), 6.6 beside two jobs' work, of the 8 it is allowed. Since M7-13 it draws the world only
  where it looks at it.
- The thresholds of the graphics benchmark and of the automatic resolution come from the frame budget, not
  from any device (D452; KNOWN_ISSUES, M7-4b, and the playtest's seventh check): what a handheld or an
  integrated chip chooses and holds, late in a shift too, and whether a change of resolution can be seen in
  play, is not known.
- Seen by M7-19 and left (D453): the marble and the party's balloons are visibly many-sided in outline;
  faint fine lines are left on the Pass's chrome post (gallery 13); what the player carries when the ending
  starts, or picks up during it, still shows its own prompt. The layout test of the display at 150% in 1280
  x 720 failed once ("stat meets fork"), then passed every later run; a late font is suspected, not proven,
  and the test waits for the fonts now.
- The colour wave and a zone's light are faint in full frames (2.5 to 8% of the flash budget): they can be
  made stronger if the user asks (D400; M6-21's demo).
- The rules' list of removed cells for the effects drops what is over 4,096 a frame without notice (D401).
  M7-13 looked and left it: no frame of a late shift comes near it, and only the spray of the pieces over
  the limit would be missing.
- `vitest list` cannot collect the sharded find tests (they register in a loop); `vitest run` is fine.
- The `last-*` screens staged before the bell still draw every frame of their prelude. The ending's two
  browser tests draw one frame in ten in their waits since the M6 exit (D436: 2.2 and 1.9 minutes beside a
  second worker, against over 4.1 and 3.2 drawn whole), and the screens staged after the bell since M6-33
  (D292: 50 s to 1.8 minutes each). Since M7-12 most specs paint only what they look at (D472).
- With the post pass on, the canvas allocates its own default MSAA buffer, which since D280 serves only the
  tool in the hand; an R11G11B10 target would also halve the targets' memory. Weigh both with the memory
  budget in M7.
