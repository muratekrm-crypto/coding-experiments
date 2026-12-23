# Good as New

A first-person 3D game about running one small, worn-out repair shop in a Turkish car repair street. Customers do an impression of the noise their car makes; you find out what is really wrong by ear, hand and nose, then fix it properly, patch it with whatever is lying around, or only say you did. The cars remember, the street remembers, and your apprentice learns everything you do.

## Run it

Needs Node 22.18 or newer.

```sh
npm ci
npm run dev          # the game while working on it; bench pages at /bench/<name>.html
npm run check        # types and tests
npm run build        # the finished game in dist/
npm run preview      # look at dist/
npm run build:bench  # the game and all bench pages in dist-bench/
```

`dist/` works from any folder of a plain file server. It has to be served: opened as a `file://` page, browsers refuse to load the scripts. The build fails if `dist/` holds a file type the publishing platform doesn't serve, or an absolute address. Addresses in texts count too, so write `threejs.org`, not the same with `https://` in front.

## Where things are

Some folders arrive with later tasks.

| Folder | What |
|---|---|
| `src/app/` | start, frame loop, screens, saves, settings |
| `src/sim/` | the rules, pure and without a screen |
| `src/content/` | cars, people, lines, schedule: data and all text a player reads |
| `src/audio/` | sound; `dsp/` is the pure part that makes the samples |
| `src/world/` | everything drawn with three.js |
| `src/hands/` | hands, grips, tools |
| `src/ui/` | paper interface |
| `src/input/` | bindings, mouse, gestures |
| `src/test/` | the handle the test tools use |
| `assets-src/` | Python sources of models and textures |
| `public/assets/` | what they produce, committed |
| `bench/` | pages to try one thing alone, see [`bench/README.md`](bench/README.md) |
| `tests/` | run by Node directly; `boundaries.test.ts` keeps the pure folders pure |
| `tools/` | command line helpers |

## Worktrees

```sh
tools/wt.sh new 0.07   # its own folder and branch gan/0.07, sharing node_modules
tools/wt.sh ls
tools/wt.sh rm 0.07    # refuses to lose uncommitted or unmerged work without --force
```

`node_modules` in a worktree is a link to the main checkout's, so run `npm ci` or `npm install` only in the main checkout.

## Read on

[Design](docs/design.md), [architecture](docs/architecture.md), [plan](docs/plan.md), [decisions](docs/decisions.md), [research](docs/research.md), [credits](docs/credits.md), [how tasks work](docs/tasks/README.md).
