# The Lying Map

A puzzle game about a map and the land beside it.
Whatever you change on the paper, a river rubbed out or a name moved, happens in the valley.
Change the map until the postie can walk to the letterbox.

## Build, test, run

Needs Node 22.18 or newer.

```
npm ci
npm run build    # dist/index.html: the whole game in one file; open it from disk or put it anywhere
npm run dev      # readable build in dist-debug/, made again on every change; prints the address
npm test         # tests/**/*.test.ts with Node's own runner
npm run check    # types
```

`npm run build -- --debug` makes the readable build once. The browser tests, and the two tools below, use the Playwright and
Chromium of the machine; the tests are skipped where either is missing. `strip.mjs` also needs ImageMagick.

```
node tools/shot.mjs out.png --size 1920x1080      # one picture of the game
node tools/strip.mjs out.png --frames 8 --ms 100  # frames of a movement on one sheet
```

Both take `--help`. They show `dist/index.html` unless told otherwise, so build first.

## Where to read on

- [docs/design.md](docs/design.md): the game
- [docs/architecture.md](docs/architecture.md): how it is built, and what the parts promise each other
- [docs/plan.md](docs/plan.md): tasks and where they stand
- [docs/agent-brief.md](docs/agent-brief.md): how we work
