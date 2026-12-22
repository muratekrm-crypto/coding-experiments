# coding-experiments

This repository holds one project: **Hold the Sprinkles**, a first-person 3D incremental game for the
browser, in `hold-the-sprinkles/`. The build brief is `hold-the-sprinkles/docs/SPEC.md` (saved unchanged;
never edit it).

## After any restart: read these first, in this order

1. `/home/user/coding-experiments/hold-the-sprinkles/docs/PROGRESS.md` (current milestone, what is done, what is next, open problems)
2. `/home/user/coding-experiments/hold-the-sprinkles/docs/DECISIONS.md` (numbered decisions and why)
3. `/home/user/coding-experiments/hold-the-sprinkles/docs/requirements.json` (the ledger: every requirement, status, evidence)
4. `/home/user/coding-experiments/hold-the-sprinkles/docs/SPEC.md` when a detail is in doubt: the exact wording matters

Then follow the working agreement below: the work goes on by itself, one job after another, unless
`docs/PROGRESS.md` says at its top that it is stopped. While it goes on: decide, record, continue.

## Working agreement with the user (from 2026-12-15, D194; changed 2026-12-20, D320, D339 and D340, and 2026-12-22, D446)

- When a job is finished (merged), start the next one at once: the user does not need to type
  "continue" (D320) and is not asked whether to go on. There is no usage limit any more (D339). Jobs that
  keep to different files run two at a time (D340).
- Every job left is in `hold-the-sprinkles/docs/JOBS.md` with a tier from 1 (very easy) to 5 (very
  hard). A job runs as a subagent on its tier's setting: tier 1 the smaller, faster model at default
  effort; tiers 2 to 5 the main model at default, high, extra-high and max effort. Since 2026-12-22 the
  main model is its newer version, as the user asked, the one this chat is set to (D446): whenever the
  chat's model changes, check which version a new job gets.
- After every big update (each milestone exit, and every tier 4 or 5 job), show the user a demo of the
  game and ask for their opinion, without waiting for the answer: go on with the next job, and when the
  answer comes, review it and do what they ask (D320).

## Commands (run inside `hold-the-sprinkles/`)

```bash
npm ci                 # install (exact pinned versions)
npm run dev            # dev server on http://127.0.0.1:5173/  (test hooks on: add ?test=1)
npm run build          # production build -> dist/ (static, relative paths, no test hooks)
npm run build:test     # test build -> dist-test/ (same game plus window.__hts)
npm run check          # quick gate for every commit (static, rules, content, one balance seed, first minutes via real input)
npm run verify         # every verification layer; slow; the gate for milestone exits and for done
npm run test:rules     # vitest: simulation rules        (HTS_FIND_SEEDS=30 for a fast run)
npm run test:content   # vitest: content tables
npm run balance        # balance simulator (tools/balance/run.ts; --quick, --matrix)
npx playwright test    # browser tests (needs both builds; uses the preinstalled Chromium)
node tools/ledger.ts   # requirements ledger: summary, list, set <ID> <status> "<evidence>"
```

Browser tests use the Chromium already installed under `/opt/pw-browsers` (Playwright 1.63.0 is pinned to
match it). Do not run `playwright install`.

## Architecture invariants (docs/SPEC.md, "Technology and architecture")

1. `src/sim/` is a pure simulation core: no DOM, no three.js, no wall clock, no `Math.random`, and no
   engine-dependent float functions (use `src/sim/dmath.ts`, not `Math.sin`). Fixed 60 Hz ticks. State
   changes only through `step(sim, input)` and `applyCommand(sim, cmd)`. Same seed + command log = same
   `hashState`. `tsconfig.sim.json` compiles it with no DOM lib to enforce this.
2. `src/content/` is typed data tables (tools, catalog, toppings, zones, crew, perks, tickets, finds,
   achievements, strings). Rules read tables; nothing about a specific item is written into the rules.
3. `src/render/` reads simulation state and plays effects from events; it never decides anything.
4. `src/ui/`, `src/audio/`, `src/platform/` listen to events and send commands; none of them changes
   simulation state directly. One input state is written by keyboard, mouse and gamepad together.
5. `tools/` holds the balance simulator, bots, report generators and the check/verify pipeline. They
   import `src/sim` directly and run under plain Node (TypeScript with erasable syntax only, explicit
   `.ts` import extensions, no `enum`, no parameter properties).

Other standing rules: sprinkle counts are integers; money is integer `mc` (thousandths of a cent,
$0.01 = 1,000 mc) and is rounded down on screen; every string goes through the key-based table in both
English and Turkish; test hooks exist only in dev/test builds (`__TEST_HOOKS__`).

## The eight pillars, one line each

1. The number only goes down, and it is honest: exactly 31,415,926, each one tracked, never added back.
2. Every purchase is felt: a new verb, a removed friction, or a visible 10%+ change.
3. The verb stays yours: automation carries and multiplies; the active player is the largest contributor.
4. No chores on top of the chore: no stamina, fuel, timers, quotas, upkeep or fail states.
5. Always a few minutes from something new, and always something affordable soon.
6. Deadpan, brief, handmade: jokes in one-line flavour text, mechanics in plain words.
7. End on a high: finish while still accelerating, stage the ending, then offer seconds.
8. Comfortable for hours: everything that strains hands, eyes or stomach has an option from minute one.

## Working rules

- Work on branch `claude/affectionate-hypatia-shd35w`; commit when `npm run check` is green; push with
  `git push -u origin claude/affectionate-hypatia-shd35w`. No pull request unless asked.
- Update `docs/PROGRESS.md` at the end of every block of work, and `docs/DECISIONS.md` for anything a
  maintainer would otherwise have to guess.
- A requirement is done only with evidence (a command and its output, a test name, or an image that was
  actually opened). Record it in the ledger with `node tools/ledger.ts set`.
- Do not weaken a band, delete a check or tune a policy to get to green. If a check is wrong, fix the
  check and record why.
- The research behind the brief lives on branch `origin/claude/fervent-franklin-lp3h6k` under
  `research_notes/` and `reports/`; it is background only and never overrides the brief.
