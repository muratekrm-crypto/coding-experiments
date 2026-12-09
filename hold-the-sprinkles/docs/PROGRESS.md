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

## Current milestone: M1 The toy (exit work in progress)

### Done in M0
- `docs/SPEC.md` saved unchanged; project skeleton; `npm run check` / `npm run verify` pipeline; the
  requirements ledger (661 entries); simulation foundations (deterministic math, hashing, torus grid,
  world generator with the exact total, zones, finds, candy veins; state, movement, tweezers, pouch,
  pouring, digest).

### Done in M1
- Renderer: frosting shader with three honest bands of sprinkles (instanced near field, painted from the
  mask, mean coverage from a mipmapped density texture; D16, D17), the Pass and its eight props on a
  clean pad (D18), solid furniture (D19), the tweezers hand, pluck feedback (flyer under 180 ms, shine,
  reticle pulse, hand jab), backdrop room, quality presets, context loss and restore.
- Input: one input layer for keyboard, mouse and gamepad with hold/toggle; pointer lock and the
  clock-in overlay (a real button).
- HUD: rolling counter (screen-reader friendly, D25), money, pouch, prompts (pouch full, at the chute,
  end of frosting, not certified), percentage that moves with the first sprinkle (D21).
- Strings: key-based table, English and Turkish complete for everything shown so far; tests for same
  keys, same placeholders, no unused keys, every character drawable in every bundled face (D24).
- Settings store (separate from progress) and the save skeleton (region format, validation on load; D22).
- Audio: synthesised sound bank (D23) with the climbing pentatonic pluck tick.
- Tests added in M1:
  - rules: saves round-trip and refuse impossible saves; number/percent formatting in both locales;
    furniture collision; movement (5 m/s, sprint, hop, sprinkles never block); find placement over 1,000
    seeds in four shards (D27).
  - content: string table (keys, placeholders, unused keys, glyph coverage).
  - sound (layer 10): every buffer not silent, no clipping above -1 dBFS, no DC offset, intended length;
    the pluck ticks' pitch steps and climb/reset/wrap.
  - browser: a first shift through real input (clock in, pluck ten, walk to the chute, pour, get paid;
    `tests/e2e/toy.lock.spec.ts`, about 35 s); Node/browser determinism over 1,500 recorded ticks; the
    honesty check (layer 7 part; D30), proven to fail on two broken builds.

### Next (to close M1)
- Run `npm run check` green, commit and push.
- Save a set of M1 screenshots under `docs/screenshots/m1/` and look at each one.
- Record M1 requirements in the ledger with evidence.

### Then: M2 The economy
- Catalog and purchases, zone certificates, tiles and Clean Sweep, ants, saves wired to autosave and
  slots, the balance simulator with the reference policy, then the first independent review.

### Open problems
- Beyond the horizon the backdrop is a flat fogged band; the diner (counter, mug, window) comes in M6.
- The hand-over between instanced sprinkles and the shader's painted ones at the field radius can show
  a faint ring when moving; a dithered cross-fade is the planned fix (M6).
- Far-field colour for multicolour toppings averages to a muted tone (a linear mean of the variants,
  physically right, maybe not the most pleasing); revisit with the art pass in M6.
- `vitest list` cannot collect the sharded find tests (they register in a loop); `vitest run` is fine.
