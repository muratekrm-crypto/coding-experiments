# Decisions

Numbered, newest last. One or two sentences of reasoning each.

- **D1. Project directory.** The game lives in `hold-the-sprinkles/` because the repository root is not
  empty (it has a README). `CLAUDE.md` is at the repository root, where sessions start.
- **D2. SPEC source.** `docs/SPEC.md` was copied from `prompts/hold-the-sprinkles-build-prompt.md` on
  branch `origin/claude/fervent-franklin-lp3h6k` rather than retyped; its character and word counts
  (98,590 / 17,364) match the pasted brief exactly.
- **D3. Playwright 1.63.0, not 1.65.** The container ships Chromium build 1243 for Playwright 1.63.0 and
  the environment forbids installing another browser. Pinning the matching version keeps `npm ci` +
  `npm run verify` working from a clean clone here. Upgrading is a one-line change where a newer browser
  can be installed.
- **D4. oxlint for linting.** TypeScript 7 has no JavaScript API, so typescript-eslint would need a
  second TypeScript beside it. oxlint needs no compiler. Type errors are caught by `tsc` itself.
- **D5. Display face is Barlow Condensed, not Big Shoulders Display.** The brief requires tabular
  numerals for counters and says to choose another face if the example lacks them. A font probe
  (fontkit) showed Big Shoulders Display has no `tnum` feature and uneven digit widths; Barlow Condensed
  (OFL, highway-signage heritage) has `tnum` and full Turkish coverage. Body: Atkinson Hyperlegible Next
  (`tnum` present). Tickets and receipts: IBM Plex Mono (monospaced digits). The probe runs as a content
  test.
- **D6. No star or arrow glyphs from fonts.** None of the bundled fonts has U+2605 or U+2192 in the
  latin subsets, so Gold Stars and "current -> next" arrows are inline SVG icons, never text glyphs.
- **D7. Deterministic math.** The simulation uses its own sin/cos/atan2 (fdlibm kernels on + - * /
  only, `src/sim/dmath.ts`) so state hashes agree across JavaScript engines, not just between Node and
  Chromium. Presentation code may use `Math.*`.
- **D8. Sprinkle representation** follows the brief's suggestion: 4096 x 1024 cells, a 16-bit mask per
  cell, slots on a jittered 4 x 4 lattice with position, rotation and variant from `hash32(cell*16+slot)`
  (mirrored in GLSL). Counts per cell are the row's expected density with randomised rounding; a seeded
  fix-up pass then adds or removes single sprinkles until the total is exactly 31,415,926.
- **D9. The Pass stands on a clean pad.** Cells within 1.9 m of the Pass start empty so no sprinkle is
  hidden under furniture; the fix-up pass (D8) puts those sprinkles elsewhere, so the total stays exact.
- **D10. Zones by walking distance.** Each tile gets its straight-line (u, v) walking distance from the
  Pass, warped by two octaves of seeded value noise; tiles are sorted and cut where the running sprinkle
  count crosses the share targets. Zones are therefore sets of whole tiles with organic outlines, and
  the shares come out within 0.04% of target.
- **D11. Money unit.** Integer `mc` (thousandths of a cent). The whole economy stays far below 2^53.
- **D12. The Pass is at u = 0.** The u-wrap seam runs through the most-visited spot on purpose, so any
  seam bug shows up in the first minute of every test instead of four hours in.
- **D13. Tool reach is measured along the surface from the player's feet** (2.5 m for the tweezers),
  which is cheap in (u, v) and reads naturally in first person.
- **D14. Rates use accrued value.** Per-source income for the Time Clock and payback estimates is the
  value of sprinkles at the moment they are removed, not the moment the pouch is poured; over a minute
  the two agree, and accrual is not lumpy.
- **D15. Two builds.** `vite build` makes `dist/` (no hooks); `vite build --mode test` makes
  `dist-test/` with `window.__hts`. Browser tests run against built bundles served by `vite preview`,
  which is closer to what ships than the dev server. A test greps `dist/` to prove the hooks are absent.
- **D16. The sprinkle mask is a raw WebGL 2 texture.** `R16UI`, 4096 x 1024, one texel per cell, made
  with `texStorage2D` and wrapped in three's `ExternalTexture`. Changed tiles are uploaded as strips
  eight rows tall with `UNPACK_ROW_LENGTH`/`SKIP_*`, so the cost follows what changed (adjacent dirty
  tiles merge into one strip); three's `DataTexture` would re-upload the whole 8 MB on any change.
