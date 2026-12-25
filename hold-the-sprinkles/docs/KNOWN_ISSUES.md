# Known issues

Everything in Hold the Sprinkles that is cut, unverified or imperfect, as of 2026-12-25. What has been put right
is not here. D455 and its like are entries of `docs/DECISIONS.md`; TOOL-006 and its like are rows of
`docs/requirements.json`. Times of play are the shift times of the balance simulator's model players
(`docs/BALANCE.md`), not of people.

The five that matter most:

- No frame rate has been measured on a real graphics card (section 4).
- No person has played a whole shift, and no playtest has been sent back (section 2).
- No native speaker has read the Turkish (section 2).
- Every automated test runs in Chromium; Firefox and Safari's engine were tried by hand, Safari itself never
  (section 4).
- The pacing holds on the five donuts its prices were fitted to, where five bands are missed by one of a
  donut's three runs; of twenty others, 12 meet every band measured on them (section 5).

## 1. Cut, or not built

- **Feel came late for seven sights.** The brief: "Build feel in from the first milestone; the presentation
  milestone is for consistency, not for first-time polish." Seven sights of its feedback table were first drawn in
  the presentation milestone: a finished tile's leap and gloss wipe, the area tools' skitter and wet trail, the
  pouch's swell and bounce, the counter over each inlet, the wave of colour at a certificate, a finished zone's
  wipe and confetti, and the light that shifts at a milestone. All seven are built and checked now; when they came
  cannot be mended, so the row is marked cut (MS-003, D429, D455).
