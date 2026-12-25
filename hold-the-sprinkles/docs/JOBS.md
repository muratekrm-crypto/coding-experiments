# Jobs left, by difficulty

Every job still to do before the game is finished, from the user's request of 2026-12-15. Each job has
a tier from 1 (very easy) to 5 (very hard), and each tier runs on its own subagent setting, chosen by the
user:

| Tier | Meaning | Subagent setting |
|---|---|---|
| 1 | very easy | the smaller, faster model, default effort |
| 2 | easy | the main model, default effort |
| 3 | medium | the main model, high effort |
| 4 | hard | the main model, extra-high effort |
| 5 | very hard | the main model, max effort |

Since 2026-12-22 the main model is its newer version, as the user asked (D446).

After every big update (each milestone exit, and every tier 4 or 5 job) the user gets a demo of the
game and is asked for an opinion; what they ask for is done before the game goes on (D194).

IDs say where a job belongs: `M5` the M5 exit, `LG` the late-game bands (D190), `M6` presentation,
`M7` hardening, `S` stretch goals (only after everything else verifies).

## Tier 1: very easy

- **M5-1** Last Call starts one sprinkle late, and so does the 2% perk: "fewer than 0.5%" as an exact
  integer test (review A, finding 9).
- **M5-2** The player-share band counts the small moments in "sprinkles removed" (review A, finding 9).
- **M5-3** Ledger catch-up: rows built or met but still `todo`, and evidence that has gone stale
  (review A, finding 8).
- **M6-1** The page's title and its own icon. *Ran 2026-12-20, merged* (job M6-a; D262).
- **M6-26** Hidden overlays out of the accessibility tree: `.overlay.hidden` is only `opacity: 0`, so its
  "Click to get back to work" button stays readable to a screen reader and in every Playwright page snapshot
  (it misled D254; D256). Hide it from assistive technology while hidden (`visibility: hidden` kept in step
  with the fade, or `aria-hidden`), and check the other faded elements the same way. *Ran 2026-12-20,
  merged* (job M6-a; D263).