- **D17. Three bands of sprinkles, all from the grid.** Near the player (the preset's field radius),
  each sprinkle is an instance whose id is `(cell << 4) | slot`. Further out, the frosting shader draws
  the sprinkles from the mask while a cell still covers more than about 1.5 pixels (up to four samples
  along the pixel footprint's long axis, so grazing views do not alias). Beyond that it shows mean
  coverage `1 - exp(-n (foot + side cot E))` from an R8 density texture (one texel per cell, value
  `round(popcount * 255 / 16)`), mipmapped and anisotropically filtered by the hardware. The far field
  therefore still shows where sprinkles remain (brief, "Rendering"), and nothing in any band is
  invented: the honesty check (D30) compares each band's source with the grid.
- **D18. The Pass stands on a 3.2 m pad (supersedes the 1.9 m in D9).** Eight props in a U that opens
  toward the spawn (chute, locker, ticket rail, bell, time clock, shelf, jukebox, plaques), each with a
  capsule footprint. The pad is big enough that every footprint plus a step of clearance is bare glaze,
  so no sprinkle hides under or inside furniture. The last sprinkle sits 2.35 m out, in sight of the spawn.
- **D19. Furniture is solid, and a gap that is too narrow stops the player.** A step is pushed out of
  the capsules (up to four passes); if it would still end inside one, the player stays where they were
  instead (`resolvePropStep`). Velocity loses whatever the furniture took away, and walked distance
  counts only real displacement. Tested at every prop, in the pocket between chute and shelf, and from
  a start inside a prop.
- **D20. Field of view is horizontal.** The setting (60 to 110, default 80) is the horizontal angle,
  as players of PC first-person games expect; the camera's vertical FOV follows from the aspect ratio,
  so ultrawide screens see more to the sides rather than less above and below.
- **D21. The percentage moves with the first sprinkle and never rounds up.** It is shown with more
  decimals the smaller it is (one sprinkle reads 0.000003%), always rounded down, '0' at zero and
  '100' only when it is exact. The caption reads "{pct} cleared".
- **D22. Save format.** A JSON header (versions of the save format, world generator and tables; seed;
  counters; player) plus 64 region blobs of 512 x 128 cells in "swept" form (`0xFFFF` for an empty cell,
  otherwise `orig & ~rem`), deflated in `src/app/save.ts`. Loading recounts every tile and zone from the
  mask and refuses a save whose counter does not match, that would put a sprinkle back, or whose counts
  and currencies are not finite non-negative integers.
- **D23. All sounds are synthesised in plain JavaScript at start-up.** 48 kHz buffers, peaks limited to
  -1 dBFS, a 0.5 ms fade-in and a 4 ms fade-out on every buffer (no clicks). The pluck tick climbs one
  pentatonic step per pluck inside a 0.6 s window and wraps after twelve. The same code renders offline
  in Node for the sound tests (layer 10), which is how "not silent, no clipping, no offset, right length"
  is checked without a sound card.
- **D24. Bundled fonts come from @fontsource packages.** woff2 only, latin and latin-ext subsets, with
  `src/ui/fonts.css` copied from their weight files so Turkish letters come from latin-ext. A content test
  opens every face with fontkit and checks that every character of every string (both languages and
  the pseudo-locale) has a glyph.
- **D25. The counter is read as a number, not as digit wheels.** The rolling wheels are `aria-hidden`;
  a visually hidden span holds the plain number. There is deliberately no live region: a value that
  changes several times a second would flood a screen reader. The clock-in control is a real `<button>`.
- **D26. Real-input tests run at 50% render scale.** The container renders with SwiftShader (no GPU):
  about 1.7 frames a second at 1280 x 800 full resolution and about 6 at half. Input is handled per
  frame, so the closed-loop mouse control in the tests needs frames; half resolution changes nothing
  the tests check.
- **D27. The 1,000-seed find test is sharded.** Four test files take every fourth seed, in tests of 25
  seeds, so vitest runs them in parallel and no single test runs for minutes. `npm run check` sets
  `HTS_FIND_SEEDS=30`; `npm run verify` runs all 1,000.
- **D28. Screenshots kept in the repository are JPEG.** Quality 85 at 1280 x 800 is about a tenth of
  the PNG size, and the documents only need to show what was looked at. Tests that compare pixels read
  the canvas directly and never use these files.
- **D29. Test hooks can draw without time passing.** `__hts.draw()` runs one display frame with
  `dt = 0`: the renderer catches up with the state and nothing ticks. Replays that interleave rendering
  with recorded inputs (the honesty check) stay exact this way; `advance()` would add game ticks with
  the game's own idle input.
- **D30. The honesty check reads the GPU back.** Layer 7's "the picture is honest" is checked in the
  browser after a recorded shift (plucking, pouring, a long walk): every instance drawn near the player
  is a bit of the grid and every bit in those tiles is drawn, once; every cell's density byte matches its
  count; and a 512 x 256-cell block around the player is read back from the GPU mask and density
  textures through a framebuffer and compared with the grid. Two deliberately broken builds (a field
  that drops slot 0; density strips never uploaded) both fail it.
- **D31. The pour stream starts at the bottom of the view.** The pouch sits at the hip, which is out of
  the field of view whenever the player looks at a funnel, so poured pieces come into view from just
  below the reticle (the pouch held out) and arc into the mouth. One piece per sprinkle poured, at most
  six a frame; a faster pour makes the stream wider instead (merged, never dropped). Colours follow the
  toppings that went into the pouch.
- **D32. Screens are staged through hooks, written outside test-results/.** `__hts.play()` ticks the
  game with a scripted input through its own path, so effects, sounds and the HUD react as in play
  (screenshots only; real-input tests never use it); `teleport()` also resets the camera's
  interpolation. Images go to `artifacts/screens/` (ignored by git) because Playwright empties
  `test-results/` at the start of every run; the ones that were looked at are copied to `docs/screenshots/`.
- **D33. Display text gets a line-height of at least 1.2.** Barlow Condensed's glyph box is 1.2 em
  (ascent 1.0, descent 0.2). A tighter line made the money value and the title overflow their boxes in
  the layout check, and would let Turkish accents (İ, Ş, Ğ) spill out where a box clips.
- **D34. Catalog prices are fitted to planned purchase times.** `tools/balance/design.ts` gives every
  level a target purchase time for the reference player. `tools/balance/fit.ts` plays the steady model on
  three seeds and moves each price by about exp(-0.6 D/10) for a level bought D minutes late (income grows
  about e-fold every ten minutes in the first hour), keeps prices rising along every path each round, and
  rounds to menu numbers at the end. Only levels planned inside the run's horizon are fitted; later levels
  (tweezers speed 4-6, hopper 3-5, permits 5-8 and the like) are placeholders until their systems exist
  and the runs reach them. The fit changes prices only, never the model players.
- **D35. How the bots play the model players.** The model table is followed literally; what it leaves
  open is decided here. Hands: the share of the raw rate is enforced by rationing, the tweezers in plucks
  (share x pluck rate) and the area tools in sprinkles (share x raw rate x (1 - overlap); the brush's raw
  rate already counts the 0.85 of a disc a stroke covers on average, so that factor is divided back out).
  Up to 3 s of work may be banked while moving between patches. The brush strokes a global hexagonal
  lattice spaced for the model's overlap and skips spots with less than a third of a disc left; the
  scraper mows lanes spaced width x (1 - overlap) across runs of up to nine tiles, alternating direction.
  Travel is at 1/(1 + extra walk) of full speed, sprinting beyond 2.5 m, round the Pass furniture on a
  visibility graph. A catalog visit costs its base plus per-purchase seconds and is taken only when
  something is bought; the reading pause comes at the first visit and at the first sight of each unlock,
  of certificates and of inlets; idle time is taken in blocks (the idle share of every minute). The bot
  shops whenever it pours at the chute; from elsewhere it walks to the Pass when something it would buy
  is affordable and the trip is at most 15% of the time since its last visit. It works the nearest
  workable tile to the inlet it pours into, in the oldest certified zone that has work left (D52). Inlets and colonies are placed in the world within reach
  (the map arrives in M3): a free permit is placed at the work when the nearest inlet is over 6 m away;
  a stale inlet (no workable tile within 12 m) is fetched only when the nearest one is over 15 m away
  (a fetch costs a walk and two placements); idle colonies are moved to the nearest workable spot clear
  of the player's work and of the other colonies.
- **D36. "About 1.5 times ahead" is read on the delivered rate.** A new tool's raw rate jumps far more
  than 1.5x (tweezers 3.6/s to a new brush 14/s; a full brush 91/s to a new scraper 151/s), because
  each jump is soon held back by the pouch and the walk. The check is on what the reference player
  actually removes in the minutes before and after the unlock.
- **D37. Items whose benefit is not income state a worth.** Convenience levels (snap radius, ant range)
  carry `worth`, the share of the player's time a level is taken to save; the payback estimate and the
  policies use it, as the brief asks.
- **D38. The scraper's slowdown is its own stat.** While the blade is loaded (it took sprinkles in the
  last 12 ticks) the walk is capped at `pushSpeed`, 1.25 m/s to start (a quarter of walking); the "no
  slowdown while pushing" levels raise that cap.
- **D39. Instant deposit bypasses the inlet's intake.** With it the pouch empties at once into any inlet;
  the intake is an early friction only (the HUD says when an inlet is the limit).
- **D40. Credit when stuck.** When every certified zone is finished and the next certificate cannot be
  paid for with wages plus the pouch, management issues it on credit; half of each later payment goes to
  the debt until it is settled.
- **D41. Where the catalog is.** Within 4.2 m of the centre of the Pass (the Supply Locker), or anywhere
  once the pager is owned.
- **D42. Placement rules.** At the reticle within 4 m; never on the Pass pad (3.8 m from its centre);
  1.5 m clear of the frosting edge; inlets 4 m from each other and from the chute; colonies 3 m apart.
  Picking up refunds everything, so moving is free. The 4 m reach belongs to the interface in the
  world; the rules check only the spot, so the map (M3) can place anywhere with the same rules.
- **D43. Ants.** Each colony carries sprinkles from the nearest unfinished tiles of certified zones within
  its range, working each tile from the corner nearest its box, at `antRate` sprinkles a second (accrued
  at 10 Hz). They are paid at once and need no pouch. An idle colony banks nothing. Ants never take the
  last sprinkle and never pick up finds.
- **D44. Clean Sweep pays at once.** When a tile being worked drops to 3% of its starting count, the
  stragglers are removed, credited to whoever set it off and paid at once together with the tile bonus
  (tile bonus x starting count x zone value).
- **D45. Activity classes and the history ring.** Every tick is one of work, walk, pour, waiting with a
  full pouch, or idle. Every 10 s the cumulative counters (activity, removal and value by source group,
  tool work) are written to a ring of 60 snapshots; any rate over the last ten minutes is a difference of
  two snapshots. The Time Clock and the payback estimate read the same ring.
- **D46. The payback estimate.** `src/sim/econ.ts` splits the last 120 s of the player's time and asks
  what the level would save or add: a tool level shortens tool time by the rate ratio, a pouch level
  shortens the walks it causes, a pour level shortens pouring, a value level multiplies the income it
  touches, a colony adds its rate at the value ants are earning, a convenience level adds its stated
  worth. It gives no estimate for certificates, planned rows or a window shorter than 10 s. The catalog
  card and the policies use the same function. The expert judges a certificate by what the next zone's
  sprinkles would add at its current removal rate.
- **D47. Pouch and pour are sized to the work.** Pour 20/s and intake 40/s to start; funnel 35-450/s;
  intake 100-1,500/s; the pouch holds 40-260 (apron), 500-2,400 (tub) and 3,500-14,000 (hopper). After
  each fix a full pouch holds about 10-20 s of the current tool's work and a pour takes 1-3 s, so the
  trip to the inlet is a rhythm, not a chore. Ants start at 5/s a colony (6-19/s with levels) so the
  player stays the larger share (over 60% in every 30-minute window of the first hour).
- **D48. Save format 2.** Adds placed colonies, catalog levels by item id (unknown ids and levels past an
  item's end are refused), debt, the activity counters, tool work and the history ring. A tile is done
  exactly when its remaining count is zero; loading checks it, and certificates, placed inlets and
  colonies against what is owned. Format 1 saves migrate with empty values for the new fields.
- **D49. The scraper is gated by the pouch.** It requires bus tub level 4 (with the zone 2 certificate
  and brush radius 4). Under the path rule the unlock's price is the floor of all its upgrades, so an
  expensive unlock would price its upgrades out of reach; a cheap unlock behind the tub keeps both the
  arrival (about 41 minutes) and the upgrades where the plan wants them, and a bigger pouch before a
  faster tool is the order the player needs anyway.
- **D50. "By about minute 20" is checked as 22:00 at the latest** (first tube inlet placed, zone 2
  certificate). The brief gives no tolerance; a tenth was taken.
- **D51. What the balance run gates in M2.** Runs go to 62 minutes on seeds house, 11, 22, 33 and 44 for
  the three model players. Gated: the first-minutes bands, the share bands at 0:30 and 1:00, and the
  player's share of removal in every 30-minute window. Reported with their result but not yet gated:
  cadence and novelty (their beats arrive with tickets, milestones and finds in M4), payback (see the
  open problems), and the rising removal rate. Each is gated once what it measures exists. Amended:
  purchase cadence (median gap in the first 30 minutes, median gap after, longest gap) is gated over
  the horizon of the run, since everything it measures is built; novelty, payback and the tool jumps stay
  reported.
- **D52. The reference player finishes a zone before moving on.** The bots work the nearest workable
  tile of the oldest certified zone that still has work, and only then the next zone. The brief notes
  that zone 1 is finished around 0:30, and it lists a separate far-zone rusher that "works the newest
  zone", so the reference player does not. Before this change the bot drifted outward from its inlet
  once zone 2 opened and zone 1 lingered until about 0:56; now zone 1 is finished at about 0:28 and
  zone 2 at about 0:55, and the zone-finished beats close the longest novelty gaps (about 10-16 minutes,
  was 16-19). Prices were refitted to the plan afterwards (D34's procedure); the fit raised inlet permit
  level 1 back to $12, which made one seed's first inlet late (22:14), so that level stays at $6.
