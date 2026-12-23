# Plan: The Lying Map

The single source of truth for what is done and what is next. A new session can carry on from this file alone.

**State:** milestone 0 is open: the five rule sketches are being built. The skeleton (1.1) runs alongside because it does not depend on the choice of rules.
The look is settled and proven by a live study (`sketches/look/`, pictures in `docs/art/`).
**Build link:** none yet (first published at the end of milestone 0, then always the same link).
**Branch:** `claude/eager-brown-dl8ike`. Everything lives in `the-lying-map/`; nothing else in the repo is touched.

## How to carry on

1. Read [`brief.md`](brief.md) (again at every milestone), then [`design.md`](design.md), then this file. [`research.md`](research.md) explains rules R1 to R20.
2. Find the first milestone that is not closed. Take the tasks whose needs are done.
3. Run each task in its own subagent with the model and effort of its level. Tasks that own different files may run at the same time.
4. Run the task's check yourself. Only then mark it done here, commit and push.
5. A task that fails twice goes up one level and to a new agent.
6. At the end of a milestone run its gate (below), publish at the same link, send the user a few screenshots and a few lines in Turkish, and go on without waiting.

**Levels:** 5 = `opus`/`max`, 4 = `opus`/`xhigh`, 3 = `opus`/`high`, 2 = `opus`/`medium`, 1 = `sonnet`/`max`.
Level is how hard a task is to get right, not how long it takes.

**Status:** `todo`, `running`, `check` (finished, not yet checked by the lead), `done`, `cut`.

**Rules for every agent:** touch only the files the task owns; never run git commands that change anything (the lead commits); no paid services, no downloaded
assets; text in the game is English; scripts that check something finish in about a minute; leave no process running.

**Lead's own work** (not given to agents): research, design, this plan, `docs/architecture.md`, integration, checks, the last word on quality.

---

## The gate: what closes a milestone

Each milestone from 1 on ends with these five tasks. They are repeated until the last one finds nothing serious.

| | Task | Check | Level |
|---|---|---|---|
| G1 | **Play it.** A script plays from a new save with real mouse and keys, saves, reloads, goes on | Passes on the built file; no console error | 3 |
| G2 | **Prove every puzzle.** Replay every stored solution; search for solutions that skip the point | Every sheet solved; every shortcut listed as *kept* or *closed* in `puzzles.md` | 3 |
| G3 | **Solve it blind.** Fresh agents with only `tools/player` (screen, mouse, keys) | A record per player in `docs/playtests/`: where stuck, which rule misread; teaching fixed; retest | 3 |
| G4 | **Look at it.** Screenshots of every sheet, strips of frames for every kind of change | The ten weakest things are listed and fixed | 3 |
| G5 | **Review it.** A fresh agent plays the build and writes a strict Steam review | Nothing serious left | 4 |

---

## Milestone 0: prove the rules with plain shapes

*Ends with:* five small playable sketches behind one page, and a decision written into `design.md` section 2.6.

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 0.1 | **Player harness.** A real browser that stays open and obeys shell commands (shot, move, drag, keys, wheel, wait, frame strip), for blind players and for the lead. Plus the page that lists the sketches | `tools/player/`, `sketches/index.html` | – | Lead plays a sketch start to finish through it, seeing only pictures | 3 | done |
| 0.2 | **Sketch A, stamps.** Marks on places; move the marks | `sketches/a-stamps/` | – | `node check.mjs` in its folder proves each puzzle and its point in under a minute; lead plays all; report answers the questions in design 2.5 | 4 | running |
| 0.3 | **Sketch B, lines and names.** Names fill places up to the lines | `sketches/b-lines-names/` | – | same | 4 | running |
| 0.4 | **Sketch C, contours.** Closed loops lift the land; water finds the hollows | `sketches/c-contours/` | – | same | 4 | done |
| 0.5 | **Sketch D, loose ink.** Freehand watercolour with a fixed volume | `sketches/d-loose-ink/` | – | same (solutions replayed; search by sampling) | 4 | running |
| 0.6 | **Sketch E, the key.** Only the legend changes | `sketches/e-key/` | – | same | 4 | done |
| 0.7 | **Blind play of the sketches.** One fresh player per sketch: explain the rules after two sheets, then solve on | `docs/playtests/m0-*.md` | 0.1 to 0.6 | Five records, each with rules in the player's own words, and every misreading | 3 | running |
| 0.8 | *Lead:* choose, write the result into `design.md`, re-cut milestone 1, write `architecture.md`, publish the sketches | docs | 0.7 | The choice follows from the records | – | todo |

