# Credits

What Hold the Sprinkles is built with: every package in `package.json`, at the exact version it is pinned to,
with the licence the package itself declares and what it is used for; then the three typefaces. The in-game
Credits (the title screen, and the receipt at the ending) name the same libraries, typefaces and tools with their
licences, from `src/content/credits.ts`; the maker's name there is a marked placeholder, `credits.maker`, for
whoever ships the game.

## Packages

In the game (`dependencies`):

| Package | Version | Licence | Used for |
|---|---|---|---|
| `three` | 0.187.0 | MIT | The 3D scene: three.js's `WebGLRenderer` on WebGL 2, and `mergeVertices` from its examples for the topping models. In the dev and test builds only, the copy of fflate (0.8.3, MIT) that comes with those examples, to unpack recorded shifts for the browser tests. |
| `@fontsource/barlow-condensed` | 5.3.1 | OFL-1.1 | Barlow Condensed, the signage face: numerals and headings. |
| `@fontsource/atkinson-hyperlegible-next` | 5.3.1 | OFL-1.1 | Atkinson Hyperlegible Next, the body text. |
| `@fontsource/ibm-plex-mono` | 5.3.2 | OFL-1.1 | IBM Plex Mono, the order tickets and receipts. |

For building and checking it (`devDependencies`):

| Package | Version | Licence | Used for |
|---|---|---|---|
| `vite` | 8.4.2 | MIT | The dev server and the three builds. Its bundler, Rolldown (1.4.0, MIT), comes with it. |
| `typescript` | 7.0.2 | Apache-2.0 | The type check (`npm run typecheck`, the native compiler). |
| `@types/node` | 22.20.7 | MIT | Node's types, for `tools/` and the tests. |
| `@types/three` | 0.187.0 | MIT | three.js's types. |
| `vitest` | 5.1.2 | MIT | The tests of the rules, content, sound, model players, budgets and random play. |
| `@playwright/test` | 1.63.0 | Apache-2.0 | The browser tests (`tests/e2e/`), with the Chromium already installed; also draws the icons' PNGs (`tools/make-icons.ts`) and the screenshot matrix's sheets (`tools/matrix-sheets.ts`). |
| `oxlint` | 1.97.0 | MIT | The lint (`npm run lint`). |
| `fontkit` | 3.0.0 | MIT | Opens the bundled font files in the content tests: every character of both languages has a glyph, the figures are tabular, signs fit. |

The packages these bring with them are pinned in `package-lock.json`. Of all of them, only three.js and the
typefaces are in the production build, with a few lines Rolldown writes at the start of the script (a
module-preload polyfill).

## Typefaces

Each is bundled from its `@fontsource` package as woff2 files (a Latin and a Latin Extended file for each weight
the interface uses; `src/ui/fonts.css`, `src/content/type.ts`), under the **SIL Open Font License, Version 1.1**.

| Family | Weights bundled | Copyright, as the package's licence file gives it | Designed by (as Google Fonts lists them) |
|---|---|---|---|
| Barlow Condensed | 700, 800 | Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow) | Jeremy Tribby |
| Atkinson Hyperlegible Next | 400, 700; italic 400 | Copyright 2020-2024 The Atkinson Hyperlegible Next Project Authors (https://github.com/googlefonts/atkinson-hyperlegible-next) | Braille Institute, Applied Design Works, Elliott Scott, Megan Eiswerth, Letters From Sweden |
| IBM Plex Mono | 400, 500, 700; italic 400, 500 | Copyright 2017 IBM Corp. All rights reserved. | Mike Abbink, Bold Monday |

The packages do not name the designers; the names are from Google Fonts' metadata for each family (the
`designer` field of `ofl/<family>/METADATA.pb` in the google/fonts repository, read on 2026-12-21).

## The licence texts in the build

The licence's second condition asks that each copy of the fonts carry the copyright notice and the licence, and
the MIT License asks the same of three.js ("The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software."). The minified script drops three.js's own
notice, so every build carries one plain text file at its root, `licences.txt` (from `public/licences.txt`): the
notices and licence texts of three.js, of Rolldown (for its polyfill) and of the three typefaces, word for word
from their packages. Each woff2 file also keeps its family's copyright line in its name table.
`tests/content/offline.test.ts` checks the file in the production build against the licence files in
`node_modules`.

## Made in code

There are no downloaded models, textures, music, sounds or icon packs. The donut, the diner, the crew, the
tools, every material, texture and light, and every sound and bar of music are made by the game's own code when
it runs; the page's icon is plain shapes written as `public/icon.svg`, and its PNGs are rendered from it by
`tools/make-icons.ts`. The evidence is `tests/content/offline.test.ts`: the source ships only code, styles, the
page, the icons and the licence file, and the build only code, styles, the three families' font files, the
icons and the licence file (no model, picture, texture, audio or video file), and the icon is drawn here.

`tests/content/tables.test.ts` checks this file against `package.json`: every package, with its pinned version
and the licence its own package declares, and each typeface's copyright line against its licence file.