- **M6-27** The daylight ease's last step drawn (D259): `DaylightEase.update` (`src/render/daylight.ts`)
  returns false on the frame that finishes the ease, so the renderer never copies the stage's own light
  (0.08% short in play; a frame of six seconds or more leaves the old stage's light). Return true there, and
  let `SETTLED` in `tests/e2e/stage.ts` draw the whole ease. *Ran 2026-12-20, merged* (job M6-a; D264).
- **M6-30** Italic faces (found by M6-c, D266): four rules ask for italics (`.check-quote`,
  `.receipt-quote`, `.receipt-credit-maker`, `.map-flavour`) and no italic file is bundled, so the browser
  slants the upright face. Bundle the italic files those rules need from the same @fontsource packages (with
  `font-display: block`, in the type table and the content test), or set those lines upright; check the
  receipt and the map in both languages. *Ran 2026-12-20, merged* (job M6-d; D279).
- **M6-33** The screens staged after the bell (found when M6-d merged): every staging built on `RUNG` in
  `tests/e2e/screens.spec.ts` (the ending's reach, ticket, receipt, graph, credits and party; some in both
  languages) draws 20 frames on the High preset over up to 11 s after the bell, and `ending-receipt-tr` took
  3.8 of its 4 minutes alone and timed out with two workers while two jobs ran their own browser tests. Draw
  only the frames the pictures need (each must look the same; compare them), or mark those stagings slow,
  and record which. *Ran 2026-12-20, merged* (job M6-33; D292).
- **M7-17** VER-022: a content test that fails while any row of any table is still marked planned. Five
  tables have the flag (`src/content/catalog.ts`, `crew.ts`, `milestones.ts`, `moments.ts`, `perks.ts`), and
  since M5 no row sets it; the test makes sure none does at the last milestone. Found at the M6 exit, which
  saw that no job held it. *Ran 2026-12-22, merged* (D448).

## Tier 2: easy

- **M5-4** The heads-up display's rates after the last sprinkle: crew that have stopped still show
  rising rates for a minute; the window starts at the last sprinkle.
- **M5-5** The ending's staging: from the bell spot the party decorations hide the hand and the plate.
- **M5-6** Payback "rises smoothly": the one-fifth tolerance recorded as a decision, and the payback
  bands and their exclusions pinned in the yardstick tests (review A, finding 3).
- **M5-7c** Last Call: a beacon on every unfinished tile and a mark for each on the map (today the 512
  nearest; review B, finding 3).
- **M5-7d** One sprinkle left: say plainly that only the tweezers take it (the blocked event, the banner,
  a hint when another tool is used on it; review B, finding 4).
- **M5-7e** A lunch rush only when a ticket can still follow it (review B, finding 5).
- **M5-7f** The milestone flourish never shows a number above the true count (review B, finding 7).
- **M5-14** Browser tests that fail before verify, on the base before M5-7a too: the handbook index's
  page range, the run-log download from the Time Clock, and the layout check that finds a plaque card or
  plate off-screen while it is still fading in (`saves.spec.ts`, the screens `last-call-map` and
  `last-call-map-tr`). Fix the checks or the game, whichever is wrong, and record why. Also: in the
  ending's screens the rate panel still shows the crew working seconds after the bell, against D197;
  find whether a played ending does the same, and fix it if so.
  *Ran 2026-12-16, merged* (D213, D214).
- **M5-13** The M5 exit: `npm run verify`, the decision record for the review fixes, ledger, PROGRESS,
  commit and push; then the demo. The m5 screens are retaken with staging that finishes the tutorial first
  (the staged late screens still show its prompt and ticket and the first Gold Star hint, D252). *Ran
  2026-12-19, merged* (D257 to D261): the pictures and their staging as a job; then, in the main session,
  verify (13 of 13 steps) and the records.
- **M6-2** Small heads-up fixes: the fork shown on the tool card while held; the compass toward the true 3D
  bearing. *Ran 2026-12-20, merged* (job M6-b; D269, D270).
- **M6-3** Fonts: three bundled open-licence faces, a script that checks the Turkish letters and tabular
  numerals, no system fallback. *Ran 2026-12-20, merged* (job M6-c; D266 to D268).
- **M6-4** Tilt-shift at the top and bottom of the frame, off on the Low preset. The frame now has a post
  pass (`src/render/post.ts`, D272) on Medium and High: the tilt-shift goes between the bloom's up passes
  and the composite, as the file's header says. Low and the test preset have no post pass, so it is off
  there with no more work. *Ran 2026-12-20, merged* (job M6-e; D280).
- **M6-28** The straggler glow test measured at a fixed point of the glow's 2.8-second swell
  (`tests/e2e/perkview.spec.ts`; D260): its frames fall wherever the staging leaves the swell, and after the
  tutorial's seconds the near view changes 7.8 against more than 8. Measure where the swell is known (a hook
  that reads the renderer's time, or frames at its faintest), keep the threshold, and stage the test past
  the tutorial. *Ran 2026-12-20, merged* (job M6-c; D265).
- **M6-29** A covered hint comes back (D260): `Hud.showHint` (`src/ui/hud.ts`) writes over a hint still on
  screen, so the hint is lost; when the browser refuses the pointer right after a purchase, the purchase's
  hint (which names the new tool's key) gives way to the pointer's. Put a covered hint back in the queue
  with the time it had left, and test it. *Ran 2026-12-20, merged* (job M6-b; D271).
- **M6-31** The fork's needle toward the true 3D bearing (found by M6-b, D270): `point` in `src/sim/fork.ts`
  takes the bearing on the frosting unrolled, up to 4.5° off at 25 m and 9° at 50 m. Take it from
  `aimAngles` (`src/sim/geom.ts`) as the compass does, keep it positive to the right, and check it against a
  camera as `tests/rules/compassdata.test.ts` does; `sim.fork` is the per-tick signal the gauge and the hand
  read (no bot reads the bearing), so the saves and the balance are untouched. *Ran 2026-12-20, merged* (job
  M6-e; D281).
- **M6-32** ART-010 checked under each time of day's light (found by M6-17): `tests/rules/look.test.ts`
  holds the pieces 20 ΔE or more from their frosting and the cleaned glaze 10 ΔE or more from the covered,
  but on the table's colours, not as lit. Compute the same contrasts after each stage's key, fill and
  ambient light (`src/content/daylight.ts`, `src/render/rig.ts`) and the tone curve, for every zone, and fix
  any colour that falls short (D168's floor holds); then ART-010 is done. *Ran 2026-12-20, merged* (job
  M6-e; D282).
- **M6-16b** The last caps at late-game rates (VER-045, D425): confetti from two zones finished together, a
  merged wipe's span of 6 tiles, the inlets' 8 counters, the pour's 6 pieces a frame and the stars' pop,
  each shown through the recording interfaces, and fixed where one drops; its final runs of `feedback`,
  `juice`, `audio` and `perf` are also M6-16's on the merged tree. *Ran 2026-12-21, merged* (job M6-16b;
  D430 to D433): three caps fixed (confetti, the wipe's span, the instant pour's sound) and two shown (the
  counters, the stars' pop); a counter fault found on the way is M7-16's.
- **M6-25a** The M6 exit's ledger sweep, read only: for each open row in M6's scope (ART-001, UI-001,
  CMF-027, CMF-038, and the rows whose rest came in M6: GLO-003, WLD-003, WLD-007, WLD-017, WLD-030,
  LOOP-016, TOOL-016, PACE-050, TECH-042, MS-003), the evidence from the merged work, or what is left and
  which job takes it; drafts of MS-019's and MS-020's evidence. It runs no browser tests, beside M6-16b, so
  that M6-25's verify still runs alone (D391). *Ran 2026-12-21, reported* (job M6-25a): 34 of its 36
  proposals applied, CMF-038 kept open (D429; MS-019's and MS-020's wait for M6-25's verify); its three
  faults are M6-25b's and three missing tests M7-15's.
- **M6-25b** Three faults the M6 exit's sweep found (job M6-25a), fixed before the exit. On the compass
  strip an inlet and a suction post are the same unlabelled circle, aqua and cherry, told apart by colour
  alone (CMF-027; `src/ui/hud.css` `.compass-mark.inlet` and `.post`, `src/ui/hud.ts` `updateCompass`): give
  the post a shape of its own, as the map's glyphs do, with a picture. Two achievement lines write "gold
  star" in lower case (GLO-001: `ach.firstPerk.line` and `ach.firstPerk.how`; the Turkish checked too). A
  busbot that finishes its block with no planner is heard everywhere (the `botDone` beep) but seen only
  where it is in view, or later on the map's "Block done" (CMF-038): a line on the heads-up display when it
  happens, in both languages, named in the row's sights, and a content test that every row with a sound
  names a sight (`tests/content/feedback.test.ts`). *Ran 2026-12-21, merged* (job M6-25b; D434, D435): the
  compass's marks apart by shape (a ticket's too), the busbot's line on the hint line, Gold Star.
- **M6-25** The M6 exit: screenshot matrix clean, settings tests, sound checks, real-input and gamepad tests
  green; commit; then the demo. Notes from M6-24: `npm run check` takes 1.6 to 1.9 minutes more for the
  opening played on the pad (D378); `tests/e2e/handbook.spec.ts`'s 'a page is issued when its system
  appears' waited on a hint for up to 20 s of real time and was flaky beside a second worker; it now waits
  in display time (D382). Note from D382: M6-24's merged-tree run beside two jobs' browser tests took 1.3
  hours, a drawn frame about 1.5 s, and six tests failed on the load alone (five changed by D382);
  `tests/e2e/perks.spec.ts`'s milestones test ran out of its four minutes once there and passed on the
  re-run. Notes from M6-15: `npm run verify` runs the screenshot matrix with the other browser tests
  (`tests/e2e/matrix.spec.ts`: 882 cells, 14 minutes on two workers, D389), and its inventory test fails
  when a screen, interface class, overlay, settings tab or fixture is added and not listed in
  `tests/e2e/matrixcells.ts` (D383). Note from M7-2: `tests/e2e/saves.spec.ts`'s 'without storage the title
  says so ...' failed from M6-24's merge to M7-2's: its `.title-note` locator met the title's new sound note
  too; it now names the note it means. Notes from M6-21: `tests/e2e/juice.spec.ts` takes about 57 minutes on
  one worker (its shake tiers 12, its three flash sessions about 18); the flash meter counts each pixel's
  swing toward one swing of a window (D398), so reduced-flashing figures can only drop from those recorded
  before; a full-screen flash is measured on the view's light (D397). *First verify 2026-12-21 to 22* (main
  session): 12 of 13 steps; three browser tests failed and are fixed in the tests (D436, D437), and 18 slow
  tests set about twice their time (D438); the verify runs again on the fixes. *Second verify 2026-12-22*:
  stopped at 04:04 by a restart of the machine, 73 browser tests in, after one more test failed on a race in
  the test, fixed (D439); it runs again. *Third verify 2026-12-22, exit met* (main session; D440): 13 of 13
  steps passed in 18,785 s on feb883da; MS-019 and MS-020 done; the demo followed.
- **M7-1** No WebGL, or a lost context: plain words and recovery instead of a blank page. *Ran 2026-12-22,
  merged* (job M7-1; D441 to D444).
- **M7-2** Away progress against a clock that jumped a year either way. *Ran 2026-12-21, merged* (job M7-2;
  D392 to D394).
- **M7-3** Out-of-scope and originality audit: no network, accounts, telemetry or ads; the name check;
  everything made here. *Ran 2026-12-21, merged* (job M7-3; D412, D413).
- **M7-4** The deliverable documents: README, KNOWN_ISSUES, PLAYTEST, CREDITS, DISCLOSURE, STORE_PAGE_DRAFT,
  and the final BALANCE. Note from M7-3: the fonts' licence text does not ship with the build. Each woff2
  keeps its copyright line and the licence's address, and the in-game Credits name the three families with
  their licence, but `dist/` holds no licence file, where OFL 1.1's second condition asks each copy to carry
  the copyright notice and the licence. Ship the SIL OFL 1.1 text with the families' copyright lines (a file
  in `public/`); then add the new file to `tests/content/offline.test.ts`' list of the build's files, with
  its reason (D412). `docs/NAMECHECK.md` holds the name check, for DISCLOSURE (D413). Split on 2026-12-21:
  M7-4a writes README, PLAYTEST, CREDITS (with the fonts' licence text), DISCLOSURE and STORE_PAGE_DRAFT
  (*Ran 2026-12-21, merged*, job M7-4a; D418 to D422); M7-4b writes KNOWN_ISSUES after M7-13 and the final
  BALANCE after LG-10, and brings the others up to date. Note from M7-7: PLAYTEST's words for the overlay
  and the run log are in D414 to D417. Notes from M7-4a: the README gives verify's last full run (5,400 s on
  2026-12-19) and the steady player's 4 h 20 min, and the store page the three model players' times: write
  them again from M6-25's and M7-6's runs and from the final balance report. Opened from the disk
  (`file://`), the build stays blank (Chromium refuses its module script there; the README says so): one for
  KNOWN_ISSUES. `tests/content/readme.test.ts` fails when the README does not name a folder of `src/`,
  `tools/` or `tests/` or an entry of `docs/` (KNOWN_ISSUES.md takes its line in the README's map as it is
  written), and `tests/content/offline.test.ts` when `public/` holds a file its `PUBLIC` list does not
  (D422, D418). Notes from M6-25a: KNOWN_ISSUES states each item no person has checked yet (VER-005:
  `docs/PLAYTEST.md` lists them), TOOL-016's feel and the Turkish jokes among them, and MS-003's shortfall
  (D429); the open problems in `docs/PROGRESS.md` hold some from M4 and M5 that later work may have settled:
  judge each before it goes in. Notes from M7-1, for KNOWN_ISSUES: what was not tried is a real driver
  reset, a switch between two graphics chips, Chrome blocking WebGL for a page after repeated losses,
  Firefox, Safari and phones; every loss and failure was simulated (`WEBGL_lose_context`, `getContext`
  answering null, `getShaderPrecisionFormat` answering null), and a loss while the world is being built is
  handled but not tested (it cannot be timed). A browser with only WebGL 1 gets the page without WebGL
  (D441). Notes from M7-8 (D452), for KNOWN_ISSUES, what only a real graphics chip can show: whether the
  benchmark's thresholds are right (first on the brief's floor, four cores and integrated graphics at 1280 x
  800); whether the title stands for a whole shift (its view cost about as much as the dearest of six others
  at the start of a shift; late ones were not compared); whether a change of resolution is seen in play; how
  long a timed frame is held up; whether a chip that slows down when idle still reads as slow after the
  second look; and that on a display above 60 Hz nothing is scaled to reach its rate. Browsers that hide the
  graphics device's name may not notice another device. A player whose Quality is on Automatic is timed once
  on the first visit after an update. Notes from M7-19 (D453), for KNOWN_ISSUES: the strip above the menus
  was seen, and its cure tested, in software rendering only; the marble and the balloons are many-sided in
  outline, and faint fine lines are left on the Pass's chrome post. Notes from M7-11 (D455, D456), for
  KNOWN_ISSUES: the scraper comes up to 4:28 before the brief's starting value of 40 minutes (TOOL-006,
  D212); zones 6 to 10 pay less than its starting values (ECO-002, WLD-026); MS-003 is cut; the tight
  bands of D469; only Chromium was tested (TECH-006); the maker's name in the credits
  is a marked placeholder (`credits.maker`); the casual player is the largest single source only narrowly in
  its worst half hour (48.7% against the ants' 47.0%, PIL-003). For BALANCE: it does not state the
  assumptions about the model player yet, nor its habits. Notes from M7-13 (D462, D463), for KNOWN_ISSUES:
  the pace was measured with model players, who know where everything is (their first purchase comes at 12
  seconds); how long a first-time player takes, who reads, looks around and gets lost, and whether any
  stretch bores them, has not been measured (`docs/PLAYTEST.md` asks). An earlier save brought forward does
  not say that levels were paid back or perks put back (only saves from development builds). A candy chain
  burning when the player leaves goes off all at once on return, and is paid correctly. Lag as a hand feels
  it was not measured, and a key let go while Cmd is held on a Mac was not tried. Opened from the disk the
  page now says why it cannot start. M7-4b: *Ran 2026-12-24, merged* (job M7-4b; D527).
- **M7-5** The gallery of about a dozen of the game's best moments. Note from M7-4a: the README must name
  every entry of `docs/` (`tests/content/readme.test.ts`, D422): a new folder for the gallery takes its line
  in the README's map. *Ran 2026-12-22, merged* (job M7-5; D450): thirteen pictures, and a spec that takes
  them again on request; the six faults they showed are M7-19's (fixed, D453).
- **M7-6** `npm ci && npm run verify` from a clean clone, and the final report. Before it the screenshot
  matrix, the gallery and the layout pictures (`HTS_LAYOUT_SHOTS=1`) are taken again from the final build
  and looked at (the gallery's Last Call has a new place to stand, D528); and Firefox and WebKitGTK draw
  and play the final build once more, as the graphics jobs bring new shaders (D480).
  *Done 2026-12-25 with the second run (`docs/VERIFY_REPORT.txt`, `docs/FINAL_REPORT.md`; D557, D558).*
- **M7-15** Three tests the M6 exit's sweep found missing (job M6-25a): a catalog row nearly affordable,
  seen on screen (ECO-020: every other state of a row is in a picture); a held mouse button or key buying
  again, and the locker's page and scroll kept when it is closed and opened (ECO-021: only the pad's A held
  is tested); the page hidden and shown again with hold-or-toggle or the lane lock on (PACE-050:
  `comfort.spec.ts`' background test hides it with nothing toggled). Each through real input, with its
  ledger row. Run at tier 3, as its brief says (2026-12-22): three tests through real input, one of them
  perhaps under pointer lock. *Ran 2026-12-22, merged* (job M7-15; D447): two faults found and fixed in the
  locker.
- **M7-16** The inlets' counters follow their inlets when one is picked up (job M6-16b).
  `src/render/counters.ts` keeps each inlet's counter by its place in the list, and the `pickup` event
  carries no index (`src/sim/place.ts`), so after an inlet is picked up the counters of the inlets after it
  show their neighbours' last totals, and a new inlet may show an old one, until their next run. Either the
  event carries the index (a change in `src/sim/`, the saved state unchanged) or the counters are kept by
  the inlet itself; with a test that fails without the fix. *Ran 2026-12-22, merged* (job M7-16; D445).
- **M7-18** Another game starts with no effects left from the last (found by M7-16, D445): `Juice.clear()`
  (`src/render/juice.ts`, since M6-21) is never called, so the sheens, the queue of leaping stragglers and
  the confetti still owed can carry for a moment into a new shift, a Second Helping or a save loaded from
  the title. Clear them where the presentation is handed another game, with a test that fails without it.
  *Ran 2026-12-22, merged* (job M7-18; D451): far more than the effects carried over, and all of it is let
  go of now.
- Recurring: a demo for the user after each big update.

## Tier 3: medium

- **M5-8** Which levels the payback band judges (friction levels, the late tweezers, the hand
  premium: 52 levels left out today): decide, and make the catalog card and the band agree
  (review A, finding 1). Any repricing it needs belongs to LG-4.
- **M5-9** A milestone every 5 to 15 minutes on real runs: a band on the matrix, thresholds chosen
  again (seed 33 has a 16:10 gap; review A, finding 4).
- **M5-10** "Something new" without counting every finished zone: decide the reading (seed 44 has a
  15:34 gap without them; review A, finding 2).
- **M5-11** Second Helping clearly faster (0.6% on seed 11), "a faster and different run"
  (review A, finding 5).
- **M5-12** The Staff Party Fund takes spare dollars (today it only watches the money in hand;
  review A, finding 7).
- **M5-7a** Two presses of Escape from anywhere leave no menu open, with at most a click-to-resume
  prompt (review B, finding 1; D192 superseded).
- **M5-15** The fifteen-minute real-input test (`tests/e2e/opening.lock.spec.ts:130`) stops at about
  14:00 of the house seed: "Tab did not open the Supply Locker (screen null)"; on the page are the "Click
  to get back to work" prompt and the plaque "Commendation: Plumbing." (the first inlet placed). It fails
  on main before LG-9 too; the M4 exit was the last verify it passed (D254). Find why the pointer was let
  go; fix the game if a player loses it there too, otherwise the test's player; VER-030 and VER-032 back
  to done with fresh figures for minutes 5, 10 and 15.
  *Ran 2026-12-19, merged* (D256): the game kept the pointer; the test's player went shopping where its
  pouch ran empty, 5.32 m from the Pass. Its `doPour` now follows the reference's, and the test passes.
- **M5-7b** "Every ticket on the spike" stays earnable when tickets are swapped (review B, finding 2).
- **LG-1** The late hand order (a thousand by hand at 74% removed): where it prints, how much it asks,
  and when the reference player takes it.
- **M6-5** The tools in first person: chunky models, a snappy use animation, their own silhouette, colour
  and sound; the tweezers' size on screen. Found by M6-17: the tools' steel reflects the whole room (D273)
  and shows bright patches (`docs/screenshots/m6/art/art-room` and `ceiling-fan`). *Ran 2026-12-20, merged*
  (job M6-5; D283).
- **M6-6** The staff figure (apron, paper hat) for the ride-on's third-person view and the ending. *Ran
  2026-12-20, merged* (job M6-6; D284 to D286).
- **M6-7** Zone outlines warped with noise and the colour boundary softened (a world-generation change:
  balance checked again). *Ran 2026-12-20, merged* (job M6-7; D341 to D344).
- **M6-8** The cold open (at most 20 s, skippable), with control starting at the Pass. *Ran 2026-12-20,
  merged* (job M6-8; D302 to D307).
- **M6-9** Heads-up layout at 1280 x 800, scaling, small and ultrawide windows, text scale 80 to 150%,
  minimum text sizes. Note from M6-23: the shift clock sits at the bottom centre (D330); move it if the
  layout wants. Note from M6-12: text on the page is never shrunk to fit a box (the brief: shorten the
  string instead); `scale.ts` scales the whole page with the window, and the two ellipsis rules
  (`.map-left-zone`, `.bind-slot`) stay only as a guard. `tests/e2e/turkish.spec.ts` compares each kind of
  text's pixel size between English and Turkish: a change of sizes keeps the two equal. *Ran 2026-12-20 and
  2026-12-21, merged* (job M6-9; D345 to D350).
- **M6-10** The audio mix: five volume controls, the limiter, the voice cap, resuming the audio, variation
  in pitch and timing, the podcast preset. Since M6-5 (D283) the brush, scraper and vac textures sit apart
  in the spectrum (about 2.4 kHz, 640 Hz and 6.4 kHz), and every grain loop, the Glazier's deck too, is
  filtered as a seamless loop: mix them as they are now. Since M6-22 (D287 to D291): `volMusic` (60) drives
  the music bus but has no slider yet; the podcast preset sets `music` to Off (the kit is then never built);
  the band waits while the audio context is not running and picks up after; it holds one voice under the
  cap. Since M6-11 (D295) the kit is built in a worker; the 4 to 8 s from the click to the first bar where
  frames are slow (software drawing) are the pump mixing the first two bars on the page, at most 320 k
  frames a pump: mixing off the page (a worker or worklet) would remove them. *Ran 2026-12-20, merged* (job
  M6-10; D313 to D319). Left over: the first bar is still mixed on the page (keeping the kit worker alive to
  compose and mix each bar would remove the 4 to 8 s; about a day, the risk in the jukebox spec's per-bar
  timings); a gamepad press alone cannot start the sound in Chrome (not a user activation), untested on a
  real pad; the room hum, the crew texture and the podcast preset's levels are chosen, not yet heard by a
  person.
- **M6-11** The other two jukebox moods. Since M6-22 (D287 to D291): add the rows `lunch` and `closing` to
  `MOODS` in `src/content/music.ts`, with `music.lunch` and `music.closing` in both languages; the jukebox,
  the settings and `tests/sound/band.test.ts` take them up by themselves. The kit is shared: give each row
  its own key, tempo, moves and colour, and let the user hear them at a demo. It also takes the band's kit
  being slow to build where frames are slow (an open problem from the wave 3 demo). *Ran 2026-12-20, merged*
  (job M6-11; D293 to D296).
- **M6-12** Turkish complete and natural: the "Sade Olsun" joke pair, the mouse key names, text length
  limits. Runs after M6-23, so that its read-through covers the comfort set's new settings text. Notes from
  M6-23: the comfort set's Turkish (the settings groups, the Controls page with its informal imperatives,
  "Teker" for the wheel) is a first draft; the map's own click hints (`src/ui/map.ts`, `keyMark('LMB')` and
  `keyMark('RMB')`) skip the string table, so Turkish shows LMB there instead of Sol tık. *Ran 2026-12-20,
  merged* (job M6-12; D332 to D338).
