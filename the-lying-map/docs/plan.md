# Plan: The Lying Map

The single source of truth for what is done and what is next. A new session can carry on from this file alone.

**State:** milestone 0 is closed: sketch B, *lines and names*, is the game (design 2.6). Milestone 1 is open: rules module, solver, stage and music are being built; pen strokes, lettering, sound effects are done.
The look is settled and proven by a live study (`sketches/look/`, pictures in `docs/art/`).
**Build link:** <https://claude.ai/artifact/1TEq3RJmhEM2tzKx2fe2pR> (slug `03a9dc2a-0123-4c11-9932-0621d044956a`; always this one; private to the user). Now showing: the five sketches and the page of sounds.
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
| 0.2 | **Sketch A, stamps.** Marks on places; move the marks | `sketches/a-stamps/` | – | `node check.mjs` in its folder proves each puzzle and its point in under a minute; lead plays all; report answers the questions in design 2.5 | 4 | done |
| 0.3 | **Sketch B, lines and names.** Names fill places up to the lines | `sketches/b-lines-names/` | – | same | 4 | done |
| 0.4 | **Sketch C, contours.** Closed loops lift the land; water finds the hollows | `sketches/c-contours/` | – | same | 4 | done |
| 0.5 | **Sketch D, loose ink.** Freehand watercolour with a fixed volume | `sketches/d-loose-ink/` | – | same (solutions replayed; search by sampling) | 4 | done |
| 0.6 | **Sketch E, the key.** Only the legend changes | `sketches/e-key/` | – | same | 4 | done |
| 0.7 | **Blind play of the sketches.** One fresh player per sketch: explain the rules after two sheets, then solve on | `docs/playtests/m0-*.md` | 0.1 to 0.6 | Five records, each with rules in the player's own words, and every misreading | 3 | done |
| 0.8 | *Lead:* choose, write the result into `design.md`, re-cut milestone 1, write `architecture.md`, publish the sketches | docs | 0.7 | The choice follows from the records | – | done |

---

## Milestone 1: Waterside, at final quality

