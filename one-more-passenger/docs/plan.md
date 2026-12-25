# Plan

**Resume here.** Read `brief.md`, `design.md`, then the first task below that is not `done`.
Branch `claude/project-thread-7vezy4`. Build: https://claude.ai/artifact/3MCFVVVYcNKX3btQoUDPZx (slug 130415ef-7df7-4f2a-a33a-1122ed1f7b1f; republish `dist/index.html` as `index.html`).

Status: `todo` · `doing` · `done` · `redo`. Levels map to agents: 5 opus/max, 4 opus/xhigh, 3 opus/high, 2 opus/medium,
1 sonnet/max. Each task runs in its own subagent; the lead runs the check. Only the listed owner edits a file during a wave.
Waves run in parallel; a wave starts when the one before it is done.

## Ground rules for every task

- TypeScript strict. `src/core` is pure: no DOM, Pixi, `Date`, `Math.random`; it steps by `dt` and a seeded RNG.
- Views read state and events; only core changes state.
- Everything that moves uses the game clock, so that the test mode can step it. No timers, no wall clock.
- No console errors. No emoji. No external files at run time. All colours come from `src/render/palette.ts`.
- `npm run check` = type check + core tests. `npm run build` = one self-contained `dist/index.html`.
- The machine has 4 cores and no GPU: step the clock and capture only the frames you will look at.

## M0 Foundations and squeeze prototypes → playable: three takes on a test page

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| T01 | 3 | Project scaffold: esbuild to one HTML file, Pixi app, resize, stepped clock, input layer, `window.__omp` test hook, `tools/shot.mjs` for shots and strips | `package.json`, `tsconfig.json`, `tools/`, `src/main.ts`, `src/engine/`, `src/render/palette.ts` | – | Build opens from disk with no error; strip of 6 stepped frames is identical on two runs | done |
| T02 | 4 | Soft-bean engine: ray blobs that share contact edges, wobble, never leak or explode; soft container | `src/squeeze/` | T01 | Stress script: 120 beans, 60 s of random shoves, no NaN, no bean outside, <4 ms a step; strips look soft | done |
| T03 | 4 | Alphabet "Tabela": painted-sign display and text weights, Turkish letters, digits, signs | `tools/font/`, `assets/font/` | – | Specimen sheet readable at 16 px and beautiful at 160 px | done |
| T04 | 4 | Art key: bean people (10 kinds, face states), cab character with strain states, hand | `src/render/people.ts`, `src/render/bus.ts`, `src/render/hand.ts`, `src/render/ink.ts` | T01 | Sheet of every kind and state; a still that explains the game | done |
| T05 | 3 | Takes A, B, C on one page with keys 1–3, shared strain model, no upgrades | `src/proto/` | T02 | Real mouse input plays each; lead picks from strips and notes it in design §12 | done |

## M1 The Stop, 10 → 100, at final quality

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| T10 | 5 | Core architecture: state, events, trip and strain model, breath, queue, money, parts, acts as plug-in rules, versioned save | `src/core/` (not `data/`) | T05 | Core tests; same seed gives same run; save → load → same future | done |
| T11 | 1 | All words of Act I: barks, signs, burst causes, interface | `src/core/data/text.ts` | T10 | Data test: ids, costs rising, no missing text | done |
| T12 | 3 | Street scene: stop, garage, city layers, cat; drive-off and arrival | `src/render/scene.ts`, `src/render/street/` | T04 | Strip of a full departure | done |
| T13 | 4 | Sound engine and all effects of design §10; offline render to WAV | `src/audio/engine.ts`, `src/audio/sfx/` | T01 | WAVs: levels, no clipping, spectrograms match intent | done |
| T14 | 4 | Adaptive 9/8 music locked to the breath | `src/audio/music/` | T13 | Rendered stems; exhale lands on the long beat within 10 ms | done |
| T15 | 4 | HUD and parts wall: plate, road sign, coin, hooks and tags | `src/ui/` | T03, T10 | Screens at 1280×720, 1920×1080, 2560×1080 | done |
| T16 | 3 | Fare chain, burst, print post-effect, particles | `src/render/fx/` | T04 | Strips of payout and burst | done |
| T17 | 5 | Put it together: game loop, camera, view of core events, first-minute teaching | `src/game/`, `src/main.ts` | T10–T16 | Real input from new save to 100 people, no error | done |
| T18 | 3 | Bots (careless, average, expert), pacing report, Act I prices; perfect shoves must pay | `tools/bots/`, `src/core/data/act1.ts`, `feel.ts`, `src/core/fares.ts` | T10 | Report within design §7 for Act I | done |
| T19 | 2 | Pause, settings, save export and import | `src/ui/menu/` | T15 | Real input toggles all; bad import is refused | done |
| T20 | – | Milestone review: play, look, balance, critic | – | T17–T19 | Critic finds nothing serious | done |
| T21 | 3 | Critic's list for Act I: flat middle, wall over the late bus, cut stamp, sliced tags, unexplained haggling, small things | `src/ui/`, `src/render/fx/`, `src/core/{shop,data/act1}.ts` | T20 | Each point re-shot; bots in range | done |
| T22 | 4 | Stops with a mood: something different to play for at every few stops, so that 45 trips are not one gesture; dead presses inside the bus | `src/core/stops.ts`, `src/game/`, `src/render/street/` | T20 | Core tests, bots, real input at each mood | done |

