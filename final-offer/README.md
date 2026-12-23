# Final Offer

> Push the price until the customer heads for the door, then call them back.

A card game about haggling in a grand bazaar, played as a shadow theatre: dyed, backlit leather puppets on a lit cloth, drawn and scored in code. TypeScript and PixiJS, built into one self-contained HTML file.

## Commands

Node 22.18 or newer. Run everything inside this folder.

| Command | What it does |
|---|---|
| `npm ci` | installs the pinned packages |
| `npm run dev` | development server |
| `npm run check` | types, layer rules and all unit tests |
| `npm test` | tests only |
| `npm run build` | builds `dist/index.html` and checks it in headless Chromium |
| `npm run audio` | makes every sound again (needs ffmpeg); `audio:check` measures them, `audio:demo` builds a page to listen to them |
| `node tools/build-check.mjs shot.png` | checks an existing build again and takes a screenshot |

`sim`, `shots`, `play` and `sheet` are reserved; each prints which task brings it. The build check needs Playwright installed globally (with `NODE_PATH` pointing to it); it is not a dependency of the project.

## House rules in short

- Relative imports carry the `.ts` ending and only erasable TypeScript is used, so `node src/sim/whatever.ts` runs core, content and sim without a build.
- `tests/layers.test.ts` guards the borders between the folders of `src`.
- Every content, art and audio group has its own file; the `index.ts` of the area merges them and throws on duplicate ids.

## Documents

In `docs/`: `brief.md` (what was asked for), `plan.md` (tasks and status), `design.md` (rules), `content.md` (every card, customer and item), `architecture.md` (code and contracts), `art.md`, `sound-howto.md`, `writing.md`, `research.md`.