*Ends with:* title screen, eight sheets, full art, sound, hints and saving, at the link. Someone who never plays another minute has seen what this game is.

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 1.1 | **Skeleton.** TypeScript, three.js, bundling to one file that runs from disk, tests, type check, dev server | `package.json`, `tsconfig.json`, `tools/build.mjs`, `src/main.ts`, `index.html` | – | `npm run build`, `npm test`, `npm run check` pass; page opens from disk without error | 2 | done |
| 1.2 | **The rules module**, all chapters at once, exactly as design 2.2 and architecture 2. No screen code | `src/core/`, `tests/core/` | 1.1 | Tests cover every sentence and every line of the small print; 1 million random actions keep ink conserved and never trap the player | 4 | running |
| 1.3 | **Solver, finder, proof.** A fast engine written independently from the same text and compared with the core on random states; all shortest solutions; "can it be done without this idea?"; a search that breeds sheets around an idea; the check over all pages | `tools/solve/`, `tests/solve/` | architecture 2; 1.2 for the comparison | Finds the known solutions of sketch B; agrees with the core on 100 000 random states of every kind; breeds a sheet for each new rule in a minute | 4 | running |
| 1.4 | **The shared stage.** One canvas; paper and land fed by the same curves, fields, waves and clock; the lie (turn, fold) from the start; plain materials; session, test mode | `src/view/stage/`, `src/game/session.ts`, `src/game/testmode.ts`, `src/main.ts` | 1.2 | A change on the paper and in the land starts on the same frame and covers the same shape (measured from pixels), also turned and half folded; undo runs it backwards; budget kept | 5 | running |
| 1.4b | **The picture to aim at.** Waterside with the chosen rules as still pictures drawn with our own pen code, and one page of measures: what fresh, printed, running, dry, hedge, lake, islet, sign, spring, cliff look like on both sides | `sketches/target/`, `docs/art/waterside.md`, `docs/art/waterside-*.jpg` | 1.5, 1.6 | One picture explains the game to somebody who knows nothing; five kinds of line told apart at 720p in greyscale | 4 | running |
| 1.5 | **Pen strokes.** The nib: swelling lines, hatching, washes with dried edges, rendered to textures | `src/ink/` | 1.1 | A test sheet of strokes that the lead accepts as pen work, not vector art | 4 | done |
| 1.6 | **Lettering.** Engraver's capitals, pencil hand, plain hand, with accents | `src/lettering/` | 1.5 | Specimen page reads well at every size used; every character in the game exists | 4 | done |
| 1.7 | **The paper.** Board, sheet with weight and curl, fresh and printed ink, dry and running lines, hedges, washes that spread, slips on their pins, long names, inkwell, margins | `src/view/paper/` | 1.4 to 1.6 | Lead tells fresh, printed, running, dry and hedge apart in a still picture at 720p, also in greyscale | 4 | todo |
| 1.8 | **The ground and the water.** Banks, beds, meadow, lake, brook draining and flooding, islet | `src/view/land/ground/` | 1.4, 1.5 | Frame strips of drain, burst, cut and follow-the-word that the lead would post in public | 4 | todo |
| 1.9a | **People and animals.** A live-drawn puppet for the postie, the Angler and others; animals as sprite sheets | `src/ink/people/`, `src/ink/animals/` | 1.5 | Model sheets the lead accepts: the pose reads from the silhouette, feet do not slide, under 2 ms a drawing | 4 | running |
| 1.9b | **Things in the land.** Trees, hedges, cottages, letterbox, spring, signposts, sheep, birds, the Angler and the postie at their places, answering every change; *why feet stop*, acted | `src/view/land/things/` | 1.4, 1.5, 1.9a | Everything moves a little; the postie reads at 720p; no two trees alike; six reasons told apart without a word | 4 | todo |
| 1.10 | **The pen, both of them.** Dots, ghost stroke, commit, drag, rub; pushing slips, and how they strain; the giant nib and fingertip in the land | `src/game/pen.ts`, `src/view/pen/` | 1.4 | A script with a shaky mouse draws 200 random strokes: what the ghost showed is what was drawn, every time | 4 | todo |
| 1.11 | **Sound engine and effects.** Hand, land, post | `src/audio/engine/`, `src/audio/effects/` | – | Offline renders: no clipping, no click, no silence; every event in the list has a sound; levels balanced | 4 | done |
| 1.12 | **Music that is the map.** One theme, one instrument per name | `src/audio/music/`, `tests/music/` | 1.11 | Offline render of ten minutes; loudness, key and repetition measured; instruments come near and go far as names do | 4 | running |
| 1.13 | **The bench.** Any sheet in plain shapes, playable with every rule, by address or pasted text | `tools/bench/` | 1.2 | Sketch B's eight sheets play on it; one sheet each for turn, fold, HERE, COLD, namesakes and long names | 3 | todo |
| 1.14 | **The eight sheets of Waterside**, each with its own point, an Angler goal, envelope and note | `src/sheets/waterside.ts`, `docs/puzzles/1-waterside.md` | 1.3 | Solver proves each point is needed; nothing in design 2.4 solves a sheet except where it is the point | 4 | todo |
| 1.15 | **Blind play of the eight on the bench** | `docs/playtests/m1-bench-*.md` | 1.13, 1.14 | Two fresh players; changes to sheets follow from what they misread | 3 | todo |
| 1.16 | **The way through the game.** Parcel, title (with its secret), first river, envelope, delivery and postmark, next letter, saves, settings | `src/game/flow/`, `src/ui/` | 1.7 | From opening the page to the first drained river in under ten seconds and one press | 3 | todo |
| 1.17 | **Hints.** Ring and question, playable scrap, one dashed stroke, carrier | `src/game/hints/` | 1.14, 1.16 | Each sheet has all four; no scrap repeats its sheet's layout | 3 | todo |
| 1.18 | **Credits file** | `docs/credits.md` | 1.12 | Every asset and library has source and licence | 1 | todo |
| 1.G | The gate, five tasks | `tools/gate/`, `docs/playtests/` | all | see above | 3, 4 | todo |

