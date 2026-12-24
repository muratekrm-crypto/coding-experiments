# Credits and licences

Checked on 2026-12-24 at commit `ba9591f`. The search for outside assets was repeated on the uncommitted working tree the same day.

**To do before the game is shared or sold:** the built `dist/index.html` carries none of the licence notices of the libraries inside it. See [The notice in the built file](#the-notice-in-the-built-file).

## Assets

All graphics, sound, voices, music, words and both fonts were made for this game, as code or as data written in this repository. There are no imported pictures or recordings, no samples, no third-party fonts, no CC0 packs and no downloaded assets. No code here calls a paid service, or any other service.

| Asset | Where it is | How it is made | Licence |
|---|---|---|---|
| Graphics | `src/render/`, `src/ui/` | drawn by code while the game runs | part of the game |
| Sound effects | `src/audio/sfx/` | synthesised by code, the room's reverb included | part of the game |
| Voices | `src/audio/sfx/voice.ts`, `speech.ts` | a formant synthesiser; no recordings, no real words | part of the game |
| Music | `src/audio/music/` | note data written for the game, played by synthesised instruments | part of the game |
| Words | `src/core/data/`, `src/ui/` | written for the game | part of the game |
| Typeface "Tabela", two faces | `assets/font/TabelaDisplay.woff2`, `TabelaText.woff2` | every outline is drawn by code in `tools/font/`; none comes from another font | CC0 1.0 |

**Music.** The five named pieces are "Bir Kişi Daha" (Act I), "Biraz Daha" (II), "İçinde Bir Tane Daha" (III), "Şehrin Hepsi" (IV) and "Hep Beraber" (the credits, which replays the four before it). They use makam modes and a 9/8 rhythm. No existing tune is named anywhere in the code. Nobody has compared them with existing music, by ear or by tool.

**Licence of the game.** The repository has no licence file, so the game's own code and assets are not offered under any open licence. Choosing one, or keeping all rights, is the owner's decision.

**Font.** CC0 1.0 is stated in `assets/font/README.md` and in the name table of both font files ("Made for One More Passenger. CC0 1.0, public domain."). The same README says how to rebuild them. On 2026-12-24 `tools/font/build.py` produced byte-identical copies of both committed files and `check.py` passed. `assets/font/specimen.png` is a sample sheet and is not part of the game.

**How "nothing from outside" was checked**

- The only non-code files imported by any source file are the two `.woff2` fonts.
- `src/` has no `http(s)` address, `fetch`, `XMLHttpRequest`, `WebSocket`, `new Audio`, `new Image` or `decodeAudioData`, and no long encoded literal.
- The built file has four `data:` addresses: the two fonts, and a 1×1 PNG and a tiny video that PixiJS uses to test what the browser can decode. Its only web address is PixiJS's own, in the line it prints to the console.

## Libraries in the built game

Which packages put bytes into `dist/index.html` was read from esbuild's metafile; licence and copyright line are from each package's own licence file in `node_modules`.

| Package | Version | Licence | Copyright line | Why it is there |
|---|---|---|---|---|
| [pixi.js](https://github.com/pixijs/pixijs) | 8.24.0 | MIT | Copyright (c) 2013-2023 Mathew Groves, Chad Engler | renderer |
| colord | 2.14.1 | MIT | Copyright (c) 2020 Vlad Shilov omgovich@ya.ru | used by PixiJS |
| earcut | 3.3.0 | ISC | Copyright (c) 2026, Mapbox | used by PixiJS |
| eventemitter3 | 5.0.4 | MIT | Copyright (c) 2014 Arnout Kazemier | used by PixiJS |
| ismobilejs | 1.1.1 | MIT | Copyright (c) 2019 Kai Mallea | used by PixiJS |
| parse-svg-path | 0.2.0 | MIT | Copyright (c) 2013 Jake Rosoman \<jkroso@gmail.com\> | used by PixiJS |

Installed along with PixiJS but with no bytes in the build, so nothing of theirs is shipped: `@xmldom/xmldom` 0.8.15 (MIT), `gifuct-js` 2.1.2 (MIT), `js-binary-schema-parser` 2.0.3 (MIT), `tiny-lru` 11.4.7 (BSD-3-Clause), `@types/earcut` 3.0.0 (MIT), `@webgpu/types` 0.1.74 (BSD-3-Clause). Check again after an upgrade of PixiJS or when the game starts using a new part of it.

### The notice in the built file

The MIT and ISC licences ask that the copyright and permission notice go with every copy. Today the built file has neither.

`legalComments: 'none'` in `tools/build.mjs` is not the cause, and changing it does not help: the library files in the bundle have no `/*!`, `//!`, `@license` or `@preserve` comments for esbuild to keep (tried). A [banner](https://esbuild.github.io/api/#banner) does it. The lines below were tried on a temporary copy, not committed: the six licence texts appear at the top of the script, the file grows by about 6 KB, and `npm run verify` passed.

```js
// tools/build.mjs, after ROOT is defined
const NOTICE = '/*! Third-party software built into this file.\n\n' + ['pixi.js/LICENSE', 'colord/LICENSE.md', 'earcut/LICENSE', 'eventemitter3/LICENSE', 'ismobilejs/LICENSE', 'parse-svg-path/LICENSE']
  .map((file) => `== ${file.split('/')[0]} ==\n${readFileSync(join(ROOT, 'node_modules', file), 'utf8').trim()}`).join('\n\n') + '\n*/';

// in options(), next to legalComments
banner: { js: NOTICE },
```

The list is written by hand: change it when the table above changes. A desktop package needs more than these; see [desktop.md](desktop.md#licences-that-must-ship).

## Development tools (none is shipped in the web build)

| Tool | Version used | Licence | Used for |
|---|---|---|---|
| Node.js | 22.24.0 (`package.json` asks for 22 or later) | MIT | runs the build, the tests and the tools |
| npm | 10.9.9 | Artistic-2.0 | installing |
| esbuild and its platform package | 0.28.2 | MIT, Copyright (c) 2020 Evan Wallace | build |
| TypeScript and its platform package | 7.1.2 | Apache-2.0, Microsoft | type check |
| `@types/node`, `undici-types` | 22.19.0, 6.21.0 | MIT | types for the tools |
| Playwright (installed globally, **not** in `package.json`) | 1.63.0 | Apache-2.0, Microsoft | `shot`, `verify`, `play`, sound tools, font sample sheet |
| Chromium (Chrome for Testing) | 159.0.8154.112 | BSD-3-Clause and others | the browser that Playwright drives |
| Python | 3.13.18 | PSF-2.0 | font tools only |
| fontTools | 4.60.1 | MIT | font build |
| Brotli | 1.2.1 | MIT | WOFF2 compression |
| NumPy | 2.5.5 | BSD-3-Clause and others | font build and check |
| Shapely (its wheel includes GEOS 3.14.1, LGPL-2.1) | 2.2.0 | BSD-3-Clause | font build and check |
| uharfbuzz | 0.57.0 | Apache-2.0 | font check |

`tools/font/requirements.txt` pins only fontTools; the other Python versions are those that were installed.
