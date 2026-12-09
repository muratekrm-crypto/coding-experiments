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
- Real GPU frame rates cannot be measured here; counts and CPU timers are the proxies (see KNOWN_ISSUES later).

## Current milestone: M0 Ground -> M1 The toy

### Done
- `docs/SPEC.md` saved unchanged (98,590 characters, 17,364 words; identical to the file on
  `origin/claude/fervent-franklin-lp3h6k`) and committed.
- Project skeleton: Vite + TypeScript strict + three, Vitest, Playwright, oxlint; `npm run check` and
  `npm run verify` run every layer that exists so far and print a summary table.
- Simulation core foundations: deterministic math, hashing/PRNG, torus geometry and grid, world
  generator (exact total, zones, last sprinkle, candy veins, find placement), game state, movement,
  tweezers, pouch, pouring, state digest. Rule tests green (16 tests).

### Next
- M1: renderer (frosting shader with honest far field, instanced near field, the Pass, hand, pluck
  feedback), input layer (keyboard, mouse, gamepad, hold/toggle), string table (EN + TR), settings
  store, save skeleton, HUD (counter, money, pouch), real-input browser test, screenshots.

### Open problems
- None yet.