## The sheets, ahead of the art

Puzzles are the heart and the risk, so every chapter's sheets are found, proven and played blind on the bench **before** its art is started. These tasks run beside everything else as soon as 1.3 and 1.13 are done.
Each designer looks for ten different points and brings the best; a chapter with fewer than six is cut or replaced from [`ideas.md`](ideas.md).

| ID | Chapter | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| S.2 | High ground (hedges, HIGH) | `src/sheets/high.ts`, `docs/puzzles/2-high.md` | 1.3 | Six points or more, each proven; no sheet that is a longer version of another; stamp goal on most | 4 | todo |
| S.3 | Which way up (turning) | `src/sheets/turn.ts`, `docs/puzzles/3-turn.md` | 1.3 | same | 4 | todo |
| S.4 | Creases (folding) | `src/sheets/creases.ts`, `docs/puzzles/4-creases.md` | 1.3 | same | 4 | todo |
| S.5 | Hard frost (COLD) | `src/sheets/frost.ts`, `docs/puzzles/5-frost.md` | 1.3 | same | 4 | todo |
| S.6 | You are here (HERE) | `src/sheets/here.ts`, `docs/puzzles/6-here.md` | 1.3 | same | 4 | todo |
| S.7 | Namesakes | `src/sheets/namesakes.ts`, `docs/puzzles/7-namesakes.md` | S.6 | same | 4 | todo |
| S.8 | Long names, THERE, NORE | `src/sheets/long.ts`, `src/sheets/nore.ts`, `docs/puzzles/8-long.md` | S.7 | same; a blind player who has done Creases and THERE opens NORE and draws the last line without help | 4 | todo |
| S.B | Blind play of each on the bench | `docs/playtests/s-*.md` | each | One fresh player a chapter; then the lead's cut | 3 | todo |

## Milestone 2: High ground, Which way up, the folded map

*Ends with:* three chapters (about 22 sheets) and the map that unfolds as the way to choose letters.

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 2.1 | The land lifts: cliffs from all four sides, waterfalls, lakes on hills, the ride up and down; hedges | `src/view/land/ground/`, `src/view/land/things/` | 1.G, S.2 | Frame strips; height reads in greyscale and from every side | 4 | todo |
| 2.2 | The land turns: hand on the corner, slips swinging, jam; weathercocks and windmills that answer | `src/view/stage/`, `src/view/paper/`, `src/game/turn.ts` | 1.G, S.3 | A strip of a quarter turn that needs no words; held half-way it stays | 4 | todo |
| 2.3 | Dress of two chapters: chalk downs in wind; orchards and mills | `src/view/land/dress/` | 2.1 | Nobody mistakes one chapter's picture for another's | 4 | todo |
| 2.4 | **The folded map**: hub, unfolding, postmarks, choice of letters, NORE in the middle | `src/ui/map/` | 1.16 | A new player always has two letters to choose from after sheet 4 | 4 | todo |
| 2.5 | Sound and instruments: HIGH, wind, mills, turning, the hub | `src/audio/` | 2.1, 2.2 | as 1.11, 1.12 | 3 | todo |
| 2.6 | Hints, envelopes, notes, stamps of the new sheets | `src/sheets/` | S.2, S.3 | as 1.17 | 3 | todo |
| 2.G | The gate | | all | | 3, 4 | todo |

