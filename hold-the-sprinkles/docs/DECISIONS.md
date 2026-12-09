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
