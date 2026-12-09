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