## Milestone 3: Creases, Hard frost

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 3.1 | **Folding paper and folding land** with one shared bend, held by the hand | `src/view/stage/fold.ts` and hooks | 2.G, S.4 | The valley closes like a book without a seam, at any moment of a wave | 5 | todo |
| 3.2 | Frost: ice, snow, frozen brooks and falls, skating feet | `src/view/land/ground/`, `src/view/land/things/` | 2.G, S.5 | Frame strip of a lake freezing that the lead would post | 4 | todo |
| 3.3 | Dress: beech woods in autumn; snow | `src/view/land/dress/` | 3.1, 3.2 | as 2.3 | 4 | todo |
| 3.4 | Sound, hints, text | `src/audio/`, `src/sheets/` | 3.1, 3.2 | as before | 3 | todo |
| 3.G | The gate | | all | | 3, 4 | todo |

## Milestone 4: You are here, Namesakes

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 4.1 | The wax breaks: pushing yourself on the paper, being pushed in the land, across water | `src/game/here.ts`, `src/view/` | 3.G, S.6 | A viewer who has not played laughs or gasps; nobody wonders how it works afterwards | 4 | todo |
| 4.2 | One place in two spots: going out of one and into the other, names filling both | `src/view/` | 4.1, S.7 | A viewer can say afterwards what happened | 4 | todo |
| 4.3 | Dress: harbour and islands at evening; two villages at dusk with lamps | `src/view/land/dress/` | 4.1 | as 2.3 | 4 | todo |
| 4.4 | Sound, hints, text | `src/audio/`, `src/sheets/` | 4.1, 4.2 | as before | 3 | todo |
| 4.G | The gate | | all | | 3, 4 | todo |

## Milestone 5: Long names, Nore, the end

*Ends with:* a new player can go from the parcel to the credits.

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 5.1 | Words waking up on the paper and in the land, on every sheet of the game | `src/view/paper/`, `src/view/land/` | 4.G, S.8 | A lake stands up out of LAKESIDE, on sheet 3 as well | 4 | todo |
| 5.2 | Village streets at first light; white paper | `src/view/land/dress/` | 5.1 | as 2.3 | 4 | todo |
| 5.3 | **The ending**: the last fold, NOW HERE, the village, the way home, its name, the whole valley, credits, saved picture | `src/ending/` | 5.1 | A player cannot break it by drawing anything at all; it moves someone | 5 | todo |
| 5.4 | Sound and music for all of it | `src/audio/` | 5.3 | as before | 4 | todo |
| 5.5 | Hints, notes, envelopes; the whole story read end to end | `src/sheets/` | 5.3 | A fresh reader tells the story back | 3 | todo |
| 5.G | The gate, from first press to credits | | all | | 3, 4 | todo |

## Milestone 6: more for those who want more

| ID | Task and goal | Owns | Needs | Check | Lvl | Status |
|---|---|---|---|---|---|---|
| 6.1 | Dead letters: about twelve hard sheets, one per good pair of tools | `src/sheets/dead.ts`, `docs/puzzles/dead.md` | S.8 | Each needs two ideas the road never joined | 4 | todo |
| 6.2 | Stamps: every Angler goal checked, a fish drawn for each, the album | `src/ui/album/`, `src/ink/fish.ts` | 5.G | No two fish alike; every stamp can be won | 3 | todo |
| 6.3 | Spare paper: the blank sheet as a toy, with saving a picture | `src/ui/spare/` | 5.3 | Ten minutes of play by a fresh agent without a dead end | 3 | todo |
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
| 2026-12-23 | Pen strokes, sound effects (47 events), lettering (16 hands) done and accepted. Nobody has listened to the sound yet: the user is asked to |
| 2026-12-23 | Blind plays of all five sketches. **Decision: sketch B (lines and names), one line of ink.** Turning and folding the sheet, HERE as a name, namesakes and long names measured in a throwaway solver: they move things and make deep sheets; names that switch others off do not. Design version 2, architecture version 2, plan re-cut: every chapter's sheets are found and played blind before its art |
| 2026-12-23 | Milestone 0 closed: sketches and sounds at the link |
| 2026-12-23 | Printed names generalised: *the land reads what stands together* (architecture 2.6). Lines and folds make and unmake words. The ending goes through a village called NORE. All running tasks were cut off once by an account error at 18:52 UTC and were taken up again from where they stood |