- **M6-13** Colour-blind mode: a safe palette and a pattern per variant; colour orders and the reticle name
  the colour; nothing carried by colour or sound alone. Found by M6-32 (D282): zone 1's purple in the safe
  palette (`#CC79A7`) is 10.9 to 15.4 ΔE from the pink frosting as lit, under the 20 the other pieces keep;
  judge the safe palette as lit too (`litLab` in `tests/rules/look.test.ts`), with the pattern counted. *Ran
  2026-12-20, merged* (job M6-13; D297 to D301).
- **M6-14** A settings test for every comfort option. Notes from M6-23: `tests/e2e/comfort.spec.ts` has one
  test for each option M6-23 touched (hands, stomach, rebinding, full screen, the shift clock); add one for
  each remaining option (reduce flashing, reduced motion, text scale, colour-blind, pausing in the
  background, brightness and glow, the tube fade, the Glazier camera rows). Its @check test lists every
  settings row by group: update the list when a row is added. Note from M6-12: a card or hint already on
  screen keeps its language when the language is changed under it (an English commendation hint showed
  behind a Turkish catalog picture); a test for the language row should find it. Notes from M6-9: the
  text-size row moves the root size together with the window's scale (D349); `tests/e2e/hudlayout.spec.ts`
  and `textsize.spec.ts` already check the layout at 80, 100 and 150%; `tests/e2e/layoutkit.ts` has
  `staged`, `openScreen` and `openTitle` for staging a screen. *Ran 2026-12-21, merged* (job M6-14; D351 to
  D356).