---

## Milestone 1: Waterside, at final quality

*Ends with:* title screen, eight sheets, full art, sound, hints and saving, at the link. Someone who never plays another minute has seen what this game is.

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 1.1 | **Skeleton.** TypeScript, three.js, bundling to one folder that runs from disk, tests, type check, dev server | `package.json`, `tsconfig.json`, `tools/build.mjs`, `src/main.ts`, `index.html` | 0.8 | `npm run build`, `npm test`, `npm run check` pass; page opens from disk without error | 2 | done |
| 1.2 | **The rules module.** Sheet format, places, wetness, feet, actions, history, exactly as design 2.2. No screen code | `src/core/`, `tests/core/` | 1.1 | Tests cover every sentence and edge case; 1 million random actions keep ink conserved and never trap the player | 4 | todo |
| 1.3 | **Solver and shortcut finder** on the rules module: all shortest solutions, solutions that avoid a named idea, use of all cores | `tools/solve/` | 1.2 | Finds known solutions of the chosen sketch; a five-stroke sheet in under a minute | 4 | todo |
| 1.4 | **The shared stage.** One canvas; paper and land fed by the same curves, place masks, waves and clock; plain materials; test mode (`window.game`) | `src/view/stage/`, `src/game/session.ts`, `src/game/testmode.ts` | 1.2 | A change on the paper and in the land starts on the same frame and covers the same shape (measured from pixels); undo runs it backwards; 60 fps with room to spare | 5 | todo |
| 1.5 | **Pen strokes.** The nib: swelling lines, hatching, washes with dried edges, rendered to textures | `src/ink/` | 1.1 | A test sheet of strokes that the lead accepts as pen work, not vector art | 4 | done |
| 1.6 | **Lettering.** Engraver's capitals, pencil hand, plain hand, with accents | `src/lettering/` | 1.5 | Specimen page reads well at every size used; every character in the game exists | 4 | running |
| 1.7 | **The paper.** Sheet with weight and curl, fresh and printed ink, wet and dry lines, washes that spread, names, slips, margins, inkwell | `src/view/paper/` | 1.4 to 1.6 | Lead tells fresh, printed, wet and dry apart in a still picture at 720p, also in greyscale | 4 | todo |
| 1.8 | **The ground and the water.** Banks, beds, meadow, lake, river draining and flooding, ice | `src/view/land/ground/` | 1.4, 1.5 | Frame strips of drain, burst, cut, freeze that the lead would post in public | 4 | todo |
| 1.9a | **People and animals.** A live-drawn puppet for the postie, the Angler and others; animals as sprite sheets | `src/ink/people/`, `src/ink/animals/` | 1.5 | Model sheets the lead accepts: the pose reads from the silhouette, feet do not slide, under 2 ms a drawing | 4 | running |
| 1.9b | **Things in the land.** Trees, cottages, letterbox, spring, sheep, birds, the Angler and the postie at their places, answering every change | `src/view/land/things/` | 1.4, 1.5, 1.9a | Everything moves a little; the postie reads at 720p; no two trees alike | 4 | todo |
| 1.10 | **The pen, both of them.** Dots, ghost stroke, commit, drag, un-draw, names; the giant nib in the land | `src/game/pen.ts`, `src/view/pen/` | 1.4 | A script with a shaky mouse draws 200 random strokes: what the ghost showed is what was drawn, every time | 4 | todo |
| 1.11 | **Sound engine and effects.** Hand, land, post | `src/audio/engine/`, `src/audio/effects/` | 1.4 | Offline renders: no clipping, no click, no silence; every event in the list has a sound; levels balanced | 4 | running |
| 1.12 | **Music that is the map.** One theme, one instrument per name | `src/audio/music/` | 1.11 | Offline render of ten minutes; analysis of loudness, key and repetition; layers follow the names | 4 | todo |
| 1.13 | **The eight sheets of Waterside**, found with the solver, each with its own point, an Angler goal, envelope and note | `src/sheets/waterside.ts`, `docs/puzzles.md` (its part) | 1.3 | Solver proves each point is needed; no universal trick works except where it is the point | 4 | todo |
| 1.14 | **The way through the game.** Title (with its secret), first river, envelope, delivery and postmark, next letter, saves, settings | `src/game/flow/`, `src/ui/` | 1.7 | From opening the page to the first drained river in under ten seconds and one press | 3 | todo |
| 1.15 | **Hints.** Ring and question, playable scrap, one dashed stroke, carrier | `src/game/hints/`, `src/sheets/hints.ts` | 1.13, 1.14 | Each sheet has all four; no scrap repeats its sheet's layout | 3 | todo |
| 1.16 | **Credits file** | `docs/credits.md` | 1.12 | Every asset and library has source and licence | 1 | todo |
| 1.G | The gate, five tasks | `tools/gate/`, `docs/playtests/` | all | see above | 3, 4 | todo |