Review 1 (2026-12-23, Act I): 7.5/10, recommended, nothing serious; its seven medium points became T21 and T22.

## M2 The Dough, 100 → 2,000

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| T30 | 4 | Crowd shader and soft grid; hand-over from beans | `src/render/crowd/` | T20 | Count drawn = count aboard at 150, 1K, 1M; strips ripple | done |
| T31 | 4 | Belly: rubber body, bulge, seams, patches | `src/render/belly.ts` | T30 | Strips at strain 0 to 1 | done |
| T32 | 4 | Rules: air, kneading, vents, conductors, groups | `src/core/acts/dough.ts` + data | T20 | Core tests; bots | done |
| T33 | 2 | Act II data and text | `src/core/data/act2.ts` | T32 | Data test | done |
| T34 | 3 | Seaside scene and act change | `src/render/street/` | T20 | Strips | done |
| T35 | 3 | Act II sounds and music (done early) | `src/audio/` | T20 | WAV checks | done |
| T36 | 4 | Integrate; teach kneading without text | `src/game/`, `src/ui/` | T30–T35 | Real input through the act | done |
| T37 | – | Milestone review | – | T36 | Critic | done |
| T38 | 4 | Critic 2: pushing air must never smear or tear the crowd; bus over 2,000 stays in the picture | `src/render/crowd/`, `src/game/{crowd,camera}.ts` | T37 | Critic's recipe repeated, 60 s of pushing at 300, 900, 2,000: even cell sizes, clean strips | done |
| T39 | 3 | Critic 2: shop runs dry from 900, quick pushes fail in silence, crew stalls when left alone, damaged save copy cannot be restored | `src/core/acts/dough.ts`, `src/core/data/{act2,text2}.ts`, `src/ui/menu/`, bots | T37 | Core tests; bots: no 3 min without a buy; real quick drags work | done |

Review 2 (2026-12-24, Act II): 6.5/10, one serious point (smeared crowd after pushing air) and four medium: T38 and T39. See `reviews-2.md`.

## M3 The Bus Inside the Bus, 2,000 → 50,000

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| T40 | 5 | Rules: nested levels, folding, shock between levels, apprentices | `src/core/acts/inside.ts` | T37 | Core tests; bots | done |
| T41 | 4 | Seamless dive camera and nested rendering | `src/render/dive.ts` | T37 | Strip of dive and return without a cut | done |
| T42 | 4 | Interior world art, three depths | `src/render/interior/` | T37 | Shots at each depth | done |
| T43 | 2 | Act III data and text | `src/core/data/act3.ts` | T40 | Data test | done |
| T44 | 3 | Interior sound: outside muffled, inside close | `src/audio/` | T37 | WAV checks | done |
| T45 | 4 | Integrate and teach | `src/game/`, `src/ui/` | T40–T44 | Real input through the act | done |
| T46 | – | Milestone review | – | T45 | Critic | done |
| T47 | 4 | Critic 3: smear beside big bubbles above 4,000, belly button before the street opens, GO refused in silence, third level looks like decoration, count inside does not match the heads drawn | `src/render/crowd/`, `src/game/` | T46 | Each point re-shot | done |
| T48 | 3 | Critic 3: new things to do between 14,000 and 50,000; expert pace | `src/core/acts/inside.ts`, `src/core/data/{act3,text3}.ts` | T46 | Bots; core tests | done |