- **M6-15** The screenshot matrix (six window sizes; English, Turkish and a pseudo-locale) with the
  overflow, overlap, off-screen and text-size checks, and the images looked at. Notes from M6-12: lettering
  in the world (signs, checks, the stamp, the chalkboard, the flag, the party banner) is set at one size for
  each place and never shrunk (D335); `tests/content/signfit.test.ts` measures every string that can be
  drawn there, in English and Turkish, with the bundled fonts. A pseudo-locale's longer strings will run
  past a plate's edge on the canvas: decide whether the matrix judges the canvas lettering (the fit test can
  take the pseudo-locale's strings) or the page only. `tests/e2e/turkish.spec.ts` already opens every card
  screen in both languages at 1280 x 800 and compares each kind of text's pixel size; it runs in `npm run
  verify` with the other browser tests. Notes from M6-9: `tests/e2e/layoutkit.ts` holds the six window sizes
  (`MATRIX`), the heads-up display at its fullest with the longest words each piece can show (`fullHud`),
  its checks (`hudLook`: pieces that meet, past the edge or over the middle of the view, and the counter the
  largest), the body-text check (`smallText`, D347) and the scrolling check (`reach`); `textsize.spec.ts`
  opens every screen at the six sizes in English. The 3440 x 1440 test needs a 480 s limit under load.
  `layoutProblems`' 12 px floor follows a text size under 100% (D349). Note from M6-14:
  `tests/e2e/language.spec.ts` finds words left in the old language after a change of language, on the
  display and on every screen (D353); a pseudo-locale can use the same scan. Notes from M6-20: `fullHud` now
  puts up the widest sales slip too (D359), and `PIECES` names it. Pictures of all 18 screens at 1280 x 800
  with the new counter and key tags are in `docs/screenshots/m6/diner/interface/`; the pictures in older
  folders show the old counter and buttons. At 150% text in 1280 x
  720 the money pop under the wages covers the stars plate (older than M6-20; now only tips, the drip, finds
  and a pour with no room for the slip pop there): the layout check does not stage the pop. In
  `layoutkit.ts`, `openAway` fails ("no away receipt") once the in-game settings screen has been opened:
  open the away receipt first, as `diner.spec.ts` does. Notes from M6-19: the test preset now draws about
  twice the instances it did (D369) and the frosting costs about 10% more in software rendering, so screens
  that draw the world take a little longer. Pictures of the field are in `docs/screenshots/m6/field/`. Notes
  from M6-24: every footer, prompt and hint that names a control is drawn again for the device used last
  (D375), so the matrix should take each screen with the pad in use too (`plugInPad` in `tests/e2e/pad.ts`,
  a nudge of the pad's stick makes it the device): the pad's footers are longer than the keyboard's (the
  Supply Locker's footer runs to two lines with the pad's words; `screens.spec.ts` was not run on the job).
  On the order tickets read to the end of the spindle with the pad, the focus stays on the last swap button,
  out of view (`docs/screenshots/m6/gamepad/tickets-pad-1280x800.jpg`): decide whether the layout check
  should count a focus out of view. *Ran 2026-12-21, merged* (job M6-15; D383 to D390).
- **M6-16** Sound checks: every feedback row triggered and recorded; every effect and mood rendered offline
  and checked. *Ran 2026-12-21, merged* (job M6-16; D423 to D428); five caps left for M6-16b (D425).
  `tests/sound/tools.test.ts` (M6-5, D283) already holds the tools' textures apart: no two share more than
  60% of their energy across the spectrum. `tests/sound/band.test.ts` (M6-22, D287) renders every row of the
  mood table offline and checks it: the music half of layer 10. Since M6-10 (D314, D315):
  `src/audio/offline.ts` renders the engine's own graph offline (`__hts.audioRender`), and
  `src/audio/cues.ts` lists every sound's bus, whether it carries information, and its wander. Note from
  M6-15: the screenshot matrix (D383) takes no sound; nothing in it is for this job. Notes from M6-21: the
  feedback table is `src/content/feedback.ts` (62 rows, D395), each row's sights, sounds, weight, caps and
  shake; `tests/e2e/juice.spec.ts` (14 tests, about 57 minutes on one worker) triggers the rows M6-21 added
  and counts their sights through `__hts.feedback()` (skitter, leaps, puffs, confetti, sheens, trail, the
  inlets' counters, shake kicks, dull jabs) and `__hts.mapNews()`. Not yet shown: the vac's skid (no browser
  test; JUICE-003 stays doing for it) and the 'Hear' half of the rows M6-21 touched. Caps merge into puffs
  (D401): VER-045 is that merging at late-game rates.
- **M7-7** The performance overlay and the run-log export. Note from M6-23: a minimal overlay exists (frames
  a second, frame time, draw calls, canvas size and preset, on the Backquote key and in the settings,
  `src/ui/perf.ts`). *Ran 2026-12-21, merged* (job M7-7; D414 to D417).
- **M7-8** Low, Medium and High presets chosen by a two-second benchmark; automatic resolution scaling. *Ran
  2026-12-22, merged* (job M7-8; D452).
- **M7-9** Save migrations from every earlier schema. *Ran 2026-12-21, merged* (job M7-9; D403 to D411).
  Note from M7-2: a save carries an optional `order` outside the checksums, and Continue and a slot's copies
  sort by it, never by the stamp (D392, D393).
- **M7-10** Hot paths: no allocation per frame, no cost that grows with lifetime totals; Node and browser
  hashes on the final build; the far field's whole fill, `keepFocus` and the layout tests that repeated the
  matrix weighed. *Ran 2026-12-22, merged* (job M7-10; D457 to D461).
- **M7-11** The ledger complete: every row done with evidence, or cut with a reason. Notes from M6-25a:
  LOOP-001's evidence ends "buying comes with the catalog in M2", which is stale (`toy.lock.spec.ts`' first
  minutes buy from the Supply Locker, @check); CREW-009 is done if "each crew source" means each kind (the
  rate panel names YOU, ANTS, BUSBOTS, POSTS and FLIES): judge that reading. *Ran 2026-12-22, recorded* (job
  M7-11; D455, D456).
- **M7-19** Six faults a player can see, found in the gallery's pictures (job M7-5, D450): a seam in the
  glaze straight through the middle of the Pass, where the noise of `src/render/donut.ts` does not repeat
  round the ring; a flat strip of the page's background above the Employee Handbook, in every picture of it
  since M4, and sometimes the Supply Locker, which D59's `contain: paint` does not stop; the Fan Remote's
  card, which breaks "every 8 / s" over two lines; the "+$0.01 tip" note over the corner of a commendation
  plate (D390); "Plant the flies' flag" offered during the ending; and the room's ceiling strips drawn as
  fine bright lines on small round things (the party's balloons, the marble). Each with a test that fails
  without its fix, and the gallery's pictures taken again where a player would see a difference. *Ran
  2026-12-22, merged* (job M7-19; D453).
- **M7-24** The first and the last pictures (D468; after M7-20 and M7-22): the title over a view that shows
  the donut at its best, the cold open's pull-back that shows it whole, and the ending, composed as pictures
  with what the jobs before it built. (The compass strip, an empty dark bar in the first minutes, was named
  here too: done in the main session, D493.) *Ran 2026-12-23, merged 2026-12-24* (D516).
- **M7-27** The short-lived things (D468; after M7-22, may run beside M7-24): pops, dust, crumbs, the
  streams of the vac and the pour, a tile's gloss wipe, the gust, and the marks that show where a tool will
  work. Seen in still pictures on High on 2026-12-23: the brush leaves a plain circle under a flat white
  wash, the gloss wipe is a pale square with hard edges, a popping candy goes off in a few small stars, the
  vac's and the scraper's marks are thin white lines, and the fan's strip lies as a white haze over half of
  the view. With them the zipline's cable, a bare grey wedge. *Ran 2026-12-23, merged 2026-12-24* (D518 to
  D524).
- **M7-28** The ride down a tube (D468; the main session, 2026-12-23): two seconds of a teal page that the
  player sees all shift long, and at its end the wrong place. *Ran 2026-12-23 in the main session, merged*
  (D491, D492).
- **M7-29** Product pictures (D468; the main session, 2026-12-23; after M7-24 or M7-27): the Supply Locker
  shows one small flat icon for each group of items and the Lost & Found only words, though every tool,
  machine and find is a model in the game. A photo booth in the game takes each one's picture once, behind
  the title, and the menus show them. *Ran 2026-12-23 in the main session, merged* (D515).
- **M7-31** Small weak looks outside the glaze (D468; the main session, 2026-12-24), from the list in
  `docs/KNOWN_ISSUES.md`: the shape of the candy in an inlet's tube and under a post's dome, the foot of the
  coffee drop, the hand's fingers behind the commendations board at the ending, the handbook's prints in
  large windows, the ants from ten metres on, the crumb vac's streaks over candy. Each is mended where that
  is cheap, or stays on the list. *Ran 2026-12-24 in the main session, merged* (D529 to D531; only the
  hand's fingers stay).
- **M7-25** The stutter when an order ticket is dealt late in a shift: found by a profile of the whole
  shift, in processor time (the main session, 2026-12-23). *Ran 2026-12-23 in the main session, merged*
  (D470).
- **M7-26** Two leads of M7-12 (the main session, 2026-12-23): a screen opened and closed again before the
  browser has said that it has the pointer back left a card to click, and beside it a click straight after
  Escape left the player without the pointer; and the glaze was drawn before the candy that hides it. *Ran
  2026-12-23 in the main session, merged* (D474, D475).
- **S-1** (stretch) A demo build that ends after zone 3 and carries its save into the full game. *Ran
  2026-12-25, merged* (D560).
- **S-2** (stretch) A desktop wrapper smoke test. *Ran 2026-12-25, merged* (D561).
- **S-3** (stretch) A photo mode. *Ran 2026-12-25, merged* (D563).

## Tier 4: hard

- **M5-7** The interface-and-glue review of M5 (the second reviewer stopped at the usage limit after
  looking at the images): a fresh reviewer, then its findings fixed. Reviewed on 2026-12-16
  (`docs/reviews/M5-review-B.md`); the fixes are M5-7a to M5-7f, then the demo.
- **LG-2** The fan's gust sent to a point ("point and call a gust"): rules, the footprint shown before
  the gust, the picture, the heads-up display, the model player, tests, both languages.
- **LG-3** New tools open about 1.5 times ahead of the tool before (the Glazier 1.21 times on the house
  seed, the scraper 1.28 on seed 44), gated (review A, finding 6).
- **M6-17** Art direction everywhere: the glaze's material, lighting, tone mapping, fog, the palette, clean
  glaze that looks better than sprinkled, readable in every zone and at every time of day (review B, finding
  8: the morning and lunch light are nearly the same). *Ran 2026-12-20, merged* (D272 to D277; the demo
  after it).
- **M6-18** The diner around the donut (counter, mug, napkin dispenser, neon window, lamps) and the customer
  at Table 7. Found by M6-17: the diner must agree with the light rig and the room the glaze reflects
  (`src/render/rig.ts`, the room functions in `src/render/glsl.ts`, D273); the giant hand at the ending
  looks mauve under the closing light and fog (`docs/screenshots/m6/art/ending-reach`). *Ran 2026-12-20,
  merged* (job M6-18; D308 to D312).
- **M6-19** The near and far field agree: no ring at the field radius, true far colours, no ground that
  looks clean from afar. Notes from M6-7: the frosting's colour now comes from the zone field
  (`src/render/zoneblend.ts`), not `tileLin`'s colour, whose alpha still feeds `beadNear`; `colM`, the far
  field's mean topping colour, reads `uTileMean` tile-exact and unwarped; `uZoneTint.rgb` holds sRGB values.
  *Ran 2026-12-21, merged* (job M6-19; D362 to D370).
- **M6-20** The interface made of diner things: the rolling counter, enamel key-tag buttons, thermal
  receipts (a pour's sales slip too), the motion timings. Notes from M6-9: the counter's figures (2.75 rem)
  stay the largest text on the heads-up display and its plate the largest single readout (D345; `hudLook` in
  `tests/e2e/layoutkit.ts` checks both at every size); a restyled piece keeps its rem sizes and the grid's
  columns (`--side`, `--mid`, `--edge` and `--gap` in `hud.css`). For stills, `fullHud` freezes every
  animation with `commitStyles()` and `cancel()`: a counter frozen in mid-roll shows parts of two digits.
  Notes from M6-14: every piece of text drawn once on the display keeps the function that makes its words,
  so that a change of language says them again (D353; `Hud.relabel()`): a new piece (the sales slip) does
  the same, and `tests/e2e/language.spec.ts` scans for words of the old language. The money pop is one
  `popMoney` in `src/ui/hud.ts`. A new settings row needs an entry in `tests/content/settingstests.test.ts`
  (D351). *Ran 2026-12-21, merged* (job M6-20; D357 to D361).
- **M6-21** The full feedback table: a sight and a sound for every row, merging and caps, the shake tiers,
  no full-screen flashes. Note from M6-23: every shake of the view goes through `renderer.shake.kick(amp,
  secs, hz)` (`src/render/shake.ts`, scaled by the screen shake setting, D329); nothing calls it yet. Notes
  from M6-14: with reduce flashing on, the chain (`candy.spec.ts`) and the gust (`fan.spec.ts`, D356) are
  measured on captured frames and must stay at three flashes a second or fewer once the table's sights are
  added. Reduced motion's effects are each shown gone by a named test (D352); a new effect that moves the
  camera or the view takes the setting too. Notes from M6-20: a pour's pay and a hopper's unload now print
  the sales slip over the pouch (D359; the money pop stays for tips, the drip, finds and the last one);
  interface transitions are 120 to 180 ms ease-out and every CSS animation is registered with its reason in
  `tests/content/motiontable.ts`, or `tests/content/dinerlook.test.ts` fails (D360). Notes from M6-19: the
  far field is drawn from a texture of every cell's pieces that is the grid's truth
  (`src/render/worldtex.ts`, D362): no effect may write into it, and the honesty check's colour counts
  (`colourWrong`, `gpuColourWrong` in `h.honesty()`) stay at 0. The near field hands over to the frosting
  piece by piece in a band at the edge of its reach (D363), so a sight on the glaze (a wipe, the colour
  wave, a trail) must look the same on both sides of the band. Ground with a few pieces left is drawn as
  worked glaze (D368): a glossy trail must not make it read as clean. `tests/e2e/field.spec.ts` measures
  colours on frames against bounds set from measurement (D370); the densest High views are at 118,878
  instances of the brief's 150,000 (D369). Notes from M6-24: `src/app/game.ts` now hands the heads-up
  display the device in use every frame (`pad`, `placeGlyph`, `putAwayGlyph`) and `src/main.ts` calls
  `screens.frame()` in its frame loop; a pad press is no user activation, so a sound that starts on one is
  silent until the first key or click (D318, D377). *Ran 2026-12-21, merged* (job M6-21; D395 to D402).
  Notes from M6-15: `src/ui/hud.ts` measures a milestone's banner again whenever its height changes (a
  `ResizeObserver` in the constructor), and `src/ui/hud.css` places the money pop from the purse, under the
  stars, in a narrow display (D390); `layoutProblems` now also finds two controls that meet (D384), and
  `fullHud` puts up the drip's pop.
- **M6-22** Music: the generative late-night diner band (70 to 84 beats a minute) at the jukebox, with Off.
  *Ran 2026-12-20, merged* (job M6-22; D287 to D291).
- **M6-23** The comfort controls: hold or toggle, auto-walk, the look settings, full rebinding with physical
  keys, Steady Hands, field of view, centre dot, speed limiter, shake and brightness, fullscreen, the
  pointer-lock fallback, the shift clock switch. *Ran 2026-12-20, merged* (job M6-23; D321 to D331).
- **M6-24** Complete gamepad play (every menu, the catalog, the map, placement), glyphs that follow the last
  device, and the stub-pad test. Notes from M6-23: the pad labels are the common A, B, X, Y, LB, RB, LT, RT
  names (D325); the Controls page can already be driven by the pad, and a pad slot listens for a press or
  stick direction (D323, D324). Note from M6-9: a screen's list or page scrolls by the wheel and by the down
  key through the screen's own navigation (D348); `reach` in `tests/e2e/layoutkit.ts` checks that every
  scrolling part can show its last line, and the pad should reach it the same way. Notes from M6-20: every
  `<button>` is an enamel key tag drawn by one rule in `hud.css` (D358): a new button sets only its colours,
  size and type, never its corners, outline, shadow or motion (`tests/content/dinerlook.test.ts`); a chosen
  tab or choice is held in. The pad's menu navigation marks the page `.pad-nav` so that every focus is
  ringed (`padFocusRing` in `src/ui/focusnav.ts`, D358); `tests/e2e/diner.spec.ts` tests the ring with the
  keyboard, then the pad. The links that were underlined text are tags now. A new CSS animation goes into
  `tests/content/motiontable.ts` (D360). *Ran 2026-12-21, merged* (job M6-24; D372 to D381).
- **M7-12** Every budget measured: the tick with the fan and flies, a run's time, the matrix's time, draw
  calls, script time per frame, the memory soak, save size, bundle size, time to play. Note from M6-19:
  `tests/e2e/field.spec.ts` measures the densest views at High in software rendering (118,878 instances,
  639,494 triangles and 42 draw calls at most, D369); no real GPU was measured. Note from M7-9:
  `tests/e2e/oldsaves.spec.ts` takes about 5 minutes on one worker (14 tests; its one `@check` test about 15
  s). Note from M7-3: `tests/e2e/offline.spec.ts` plays the production build for about 3 minutes (not
  `@check`); its walk back to the chute retraces its own steps, so a change to the Pass layout, the spawn
  point or the look speed may need its walking adjusted (D412). Note from M7-7: `tests/e2e/perf.spec.ts`
  reads the overlay's figures (its key and setting tests take 1 to 1.7 minutes on software rendering; only
  its export test, about 19 s, is `@check`); `tests/budgets/save.test.ts` missed its 8 ms three times beside
  other suites and passed alone. Note from M6-16: `tests/e2e/feedback.spec.ts` takes 7.4 minutes on one
  worker at render scale 25 (its coverage test, `@check`, under 0.1 s, opens no page); `juice.spec.ts` 55
  minutes with the vac's new test. Note from the M6 exit (D436, D438): in the exit's first verify the
  browser step took 4.3 hours on two workers (459 tests) and the whole verify 4.8; its median test took
  about 1.9 times as long as at the M5 exit. The slowest draw every frame of a busy shift (the shake tiers
  11.9 minutes, the fan's reduced flashing 10.4, the pointer-lock break 5.5, the text sizes' largest windows
  5.0): thinning their drawing where what they check allows (D292, D436) would shorten the run. Note from
  M7-8 (D452): the benchmark's `picture` cost (`renderer.timePicture`) is a draw made to finish; the render
  scale in use is on `.hud-perf` as `data-scale`; a page of the test build times nothing and scales nothing
  unless its address says `&bench`, and the production build does both: in software rendering it draws Low,
  at 50% after a few seconds of play, so a figure read from it must set Quality and Resolution first. Note
  from M7-19: `tests/e2e/holes.spec.ts` (six tests, up to 7 minutes each) adds about 9 minutes to the
  browser step on two workers. Note from D454: a build that warns fails, and Vite's notice about a large
  file is set to 4,500 kB before gzip; the brief's 1.5 MB after gzip (TECH-052; 489 kB on 2026-12-22) needs
  its own test. Note from M7-11: TECH-043's evidence still says that the fan and the swarm are not in the
  timed tick. Notes from M7-10 (D457, D458): `tests/e2e/allocation.ts` puts a late shift on screen and gives
  a frame's work in ms, its draw calls and its bytes by function, painting left out (`stand`, `playOn`,
  `allocated`); `tests/budgets/flat.test.ts` times a tick at half an hour and at four hours; its own times
  were taken with other jobs running, so take them again on a quiet machine. In software drawing the page
  has one task of 7 to 8 s before the title, probably the shaders' compiling: look at it with TECH-053.
  *Ran 2026-12-23, merged* (job M7-12; D471 to D473).
- **M7-13** The known-failure sweep: mechanics left out, data nothing reads, features that break in
  combination, regressions, input lost at pointer-lock changes, layouts, real clicks against direct calls.
  *Ran 2026-12-22, merged 2026-12-23* (job M7-13; D462, D463).
- **M7-21** The tools in the hand and the Pass, made to be looked at (D468): a builder of rounded and
  bevelled shapes with smooth normals and occlusion worked out when they are made; kinds of surface told
  apart (steel, chrome, enamel, wood, rubber, paper, glass, bristles); the six tools, the fork, every piece
  of the Pass from every side, the signs and the 25 finds. *Ran 2026-12-23, merged* (D486 to D489).
- **M7-23** The machines, the crew and the giant's hands (D468; after M7-21, with its builder and its
  surfaces): the Glazier and its driver with a face, the busbots, the ants and their boxes, the inlets, the
  posts and tubes, the flies, the housefly, the party, the hand at the drip and at the ending. *Ran
  2026-12-23, merged* (D511).
- **S-4** (stretch) The second order: "one everything bagel, hold everything". In two jobs on files of their
  own (D340), after a groundwork commit (D564): **S-4a** its words, how it is ordered and saved, its screens
  and its ending; **S-4b** its look. *Ran 2026-12-25, merged* (D564 to D566).
- **LG-9** The last late-game band, and room (D249): the best-payback policy's longest gap on seed 22
  under 4 minutes (4:10 now) with every other band still met under D237; room on the tightest edges
  (seed 33's share at 4:00, finds pace on house and seed 33, the best gaps of house, 33 and 44); the
  unjudged draws 3 to 5 checked again, aiming at four seeds of five (the pooled payback median from 2:30
  to 3:00, seed 44's finds pace); the fan's purchase hint lost behind the handbook notice in
  `fan.spec.ts` (D248: a staging artifact, or a hint a player can lose too; fixed where it belongs); the
  screens that stage share-tied rows; the matrix exits 0 and `npm run verify` is green.
  *Ran 2026-12-19, merged* (D250 to D255): the late price ladder filled; seed 22's best gap 3:39 and
  every gated band met on every seed (the matrix exits 0); the fan's hint was lost to staging only (fixed
  there); room thinner on seed 33's share at 4:00 and seed 11's cadence after 3:00 (LG-10); verify red on
  one test that fails on main too (M5-15).
- **LG-10** Room on the late bands (D255): seed 33's share at 4:00 (middle run 79.9% against 80%), seed 11's
  cadence after 3:00 (118 s against 120 s), the pooled payback median from 2:30 to 3:00 (43:13 against
  44:00), and on the unjudged draws 3 to 5 seed 11's share at 4:00 (82.4% and 84.5%) and seed 44's finds
  pace (11:58); every band still met under D237. Taken with the late bands revisited before M7's final
  review (D190). *Ran 2026-12-22, nothing changed* (D449): 19 changed sets of tables measured, and each that
  gave an edge room pushed another band out; D190's late bands are all met.
- **LG-11** The late prices fitted to a model player without two habits (WORK-019, PACE-056; D456). D217 (a
  colony or a post goes only where a spot holds two minutes of its work) and D218 (the Glazier takes the
  first of up to 40 stretches that clears half the deck's own rate) come out of `tools/balance/bot.ts`,
  since LG-4 chose both by counting the falls of a band. Then the prices, each change for a reason that can
  be named and judged on the means of 30 runs (draws 0 to 5 of the five seeds), until every gated band is
  met two of three on the judged draws, as now. What misses without them on today's prices: the pooled
  payback median from 3:00 to 3:30 (45.2 minutes on average, limit 44; on three of six draws the half hour
  after it falls more than a fifth), seed 33's share at 4:00 (80.9%, 80.4%), seed 44's payback outliers, and
  the best-payback policy's gap on seed 11 (4:12). Read D449 first: what LG-10 tried, and why cheaper crew
  levels move the share at 4:00. If no table holds every band, say which misses, and leave WORK-019 open.
  *Ran 2026-12-22 to 2026-12-23, merged* (D469): every gated band met on every seed without the two habits;
  59 prices in 24 rows changed, WORK-019 and PACE-056 done.
- **M7-30** The donut from afar shows its sprinkles (D468; seen by the main session in the matrix's pictures
  of the title, 2026-12-24): on the title and in the opening flight the ten zones look like dyed felt, for a
  pixel there holds dozens of pieces. Candy larger than life is drawn there, always about the same size on
  the screen, and goes over into the true pieces on the way down; in play nothing changes. With it rock
  candy that is clear, the edge that goes round the player where its modelled pieces end, and four small
  faults of the glaze, all from the list in `docs/KNOWN_ISSUES.md`. *Ran 2026-12-24, merged* (the candy from
  afar D537; the rock candy and the edge D552; the point beside a drip D553; the other three stay, each with
  its reason, in `docs/KNOWN_ISSUES.md`).

## Tier 5: very hard

- **LG-4** The late game's balance: every band for every policy across five seeds. The rate rises in
  every ten-minute window; payback medians and outliers over the levels M5-8 decides; the bell near
  4:25 and the share at 4:00; the stars; the four-minute purchase gap (D190; uses LG-1 to LG-3). Also
  the deck running out at 3:50 (D211): once the last ticket prints, the swapped party orders come round
  together and the reference's window fills with shopping and perk trips; decide when they come round,
  or a longer deck.
- **LG-5** The late game's balance, second pass (after LG-4, from its branch; D216): the payback medians'
  rise read on the five seeds pooled; the bell near 4:25 on the house seed and every seed inside 4:15 to
  5:00 with room; share.4:00, payback.outliers (the late hand levels), removal.rising, novelty.max (the
  gaps after the zone 8 and 9 certificates) and the expert's floor; `OPEN_UNTIL_M5_EXIT` emptied; merged
  with LG-2 and LG-4 once `npm run check` is green.
- **LG-6** The last open late-game bands (D227, D228): removal.rising read on the five seeds pooled
  (D228); novelty.max met on every seed (another new thing in the long stretches near 1:15 to 1:45, 2:10
  to 2:40 and 30% to 40%); payback.outliers met on every seed (the hand levels bought near 0:50,
  `crew.botSpeed` 4, `crew.swarm` 4 and 6); `OPEN_UNTIL_M5_EXIT` emptied; `npm run check` green.
  *Ran 2026-12-18, partial:* the pooled reading built and met (D229); novelty.max and payback.outliers
  not met after about 120 variants, the game unchanged (D230, D231, D232); the user decides how next.
- **LG-7** novelty.max and payback.outliers, the second attempt (the user's answer to D230 and D231:
  "Retry balance job"): the policies' Coin seeded through a mixer first (D232); then both bands met on
  every seed of the matrix by changing the game, and robust over the reference's draws 0 to 2; their
  reading unchanged; every other band kept with its margin; `OPEN_UNTIL_M5_EXIT` emptied; `npm run check`
  green.
  *Ran 2026-12-18, stopped:* the Coin's flaw confirmed and fixed as a held patch (D233); on the fair coin
  one run a seed is a lottery for the pace bands (D234); the candidate W1 held, not merged (D235); how a
  band is read on a fair coin is put to the user (D236).
- **LG-8** Every band met on the fair coin, read on two of each seed's three runs (D237, the user's answer
  to D236): LG-7's candidate W1 (`docs/held/lg-7-candidate-W1.patch`) applied as the start, the coin
  (D233) merged, the reading built into the matrix, `--quick` and their tests; then the game tuned until
  every band is met on every seed with room (W1 is about two minutes fast; its open items are in D235),
  checked on the unjudged draws 3 to 5; W1's four failing tests passing; `OPEN_UNTIL_M5_EXIT` and
  `GATED_TO_TWO_HOURS` removed; the matrix exits 0; `npm run check` green.
  *Ran 2026-12-19, merged with one gated band missed* (D238 to D249): the reading built and pinned; W1
  merged part by part; novelty.max and payback.outliers met on every seed and the open sets removed; the
  best-payback gap on seed 22 (4:10) missed, and room, the unjudged draws, one fan browser test and the
  full verify left to LG-9.
- **M7-20** The diner as a real room, and its light on everything (D468): modelled in code, drawn by the
  game into its own textures, out of focus as through a macro lens, and reflected by everything from the
  same textures, on Low as on High; the customer at Table 7 as a person across the room; the colours, the
  haze and the four times of day. *Ran 2026-12-23, merged* (D483 to D485).
- **M7-22** The glaze, the candy, shadows, and the donut from afar (D468; after M7-20): thick wet glaze with
  depth, the edge where work stopped as a lip of glaze and not a stepped strip, a highlight and a shadow
  with a direction on every piece, soft shadows of the tools, the machines and the crew, zone borders
  without steps, and a donut that looks good to eat from the far side and from above. *Ran 2026-12-23,
  merged* (D503 to D510).
- **M7-14** The final independent review against the brief, with screenshots, and its findings fixed. Note
  from M6-16: since the gust's pieces fly in a pool of their own, a gust starts fewer of them (789 in 3 s
  against 1,703, as many in the air at once; D426): look at its spray, and make the gust's pool larger if it
  reads thin (looked at on 2026-12-24: a front of flying pieces with streaks of air runs ahead of the bare
  glaze and reads well, so nothing was changed). Note from M6-25a: zone 7's cream frosting reads grey-olive
  by the edge in the morning light (`docs/screenshots/m6/art/edge-1280x800.jpg`; its unfinished tiles blend
  toward zone 8's green, `blendCap` in `src/content/zones.ts`): look at it (right since the graphics pass,
  D527). Notes from M6-25b: names written in more than one way, not glossary terms: `cat.group.fork`
  'Dowsing fork', `hb.fork.title` 'The dowsing fork', `hb.ctl.fork` and `perk.forkCandy.rule` against the
  item 'Dowsing Fork' (while `hb.fan.title` writes 'The Fan Remote'); `cat.group.fan` 'Fan remote';
  `hb.tubes.l1` 'tube pass' against 'Tube Pass'; `ach.firstFind.name` 'Lost and Found' against 'Lost &
  Found'; "stars" for Gold Stars in `perks.short` and `ach.refund.how`, which can be read as the sugar stars
  (settled 2026-12-24, D525). At Last Call, busbots done one after another keep the busbot's line up (each
  renews its 6 s, D435), so hints queued behind it wait longer: looked at on 2026-12-24 on three donuts,
  played by the reference: the line is up 59 to 71 s in a whole shift and 13 s at a stretch at most, so
  nothing was changed. Notes from M7-11: "stars" for Gold Stars also in `perks.earned`; "catalog" in
  `ach.catalogOut.how` where the place is the Supply Locker (both settled, D525); VER-068's evidence stops
  at the first review, though M5's two are in `docs/reviews`. *Ran 2026-12-24 in two halves, merged:*
  `docs/reviews/M7-review-A.md` (the rules, the numbers and the proof) and `M7-review-B.md` (what the player
  sees, hears and touches), nineteen findings, seventeen fixed and two recorded with their reasons (D532 to
  D548, D554, D555).

## Order of work

1. M5 exit: M5-1, M5-2, M5-3, M5-4, M5-5, M5-6, M5-7, M5-8, M5-9, M5-10, M5-11, M5-12.
2. The late game (D190): LG-1, LG-2, LG-3, LG-4, LG-5, LG-6, LG-7, LG-8, LG-9 (M5-14 ran on
   2026-12-16); M5-15; then M5-13 (verify, commit, demo).
3. M6: M6-1 to M6-24 and M6-26 to M6-33, then M6-25 (demo). From 2026-12-20 the jobs left run in two
   streams, two at a time (D340): M6-9, M6-14, M6-20, M6-24, M6-15; and M6-7, M6-19, M6-21, M6-16, M6-16b,
   M6-25b. From 2026-12-21 the first stream's slot takes M7 jobs that keep to their own files, M7-2, M7-9,
   M7-3, M7-7 and then M7-4a, after which the slot stays empty; M6-25 runs with nothing beside it (D391).
   M6's exit was met on 2026-12-22 (D440).
4. M7, two at a time where their files differ (D340): LG-10 (with the late bands of D190), M7-5 and M7-19 in
   one slot, and after them M7-11, which writes only proposals for the ledger and so runs beside any job,
   and M7-13; M7-1, M7-16, M7-15, M7-17, M7-18, M7-8 and M7-10 in the other, and after them LG-11 (the late
   prices, D456) and M7-12, which uses what M7-10 builds; then the graphics pass the user asked for (D468):
   M7-20 and after it M7-22, beside them M7-21 and after it M7-23, with M7-28 in the main session, then
   M7-27 and M7-24, and M7-29; then M7-4b (*merged 2026-12-24*); then M7-30 (*merged 2026-12-24*), and
   beside it M7-31 in the main session (*merged 2026-12-24*) and M7-14 (the final review, in two halves,
   with the findings of both fixed; *merged 2026-12-24*); last M7-6 (`npm ci && npm run verify` from a clean
   clone, and the final report; *done 2026-12-25*). M7-2, M7-9, M7-3, M7-7 and M7-4a ran before the M6 exit
   (D391).
5. Stretch goals S-1 to S-4, in this order, now that every check passes (D558).