## Milestone 2: loose names, brown ink, the folded map

*Ends with:* three chapters (about 22 sheets) and the map that unfolds as the way to choose letters.

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 2.1 | **Plain sketch: names, roads, height, bull and night.** Which pairs earn their place? | `sketches/f-names-roads/` | 0.8 | Six different points per chapter, proven, or the element is cut | 4 | todo |
| 2.2 | Rules: roads, bridges, stairs, HIGH, loose names, all pairs | `src/core/` | 1.2, 2.1 | Tests for each pair and each road case | 3 | todo |
| 2.3 | The land: winter, wood, height, log-jam, roads, bridges, stairs, cuttings | `src/view/land/ground/`, `src/view/land/things/` | 2.2, 1.G | Frame strips of each change | 4 | todo |
| 2.4 | The paper: brown ink, new washes, compound names | `src/view/paper/` | 2.2 | Readable in greyscale | 3 | todo |
| 2.5 | Sheets of *Loose names* | `src/sheets/names.ts` | 2.2 | as 1.13 | 4 | todo |
| 2.6 | Sheets of *Brown ink* | `src/sheets/brown.ts` | 2.2 | as 1.13 | 4 | todo |
| 2.7 | **The folded map**: hub, unfolding, postmarks, choice of letters | `src/ui/map/` | 1.14 | A new player always has two letters to choose from after sheet 4 | 4 | todo |
| 2.8 | Sound and instruments for the new names and the hub | `src/audio/` | 2.3 | as 1.11, 1.12 | 3 | todo |
| 2.9 | Hints, envelopes, notes for the new sheets | `src/sheets/hints.ts`, `src/sheets/text.ts` | 2.5, 2.6 | as 1.15 | 3 | todo |
| 2.G | The gate | | all | | 3, 4 | todo |

## Milestone 3: creases and twins

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 3.1 | Plain sketch: creases | `sketches/g-creases/` | 0.8 | Six different points or cut | 4 | todo |
| 3.2 | Plain sketch: twins (one name, one place) | `sketches/h-twins/` | 0.8 | same | 4 | todo |
| 3.3 | Rules for both | `src/core/` | 3.1, 3.2 | Tests; old sheets all still solve | 4 | todo |
| 3.4 | **Folding paper and folding land**, one shared bend | `src/view/stage/fold.ts` and hooks | 3.3 | The valley closes like a book without a seam, at any moment of a wave | 5 | todo |
| 3.5 | Twin places seen and walked, signpost to signpost | `src/view/land/things/signs.ts` | 3.3 | A viewer can say afterwards what happened | 4 | todo |
| 3.6 | Sheets of *Creases* | `src/sheets/creases.ts` | 3.3 | as 1.13 | 4 | todo |
| 3.7 | Sheets of *Twins* | `src/sheets/twins.ts` | 3.3 | as 1.13 | 4 | todo |
| 3.8 | Sound, hints, text | `src/audio/`, `src/sheets/` | 3.4 to 3.7 | as before | 3 | todo |
| 3.G | The gate | | all | | 3, 4 | todo |

## Milestone 4: the key, not to scale

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 4.1 | Plain sketch: the key (from sketch E) with lines and names | `sketches/i-key/` | 0.8 | Six different points or cut | 4 | todo |
| 4.2 | Plain sketch: scale | `sketches/j-scale/` | 0.8 | same | 4 | todo |
| 4.3 | Rules for both | `src/core/` | 4.1, 4.2 | Tests; old sheets still solve | 3 | todo |
| 4.4 | Changing every line at once; the key in the margin | `src/view/paper/`, `src/view/land/ground/` | 4.3 | Frame strip: cliffs become roads | 4 | todo |
| 4.5 | The land shrinks and grows round the postie | `src/view/stage/scale.ts`, things | 4.3 | Reads in one picture; nothing pops | 4 | todo |
| 4.6 | Sheets of *The key* | `src/sheets/key.ts` | 4.3 | as 1.13 | 4 | todo |
| 4.7 | Sheets of *Not to scale* | `src/sheets/scale.ts` | 4.3 | as 1.13 | 4 | todo |
| 4.8 | Sound, hints, text | `src/audio/`, `src/sheets/` | 4.4 to 4.7 | as before | 3 | todo |
| 4.G | The gate | | all | | 3, 4 | todo |