Review 3 (2026-12-24, Act III): 8.5/10, recommended, nothing serious; five medium points became T47 and T48. See `reviews-3.md`.

## M4 The City and the ending, 50,000 → 1,000,000

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| T50 | 4 | Rules: districts, persistent load, ten gimmicks | `src/core/acts/city.ts` | T46 | Core tests; population sums to 1,000,000; bots | done |
| T51 | 4 | Giants as soft things: ten of them | `src/render/giants/` | T46 | Sheet and squash strips | done |
| T52 | 3 | City map and emptying skyline | `src/render/street/`, `src/ui/map.ts` | T46 | Shots at 0, 50 and 100% | done |
| T53 | 3 | District music and sounds | `src/audio/` | T46 | WAV checks | done |
| T54 | 4 | Integrate the districts | `src/game/` | T50–T53 | Real input through three districts, bot through all | done |
| T55 | 4 | The ending and credits | `src/game/ending.ts` | T54 | Strip; every person drawn; runs to the end | done |
| T56 | – | Milestone review | – | T55 | Critic | done |

## M5 Polish and balance

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| T60 | 3 | Night Shift and stamp album | `src/core/acts/night.ts`, `src/ui/album.ts` | T56 | Real input; stamps fire once | done |
| T58 | 4 | Wire album and Night Shift into the game | `src/game/`, `src/ui/` | T54, T60 | Real input from the last picture into a night and back; stamps in play | done |
| T49 | 4 | Murat (first human player, Mac, full screen): bottom texts hard to read, and it is not clear where money comes from or what decides what can be bought | `src/ui/`, `src/game/lessons.ts` | – | Newcomer agent who has not seen the game explains money and shop after 3 minutes; readable at 1440x900 to 2560x1440 at 2x | done |
| T57 | 3 | Critic 4: campus, ministry, stadium, airport, high-rise teaching and pay; small things of the ending | `src/game/city/`, `src/render/giants/`, `src/core/acts/cityrules.ts`, `src/core/data/{act4,text4}.ts` | T56 | Each point re-shot; the district's rule pays best | done |
| T59 | 3 | Draw and wire the three tricks of T48, `TRICK.on = true` | `src/game/{crates,parcels,below,floor,view}.ts`, `src/render/` | T47, T48 | Each trick by real mouse | done |

Review 4 (2026-12-24, Act IV and ending): 8.5/10, recommended, nothing serious; six medium points became T57. See `reviews-4.md`.
| T61 | 3 | Balance to design §7 on all three bots | `src/core/data/` | T56 | Bot report | done |
| T62 | 3 | Performance and quality steps | `src/engine/quality.ts` | T56 | Frame cost by section; 10 min without growth | done |
| T63 | 1 | `credits.md`, `README.md`, desktop packaging notes | `docs/`, `README.md` | T56 | Lead reads | done |
| T65 | 3 | Newcomer 1: the tip about breathing hides under the shop, what is left after a burst, why the same people pay less in a bigger bus, falling prices, small words | `src/ui/`, `src/game/{lessons,show,debut}.ts`, `src/core/data/text.ts` | T49 | A second newcomer | done |
| T66 | 3 | All plays green on the new balance (act2 air lesson, act3 waiting bus), a real-clock 2x picture check in verify, credits hitches, docs | `tools/`, `src/game/`, `docs/` | T61, T62 | Every play passes | done |
| T67 | 3 | Final critic A and newcomer 2: clicks beside the door in Act II, the air lesson's word, reasons for a miss and a burst, plates behind texts, timing pays | `src/game/`, `src/ui/`, core acts I-II | T65 | Each point re-shot; plays | doing |
| T68 | 3 | Final critic B: empty district, sting of a city burst, the wedding's beat for the eye, a trick near 5,000, text plates in the city, small points of the end | `src/game/{city,tricks,ending}`, core acts III-IV | T66 | Each point re-shot; plays | doing |
| T64 | – | Final critics (two, fresh), fixes, final report | – | all | Nothing serious left | doing |