- **The four stretch goals were built after the final report**, for the brief puts them "only after every
  check in "Verification" passes", which was so for the first time with the final verify (2026-12-25; D558):
  the trial shift, which is the release, over after zone 3 with a card, its save the full game's (`npm run
  build:trial`; D560); a desktop window with a smoke test of it (`tools/desktop/`; D561); a photo mode (D563);
  and a second order, the everything bagel, offered after a finished shift (D564 to D566). They count as done
  once a full verify has passed with them in (OOS-021 to OOS-024). `npm run build:demo` is something else, the
  whole game for a hosted preview page (OOS-020, CTX-031).

Nothing on the brief's Core and Supporting lists is cut (CTX-025 to CTX-030).

## 2. What only a person can judge, and nobody has yet

The person who gave the brief has looked at demos and answered in a line or two. On 2026-12-23: "demo looks
good but i think you need to improve graphics". On 2026-12-24, with the demo of the graphics pass made for
that (D468) before them: "grafikler şimdilik iyi sen bitir gerekirse sonra değiştiririz" (the graphics are
fine for now; finish it, and we change them later if need be). Everything below is known from tests alone;
`docs/PLAYTEST.md` asks a first-time player for it, by the check named.

- **How long a person takes, and where they are bored** (checks 3 and 4). The model players know where everything
  is: they buy their first upgrade after 12 seconds, never search and never hesitate. Whether somebody new finds
  the Supply Locker without help, how long their shift takes, and which stretch bores them, is not known (CTX-005,
  VER-061, D462).
- **How plucking feels** in the first minute, and whether the view or the aim lags as a hand feels it (check 1;
  VER-005, VER-060). The tests show that no input is lost, stuck or reversed, not how it feels.
- **Comfort** (check 2). Each option is shown to change what it claims to change. Whether walking, Steady aim, the
  cold open, the rides, the Glazier from behind and from the seat, and the ending are comfortable, and whether an
  option helps a person who needs it, is not known (CTX-020).
- **Every sound level** was set from measured figures, none by ear: the effects, the room's hum, the crew, the
  three moods of music and Podcast mode. Whether the mix sits under a podcast is check 5 (D287, D317).
- **The jokes** (check 6). Nobody outside the project has said whether they land, and no native speaker has read
  the Turkish, jokes or plain text (LOC-003, FIC-004, D338).
- **A real gamepad.** Every pad test drives a made-up one (`tests/e2e/pad.ts`).
- **A gust called from the Glazier's seat.** The brief asks that it be "effortless". It takes one press of the
  button already under the finger; how it feels was asked at several demos and not answered (TOOL-016, D215, D285,
  `docs/PROGRESS.md`).
- **The picture.** Whether it comes near the brief's "macro food photography crossed with a toy diorama", whether
  every text is easy to read on the player's own screen, and whether a player sees the picture turn coarser when
  the resolution follows the machine (ART-001, CTX-002, D452; check 7).
- **Whether it relaxes, and whether 15 to 45 minutes feel complete** (CTX-007, GEN-002). The report shows that
  each such stretch closes a loop, not that it feels so.
- **Asked, and not answered yet** by the person who gave the brief: whether one of the four plaques renamed
  by the name check should change again (D413); and which graphics setting the game chose on their machine
  and whether it ran smoothly (asked on 2026-12-22, 2026-12-23 and 2026-12-24, `docs/PROGRESS.md`).

## 3. What the build does imperfectly

### Starting, speed and sound

- **Opened straight from the disk, the game cannot start.** A browser gives a page opened as a file none of the
  game's parts. The page says so and names `npm run preview` (D462; `tests/e2e/fromdisk.spec.ts`). To see it: open
  `dist/index.html` from a file manager.
- **Where no graphics card draws, the page can be played 5.8 s after it is opened.** The budget is 3 s; the
  page's own work, which the budget test times with the painting left out, takes 2.01 s (TECH-053, D488).
- **Where no graphics card draws, the first bar of music comes 4.2 to 7.7 s after a mood is chosen**: the band
  mixes its first bars between frames, and a frame is slow there (D295).
- **In Chrome a gamepad press alone cannot start the sound.** Chrome counts a click or a key as the player's
  leave to make sound, and a gamepad press not; until the first click or key there is silence, and the title
  and the hint line say why (D318, D377, D555).
- **Some frames spend more than 8 ms of their 16.7 on the game's own work.** Over the reference player's whole
  shift, in processor time of the page: the last sprinkle 32 ms, the bell 39 (two fifths of it the test build's
  own check), a milestone's banner 10 to 15, an autosave 4 to 10, a page of the handbook 6 (D470, 2026-12-23; not
  measured since the plaque board's plates stopped being rebuilt, D511).
- **Drawing every piece of a donut anew takes 0.23 to 0.75 s** when a shift on another donut than the one behind
  the title is clocked into, or the colour-blind colours are switched; no play goes on behind it (D460).
- **The first bagel of a session holds the picture up for a moment** while its plate is made: 1.4 s here,
  drawn in software, against 0.4 s for every later change of plate. At least 0.3 s of it is arithmetic, which
  no graphics card shortens (D566).

### Rules, money and words

- **The payback card does not always read the last two minutes.** The brief: "from the player's own last two
  minutes of play". Time standing still is passed over (D137), and the Glazier's deck width and top speed and the
  swarm's follow gain read the last ten minutes where the last two hold less driving than those ten (D167;
  `tests/rules/timeclock.test.ts`).
- **A Second Helping runs out of things to buy with its stars.** The reference player holds every perk from
  3 h 35 min to 3 h 41 min on, and 72 to 81 Gold Stars are left at the end (donuts 11, 22, 33 and 44). Of
  the perks only the swarm's house rule speeds up the late game by much (D200, D526).
- **A chain of popping candy left burning goes off all at once** when the player comes back after time away: paid
  in full, and never seen burning (`tests/rules/combos.test.ts`, 'a chain left burning goes off on the first tick
  back, all of it, and a save made then loads').
- **A crash costs up to half a minute.** A page that is closed, reloaded or left in the middle of play keeps
  everything (D562). A browser that crashes or is killed, and a power cut, lose what was done since the last
  save, which is made every 30 seconds.
- **The game says "Exported as …" as soon as it has handed the file over**, also when the player then
  cancels the question where to put it, in a browser set to ask or in the desktop window: a page is not
  told.
- **A save from an older development build is brought up to date without a word** where levels are paid back or a
  perk is put back: the player finds the money or the stars and no message (D404, D405).
- **The credits do not name a maker.** `credits.maker` reads "[The maker's name goes here]" in both languages, for
  whoever ships the game to fill in.

### Small windows

- **At 640 x 480 the heads-up display has no room for everything it can say at the same moment**: with a
  plaque, a find, a prompt and the fork's gauge up at once, pieces meet. In the first minute and four hours
  in, as they stand from one minute to the next, nothing does (D545).

### The picture

- **The tube ride flashes 5.5 times a second** without "Reduce flashing", and 2 with it, which holds it to
  the brief's three (D492; `tests/e2e/comfort.spec.ts` prints both).
- **A gust across the ring ends out of sight**: the glaze drops under the eye's horizon from about 14 m on, so the
  far end of the strip a gust clears cannot be seen while it blows (D215).
- **At 150% text the reticle's hole is wider than the see-through part of the driver** in front of it, 8 pixels
  against 6.5 in radius on a screen 800 pixels high (D285, D511).
- **Nine pairs of the donut's sprinkles, in zones 1, 3, 5 and 6, and seven of the bagel's, there and in zone
  9, are told apart by their pattern, not their colour**, for one kind of colour blindness or another, in the
  colour-blind palette (D297, D566).
- **The pieces' shadows are not true to the lamp**: longer than real ones where it hangs overhead, shorter where
  it stands low (D504).
- **Pieces past the 4,096th taken off in one frame vanish without an effect** (D401). Never reached at four hours
  in.
- **A photograph is as large as the canvas.** With the resolution turned down, by hand or by the game itself
  on a slow machine, the file is that much smaller: a 640 x 400 window drawn in software gave 320 x 200. Raise
  Resolution in Settings for a larger one (D563).
- **On foot there is nobody to put in a photograph**: the game has no body for the player except at the
  Glazier's wheel. And the photo camera keeps out of the furniture at the Pass only; it can be flown into the
  Glazier, the crew and the suction posts, and shows their insides.
- **The title shows an untouched donut, or an untouched bagel,** when the page is opened afresh and the saved
  shift is a Second Helping: its own sprinkles are laid when it is opened (D516, D565).
- **On Medium and High the canvas keeps an edge-smoothing buffer of its own for the whole frame**, which only the
  tool in the hand uses (D272, D280).

### What the graphics pass leaves weak to the eye

Looked at on 2026-12-24 in the build with every job of the pass merged: drawn in software, 1280 x 800, on
High unless Low is named. The pictures are in `docs/screenshots/m7/weak/`. Mended since, with pictures
before and after in `docs/screenshots/m7/afar/`: rock candy that looked like cut gems, the edge round the
player where the modelled candy gives way to the painted (both D552), and the sharp point of dough beside a
long drip (D553).

- **The border between two zones runs in square steps.** The pieces change from one kind to the next tile by
  tile, about 2 m at a time: seen up close between zones 3 and 4, and from 20 to 30 m off between zones 2
  and 3. Zone 10's border on the far wall shows the same steps, softened. A piece belongs to the zone of its
  tile, so the steps are true.
- **Lanes left in zone 10 have ragged outlines** when seen from across the hole. The outline is what is
  really left there, for the machines finish a zone tile by tile. Drawn smoother it would show covered
  ground as clean.
- **On High the light along the foot of a cleaned patch's edge is broken by notches**, a few pixels long.
  They are the gaps between the diner's lit panes, mirrored in the rounded edge.
- **Chrome near the glaze looks pink**, most of all in the golden hour: the time clock's post at the Pass.
  It mirrors pink glaze.
- **Gold leaf and coconut are a little smoother where the frosting paints them** than as models, from 15 m
  on at High: about four fifths of the grain (D552).
- **At the ending the hand's fingers are out of sight** behind the donut while it holds the plate: it takes
  the rim across the hole, which cannot be seen from the Pass. While it reaches down they all show. The
  camera stays the player's (D174, D531).

## 4. What the tests could not measure, or were not run on

- **No frame rate was measured on real graphics hardware**; this machine has none. The brief: "You cannot measure
  real frame rates on real graphics hardware from a headless machine; say so in the final report and rely on the
  counts above as proxies." Whether the brief's floor, a handheld with a four-core laptop-class processor and
  integrated graphics at 1280 x 800, holds 30 frames a second, or the 60 the brief aims for, is not known
  (TECH-059, TECH-060). What stands in for it was measured by the final `npm run verify`, on 2026-12-25 with
  nothing else running (the ledger rows named; D471). What was taken beside other work, or by hand, is from
  earlier days:

| Budget | Limit | Measured | Row |
|---|---|---|---|
| Draw calls in the densest view at High | 200 | 124; 130 with a step of a new time of day; 174 if the whole room were drawn in that frame | TECH-047, D483 |
| Triangles, the same | 1,200,000 | 1,014,680; 1,060,592 with such a step; 1,141,081 with the whole room; 1,091,239 in a longer search by hand on an earlier build | TECH-047, D473 |
| Live pieces, the same | 150,000 | 127,082 | TECH-047 |
| The page's own work a frame at Low, late in the game, 95 frames in 100 | 8 ms | 2.8 ms; 4.5 beside other jobs | TECH-048 |
| One tick of the simulation | 1.5 ms | 0.025 ms | TECH-043 |
| The longest stretch of an autosave | 8 ms | 1.8 ms in the browser, 4.8 in Node; **9.6 at a load of 10** | TECH-051 |
| Playable after the page is opened | 3 s | 2.01 s; **up to 3.3 beside two other jobs** | TECH-053 |
| Memory after a second half hour of late game | 10% more at most | 0.6% more: 131.5 MB, then 132.3 MB | TECH-049, D517 |
| A save | 1 MB | 114,935 bytes; the worst that can be, 788,571 | TECH-050 |
| The build after gzip | 1.5 MB | 650,075 bytes | TECH-052 |
| Half an hour away, at loading | 250 ms | 38.2 ms | TECH-046 |
| A whole playthrough without pictures | 180 s | 11.6 s | TECH-044 |
| The balance matrix | 3,600 s | 818 s; 2,633 beside other work | TECH-045 |

- **Two of those are over their limit where the machine was busy** (in bold). The brief has a browser timing fail
  only when it misses by more than double, and wants the smaller misses listed here (TECH-056).
- **Graphics drivers.** Every shader is compiled behind the title; what a driver leaves for the first drawing with
  one is not known here, and would show as a hitch at the first pluck, the first gust or the first popping candy
  (D467). What drawing the glaze after the candy saves was measured in software only (D475), and the beige strip
  above some menus was seen, and cured, in software only (D453).
- **The timing that picks the graphics setting** (D452) has never run on a graphics card. Not known: whether its
  thresholds, half of a frame at 60 a second, suit real devices; whether the title's view stands for a whole
  shift; whether a sleeping chip is woken in time. Where a browser gives every card the same name, to keep it
  private, a new card is not timed again; and on a screen faster than 60 a second the resolution is not lowered to
  reach its rate. Measured again from the title with a shift saved, it times that shift's donut, not an untouched
  one (D516).
- **The effects at their worst.** When every effect goes off at once, a frame takes 9% longer after 0.2 s and 19%
  longer after 0.4 s than it did before the effects were drawn anew (`docs/PROGRESS.md`, M7-27). That was measured
  in software on Low; Medium and High were not measured.
- **One figure of the effects is held by no test**: the 5 m within which a finished tile stays wet (D522), timed
  in software.
- **A lost picture** (the graphics driver starts again, or the browser takes the graphics away) is only ever
  simulated in the tests. A real one, one while the donut is being made, and phones were not tried (D441).
- **Browsers.** Every automated test runs in Chromium. On 2026-12-24 Firefox 162.0.2 and WebKitGTK 2.52.6
  (Safari's engine) were tried by hand with the finished game (ab373706): the reference player's whole first
  shift, replayed, came to the same state as in Node after each of its 27 ten-minute parts; the shipped
  build starts, plays, opens the Supply Locker, takes a break and goes on after a reload in both; five and
  six sprinkles were plucked with real mouse input; and 36 views on High, Medium and Low look as they do in
  Chromium, with not a word on the console (D480, D481). Where they differ it is by the grain of single
  pixels, and on WebKit's title by words and cards that sit a pixel or two off. On 2026-12-25 a page closed,
  reloaded or left in the middle of play kept everything in both (D562). Not tried: Safari itself; sound and
  a gamepad in either; any browser on a real graphics card; a key let go while Cmd is held on a Mac
  (`docs/JOBS.md`, M7-13).
- **The desktop window was tried on one kind of machine only**: Linux, drawing in software, under a made-up
  screen without a window manager. Not tried: Windows, macOS, a real graphics card, a packaged application,
  and whether full screen fills a real screen (it is granted and given back). Where a card is not good
  enough for it, Electron gives no WebGL 2, and the page then advises "a current Chrome, Edge, Firefox or
  Safari", which does not help in a window; started with `-- --ignore-gpu-blocklist` it draws in software.
  On some Linux systems Electron from npm asks for its `chrome-sandbox` helper to be set up first, and root
  has to start it with `-- --no-sandbox` (D561).
- **Slopes.** On ground at 45 degrees the lowest contrasts are 20.8 for a piece, 30.1 for a zone's mean and 10.8
  for cleaned glaze, against margins of 20, 30 and 10; no test holds them there (D282).
- **Two figures of the brief's field notes were taken as given**, not measured: about 20 microseconds an instance,
  and instance data about 13 times faster when written straight into the array (TECH-033).
- **No one has run the browser tests with everything painted.** Since D472 a test paints only what it looks at;
  `HTS_PAINT=always` paints every frame, and the suite has not been run that way.
- **Two runs of the first fifteen minutes with real key presses and the same code differ by up to 2%** in
  sprinkles plucked, and why is not known (D148). The test allows 20%.
- **`vitest list` cannot list four test files** (`tests/rules/finds-placement-a.test.ts` to `-d`), though
  `vitest run` runs them.
- **The names were checked by web searches**, 68 of them, not by a legal search, and no game was played for it
  (D413, `docs/NAMECHECK.md`).

## 5. Pacing bands met narrowly, or by a reading the brief leaves open

`docs/BALANCE.md` holds every band and its value. The reference player plays each of five donuts three times, and
a band is met on a donut when two of its three runs meet it (D237, the answer of the person who gave the brief).

**Five bands are missed by one of a donut's three runs**, which that rule allows:

| Band | Limit | The run that misses it |
|---|---|---|
| The longest wait for something new | 15:00 | 15:34 (donut 11, third run), 15:34 (33, second run), 15:55 (44, third run) |
| Payback of the first five minutes' purchases, median | 60 to 120 s | 4:07 (donut 22, second run) |
| No level over three times its half hour's median payback | 3 times | 3.9 times: `ride.deck` 1, one of 123 levels (donut 22, first run) |
| The same for the tweezers' twelve later levels, by what they bring a player who plucks (D538) | 3 times | 3.1 times: `tweezers.speed` 5 (donut 22, first run) |
| A find every 10 to 12 minutes, on average | 12:00 | 12:02 (house donut, first run) |

**Shown, and not held** (the reasons are in `docs/BALANCE.md`):

- The reference's own longest gap between purchases passes 4:00 on 7 of its 15 runs, 4:29 at most (donut
  33). The brief's four minutes are for "a policy that buys the best affordable item", and that player meets
  them on every donut, 3:57 at most (D186).
- On one donut alone, the payback medians miss their band on 5 of 15 runs, and the removal rate falls from
  one ten minutes to the next on 11 of 15, by 12.6% at most (donut 22, second run, 4:00 to 4:10). Read by
  itself, two of the fifteen runs meet every band (donut 11, first and second). Both rises are held on the
  five donuts pooled instead, and met there on each of the three runs (D216, D228, both answers of the
  person who gave the brief).

**Narrow passes:**

- A new tool opens at least 1.41 times ahead of the tool in use, by the tools' rates; the brief says "about
  1.5 times", held as 1.35 (D212). In play the least is 1.24 times, held as 1.
- The pooled payback median reaches 41:56 at its highest, held at 44:00 (D207).
- A player who buys no crew takes up to 1.94 times the reference's time; the limit is twice (donut 11, third
  run).
- The median gap between purchases after 3:00 is 99 to 119 s, held at 120.
- The share removed at 4:00 reaches 79.27% on donut 33, held at 80%; its other two runs come to 73.73% and
  76.93%.
- A find comes every 11:58 on donut 33 and every 11:59 on donut 22, held at 12:00. On the runs that pass,
  the longest wait for something new is 14:51 (donut 11), held at 15:00.
- The fast expert takes 0.76 to 0.81 times the reference's time; the floor is 0.75.
- The reference does more than half of all the work itself in every half hour of its 15 runs, 55.4% at the
  least, so the player is always the largest single source. **The casual player, who stands idle for 15% of
  the time, is not quite:** on two of the five donuts the ants take more than it does in 5 of 1,726 half
  hours (one begins every minute), 48.7% against 46.7% at the most (donut 44, the half hour that ends at
  1:50). All the crew together take more than it does in 486 of them, and its own share is 36.8% at its
  lowest (donut 22; PIL-003).

**On donuts no price was fitted to.** The prices and the model's habits were set while looking at the five
donuts above. Twenty others (seeds 101 to 120) were played on 2026-12-24, with the last prices, by the
reference, best payback, expert and casual players. Judged as the matrix judges, with the reference at all
three of its runs, the reference meets every band on 17 of the 20: 101 misses the share removed by 4:00
(82.4% and 80.3%, held at 80%), 104 the first five minutes' payback (3:14 and 4:26, held at 2:00) and 115
the payback of the tweezers' later levels (`tweezers.speed` 4 at 3.1 and 3.2 times the median, held at
three). The best-payback player, which plays each donut once, waits more than four minutes between two
purchases on six (103, 105, 108, 109, 115 and 120; 5:31 at most, on 109). The expert and the casual player
meet their bands on all twenty, and all 60 shifts of the reference ring between 4:14:40 and 4:28:55. Pooled
by fives, the payback medians meet their band on all four groups and the removal rate's rise on three (101
to 105 miss it at two of three runs). Taken donut by donut, 12 of the 20 meet every band these four players
are judged by. Any one of them can be played again with `node tools/balance/seedcheck.ts 101 330`
(reference) and `node tools/balance/seedcheck.ts 101 330 best` (best payback).

**Readings the brief leaves open**, each of which decides whether a run passes:

- "About minute 20" for the first tube inlet and zone 2 is held as 22:00 (D50); "a minute or two at the start" is
  the first five minutes (D108); the payback median may fall a fifth below the highest before it, and its "about
  40 minutes" at the end is held as 44 (D207).
- Only levels bought with a payback in view are judged by payback. The reference plucks for orders only, so
  it sees none on the tweezers' twelve later levels and buys them on its random fifth; they are judged by
  what they bring a player who plucks without a pause (D198, D538). Of the 41 levels whose worth is the
  player's own time, 7 to 14 are bought on that fifth too, where the brief wants them bought "at a sensible
  moment and not by accident".
- A zone counts as something new when it opens, not when it is finished (D199); a Second Helping is judged by all
  its runs, not by one (D200); the five donuts are pooled for the two rises above (D216, D228), and two of three
  runs are enough (D237). D216, D228 and D237 are answers of the person who gave the brief.
- Three rules the model player plays by, written while the bands were being met, are kept (D184, D188, D211); two
  that were no player's habits were taken out (D456, D469).

**The model players are not people.** They never search, hesitate, misread a card or miss a click, and they know
where everything is. How long a person takes is section 2's first item.

**Where the brief's own times came out different** (reference, 15 runs): the scraper opens at 37:07 to 40:20
where the brief has 40 to 50 minutes (TOOL-006, D212); the vac at 1:07:59 to 1:16:31, for 70 to 80 minutes;
the Glazier at 2:14:58 to 2:22:24, for about two hours; the fan at 3:47:39 to 3:55:10, for about 3:40; the
busbots at 1:09:46 to 1:18:30, for about 1:20; the taffy posts at 1:40:24 to 1:47:19, for about 1:50; the
flies at 3:05:37 to 3:13:16, for about 3:00. The starting values that changed, from what a sprinkle pays in
zones 6 to 10 to the number of levels, are in `docs/BALANCE.md` under "What was changed while tuning".
