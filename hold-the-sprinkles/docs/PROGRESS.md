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

## Current milestone: M2 The economy (starting)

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

### Next: M2 The economy
- Content tables for the whole game with first values (planned rows marked), the catalog and purchases
  with the PAID stamp, brush and scraper, carry/legs/paperwork branches, tiles and Clean Sweep, zones and
  certificates (including credit when stuck), the Time Clock, saves wired to slots, backups and autosave,
  the balance simulator with the three model players; exit on the first-minutes and share bands to 1:00,
  then the first independent review.

### Open problems
- Beyond the horizon the backdrop is a flat fogged band; the diner (counter, mug, window) comes in M6.
- The hand-over between instanced sprinkles and the shader's painted ones at the field radius can show
  a faint ring when moving; a dithered cross-fade is the planned fix (M6).
- Far-field colour for multicolour toppings averages to a muted tone (a linear mean of the variants,
  physically right, maybe not the most pleasing); revisit with the art pass in M6.
- `vitest list` cannot collect the sharded find tests (they register in a loop); `vitest run` is fine.
- The tweezers read large in frame at the default 80 degree field of view; revisit with the hand pass (M6).