## Milestone 5: both ways, nowhere, the end

*Ends with:* a new player can go from the parcel to the credits.

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 5.1 | Plain sketch: carrying signs, the stain | `sketches/k-both-ways/` | 3.2 | Six different points | 4 | todo |
| 5.2 | Rules: carrying, stain, joined panels, spelled-out name | `src/core/` | 5.1 | Tests; carrying also works on the first sheets and breaks none | 4 | todo |
| 5.3 | Winter walks with you: signs in the land, moving names on paper, the stain | `src/view/land/things/`, `src/view/paper/` | 5.2 | Frame strip: lake freezing underfoot | 4 | todo |
| 5.4 | Sheets of *Both ways* | `src/sheets/both.ts` | 5.2 | as 1.13 | 4 | todo |
| 5.5 | Sheets of *Nowhere*: old panels as neighbours | `src/sheets/nowhere.ts` | 5.2 | as 1.13 | 4 | todo |
| 5.6 | **The ending**: NOW HERE, the village, the way home, its name, the whole valley, credits, saved picture | `src/ending/` | 5.3, 5.5 | A player cannot break it by drawing anything at all; it moves someone | 5 | todo |
| 5.7 | Sound and music for all of it | `src/audio/` | 5.6 | as before | 4 | todo |
| 5.8 | Hints, notes, envelopes; the whole story read end to end | `src/sheets/` | 5.4, 5.5 | A fresh reader tells the story back | 3 | todo |
| 5.G | The gate, from first press to credits | | all | | 3, 4 | todo |

## Milestone 6: more for those who want more

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 6.1 | Dead letters: about twelve hard sheets, one per good pair of tools | `src/sheets/dead.ts` | 5.2 | Each needs two ideas the road never joined | 4 | todo |
| 6.2 | Stamps: every Angler goal checked, a fish drawn for each, the album | `src/ui/album/`, `src/ink/fish.ts` | 5.G | No two fish alike; every stamp can be won | 3 | todo |
| 6.3 | Spare paper: the blank sheet as a toy, with saving a picture | `src/ui/spare/` | 5.6 | Ten minutes of play by a fresh agent without a dead end | 3 | todo |
| 6.4 | Access: reduced motion, large lettering, keys, mouse only, keyboard only | `src/ui/settings/`, `src/game/input.ts` | 5.G | The road can be finished with each setting | 3 | todo |
| 6.G | The gate | | all | | 3, 4 | todo |

## Milestone 7: polish and pacing

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 7.1 | Pacing: order, cuts, repeated points, length of each chapter | `src/sheets/order.ts` | 6.G | No sheet that nobody would miss | 4 | todo |
| 7.2 | Smoothness: measured on slow settings, memory over an hour | wherever needed | 6.G | 60 fps target met on the reduced setting with software rendering budget extrapolated; no leak | 4 | todo |
| 7.3 | Feel: every press, hover, wave and transition | wherever needed | 7.1 | Lead's list empty | 4 | todo |
| 7.4 | Desktop-ready: full-screen, window sizes, wrap instructions tried | `docs/desktop.md`, `tools/` | 7.2 | The build runs in a desktop shell | 2 | todo |
| 7.5 | Final text and credits read by a fresh pair of eyes | text | 7.1 | No error left | 1 | todo |
| 7.G | The last gate | | all | Nothing serious | 3, 4 | todo |

---

## Log

| Date | What |
|---|---|
| 2026-12-23 | Brief saved, research written, design version 1, this plan |
| 2026-12-23 | Look study: still picture, lettering, then live paper and land from one shared texture. Technique chosen: painted plane, ribbons, pen-drawn sprites |
| 2026-12-23 | Architecture draft and shared agent brief written; sketches A to E, player harness and skeleton started |
| 2026-12-23 | Sketch E (the key): 8 rules, 17 proven points, about two hours of game; strongest when YOU is in the key (*what I stop being stays behind*); close to Baba Is You if it were the whole game. Sketch C (contours): 5 rules, about 15 proven points, an hour and a half; one verb, water only hinders. Both builders say: excellent chapter, not the whole game. Blind plays of both started |
