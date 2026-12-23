# Final Offer: credits and licences

Every asset and every package that ends up in the game, where it comes from, and under which licence. Whoever adds something adds a line here in the same commit. Nothing was made with a paid service.

## Made for this game, in code

| What | Where | Source | Licence |
|---|---|---|---|
| All pictures: figures, hands, goods, slides, frames, props, signs, stage, landlord's box | `src/art/**`, `src/view/**` | drawn by our own code when the game starts; no image files | ours |
| All sounds, instruments and voices | `tools/audio/**`, `src/audio/**` | synthesised by our own code; no recordings and no sample libraries | ours |
| All music | `src/audio/pieces/**` | composed for the game, played live by our sequencer | ours |
| All texts, names of characters, rules | `src/content/**`, `docs/**` | written for the game | ours |

The look is inspired by Karagöz, the shadow theatre of Istanbul's old coffee houses, a public tradition. No figure, pattern or text was copied from an existing puppet, photograph or play; the musical scales are common property.

## Fonts

| Font | Used for | Source | Licence |
|---|---|---|---|
| **Rakkas**, Copyright 2017 The Rakkas Project Authors | prices, titles, names | npm `@fontsource/rakkas` 5.3.1, from github.com/zeynepakay/Rakkas | SIL Open Font License 1.1 |
| **Alegreya Sans**, Copyright 2013 The Alegreya Sans Project Authors | rules and speech | npm `@fontsource/alegreya-sans` 5.3.1, from github.com/huertatipografica/Alegreya-Sans | SIL Open Font License 1.1 |

## Code that ships inside the game

| Package | Version | Licence |
|---|---|---|
| PixiJS (`pixi.js`), Copyright 2013-2023 Mathew Groves, Chad Engler | 8.24.0 | MIT |
| what PixiJS brings along: `eventemitter3`, `parse-svg-path`, `ismobilejs`, `gifuct-js`, `js-binary-schema-parser`, `colord`, `@xmldom/xmldom` | see `package-lock.json` | MIT |
| `earcut` | 3.3.0 | ISC |
| `tiny-lru` | 11.4.7 | BSD 3-Clause |

## Tools we build and test with (not part of the game)

TypeScript (Apache 2.0), Vite and `vite-plugin-singlefile` (MIT), Vitest (MIT), Playwright and Chromium for automated play (Apache 2.0, BSD).

## To do before a public release

- The credits scene of the game shows the notices of fonts and packages, and the full licence texts are added to the build as a comment.
