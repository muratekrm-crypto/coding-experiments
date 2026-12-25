# Small Change: credits and licences

Everything in the game that is not listed here was made for it: code, models, textures, labels, texts, drawings, music and synthesised sounds.

No paid or outside generation service was used. Raw downloads are not in the repository; `art/sources.json` holds addresses and checksums, `tools/fetch-sources.mjs` fetches them again.

## Libraries in the game

| Library | Licence | Used for |
|---|---|---|
| three.js | MIT | 3D rendering |
| Preact, @preact/signals | MIT | interface |
| Rapier (`@dimforge/rapier3d-compat`) | Apache-2.0 | thrown and tumbling cartons |

Two small algorithms in the public domain are written into our own code: sfc32 by Chris Doty-Humphrey (random numbers) and cyrb53 by bryc (hashes).

Tools that are not shipped with the game: Vite, TypeScript, Vitest, Playwright, esbuild, oxlint, Blender (`bpy`), NumPy, SciPy, Pillow, FFmpeg.

## Typefaces

All under the SIL Open Font License 1.1, from the Fontsource packages (`@fontsource/*`); subset for the game.

| Typeface | Used for |
|---|---|
| Caprasimo | titles, prices |
| Schibsted Grotesk | interface |
| Courier Prime | receipts, ledger, codes |
| Covered By Your Grace | Dot's notes |
| Londrina Solid, Barlow Condensed | labels of Vob; small print of Vob and Tidewell |
| DM Serif Display | labels of Fennimore |
| Anton | labels of Tidewell |
| Molle, Suez One | labels of Perlman |

The florin sign is our own drawing.

## Movement

All movements in the game are our own keys (`art/people/clips`). Two free libraries stood beside them as a measure while they were made; nothing of them is in the game.

| Asset | Author | Licence | Source |
|---|---|---|---|
| Universal Animation Library (standard) | Quaternius | CC0 1.0 | https://opengameart.org/content/universal-animation-library |
| Universal Animation Library 2 (standard) | Quaternius | CC0 1.0 | https://opengameart.org/content/universal-animation-library-2 |

## Sound sources

All CC0 1.0 from OpenGameArt; the licence was read on each page on 23 December 2026. Clips are cut, layered with synthesised sound and reworked by the recipes in `art/sound`. `art/sources.sound.json` holds the address and checksum of every pack in the game and names the files taken from it.

| Pack | Author | Page (https://opengameart.org/content/…) |
|---|---|---|
| 100 CC0 SFX | rubberduck | `100-cc0-sfx` |
| 100 CC0 SFX #2 | rubberduck | `100-cc0-sfx-2` |
| 75 CC0 breaking / falling / hit sfx | rubberduck | `75-cc0-breaking-falling-hit-sfx` |
| 80 CC0 RPG SFX | rubberduck | `80-cc0-rpg-sfx` |
| 54 Casino sound effects | Kenney | `54-casino-sound-effects-cards-dice-chips` |
| 51 UI sound effects | Kenney | `51-ui-sound-effects-buttons-switches-and-clicks` |
| 202 More Sound Effects | OwlishMedia | `202-more-sound-effects` |
| RPG Sound Pack | artisticdude | `rpg-sound-pack` |
| Typewriter sounds | Cassie-OrbitGames | `typewriter-sounds` |
| Book Flip Sounds | Voltiment555 | `book-flip-sounds` |
| Solo Seagull Sound Effects | Rango Mango | `solo-seagull-sound-effects` |
| Various Paper Sound Effects | Luckius | `various-paper-sound-effects` |
| Footsteps | GboxMikeFozzy | `footsteps-0` |
| small metal clasp (open, close, switching) | sinny | `small-metal-clasp-open-close-switching` |
| Cat Purr & Meow | Kerzoven | `cat-purr-meow` |
| Cat Flapping Ears sound | Bashar3A | `cat-flapping-ears-sound` |

Read and kept ready for later sounds; nothing of them is in the game yet. Rows that stay unused are removed before release.

| Pack | Author | Page (https://opengameart.org/content/…) |
|---|---|---|
| 30 CC0 SFX loops | rubberduck | `30-cc0-sfx-loops` |
| Interface Sounds | Kenney | `interface-sounds` |
| Atmospheric Interaction Sound Pack | legoluft, submitted by qubodup | `atmospheric-interaction-sound-pack` |
| Fridge Loop 1, AMB Rain Loop 1 | Kresiek The Furry | `fridge-loop-1`, `amb-rain-loop-1` |
| Rain (loopable) | Ylmir | `rain-loopable` |
| Doorbell | frosty ham | `doorbell` |
| Doorbell ring | Dub, submitted by qubodup | `doorbell-ring` |
| coin sounds | syncopika | `coin-sounds` |
| Equipment Clicks II | LFA | `equipment-clicks-ii` |
| glass bottle | sinny | `glass-bottle-open-close` |
| Opening and Closing a Map Sounds | Spring Spring | `opening-and-closing-a-map-sounds` |
| Crowd Shouting/Speaking Ambience | StarNinjas | `crowd-shoutingspeaking-ambience` |
| Apple Bite | AntumDeluge | `apple-bite` |
| Lego Bricks | zq | `lego-bricks` |
| Card Game sounds | HaelDB | `card-game-sounds` |

## Instruments for the music

Single notes recorded by real players, all dedicated to the public domain (CC0 1.0); our own scores, playing, room and mix. The licence was read on the makers' pages on 23 December 2026.

| Library | Author | Source |
|---|---|---|
| VSCO 2 Community Edition | Versilian Studios (Sam Gossner) | https://versilian-studios.com/vsco-community/ |
| Versilian Community Sample Library 1.2.2 | Versilian Studios (Sam Gossner) | https://versilian-studios.com/vcsl/ |
| Spanish Classical Guitar, Drawbar Organ, Percussive Organ, Clarinet | FreePats project (Roberto, Tyler and Kaili Dence, Strix SoundFont Team) | https://freepats.zenvoid.org/ |

Files used: `https://s3.amazonaws.com/VersilianStudios/VSCO-2.1-XRNI-20170216.zip` (34 of its instruments), `https://www.dropbox.com/s/t9i75ur4i0x0n1j/VCSL-1.2.2-RC.zip?dl=1` (1,712 of its files), and the SFZ downloads linked on the FreePats pages. They are only raw material: none of them is in this repository. Dot's piano is the "Upright Piano, Yamaha" of the second library (the "Upright 1" of the first is the same instrument with more noise); what forty years by the sea have done to it is worked out in `art/music/lib/upright.py`.

Not used, although free: packs whose pages also list a licence with attribution duties, so that the terms stay simple.
