# Plan

**This file is enough to carry on from.** Read in this order: [`brief.md`](brief.md) (again at every milestone), this file, [`design.md`](design.md), [`architecture.md`](architecture.md), then `style.md`, `sim.md` and [`decisions.md`](decisions.md) as needed.

## State now

| | |
|---|---|
| **Milestone** | M1 "It makes a sound". M0 closed on 24 December (0.19) |
| **Doing** | In worktrees, each in its last round: 1.16c the key, 1.20 patching by hand, 1.30c the cast, 1.30d a whole visit (still to come: the crooked round by mouse, saves inside every paper), 1.11b the bride's hair and two new readers, 1.34 the shelf, the telephone and a boy with a paper bag. 1.33a (rules and words of a nod and of a noise you do yourself) is whole and waits for the next train. 1.13 is in its second half: the car at noon, the building, the bake. On the main branch since 25 December, 13:37 UTC, all 255 test files green: **both days of the slice, by mouse, from the first pull at the chain to the last line** (`tools/plays/shop/visit.mjs`, 1,060 s of game): shop, street, light and weather, three people and the bride, a car that comes and goes without a stutter, your hands on the whole engine, the key at the driver's window, patches, the card, your word, the money, the night. **What the slice still lacks:** the handshake (1.26), your own nod and noise (1.33b), a new part from the shelf or by telephone (1.34), the bride's convoy in the picture and in the ear (1.30e: until then its sentences say it), an engine for somebody who knows engines (1.07b), dirt one can wipe (1.17). **Next:** 1.07b, then 1.33b (after 1.33a), 1.26 (after 1.30c), 1.30e (after 1.11b and 1.30d), 1.17 (after 1.07b), then 1.30, 1.31, 1.32. Processor and memory are the narrow places, not the render slots: at most four blind plays at a time |
| **Unfinished work** | lives only in local worktrees (`tools/wt.sh ls`) on branches `gan/<id>`. In a fresh container those are gone: start such a task again from its brief and its letter ([`tasks/letters/`](tasks/letters/README.md)) |
| **Published** | <https://claude.ai/artifact/3mFxsBWcJ6o6dhauTgoZo3> (slug `1660397f-13ba-4c6d-9c88-bee07900154e`, private). Since 25 December, 13:50 UTC, the shop itself, build of commit `c796adda`: the whole shop and its street and both days of the slice, from the first pull at the chain to the last line, played through by mouse on the same game before it went out (the build of `7891cd45`: only the date and the search text have changed since); the listening room is in it as `listen.html` ("Only listen" on the title). What is at the link file by file: [`live.json`](live.json). How it is put there: [`publishing.md`](publishing.md) |
| **Branch** | `claude/brave-planck-g6rke6` (push here only; no pull request) |

## How to work

**Lead** (the main session): research, design, planning, briefs, checks, merging, publishing, final say. **Every task** below runs in its own subagent.

| Level | Agent settings | |
|---|---|---|
| 5 | `model: opus`, `effort: max` | core, or several systems that must work together. Rare |
| 4 | `model: opus`, `effort: xhigh` | one tricky system, or art the game is judged by |
| 3 | `model: opus`, `effort: high` | clear feature with design choices |
| 2 | `model: opus`, `effort: medium` | follows a pattern |
| 1 | `model: sonnet`, `effort: max` | data, text, batches of small fixes |

**Life of a task**
1. The lead writes `docs/tasks/<id>.md` (goal, context, files owned, contracts, check) and commits it.
2. `tools/wt.sh new <id>` makes a worktree on a local branch `gan/<id>`. The agent works and commits only there, only in its own files, never pushes, and ends with a short report.
3. The lead runs the check personally, looks at the pictures, reads the diff.
4. Pass: squash-merge into the branch, status `done`, commit, push. Fail: back with notes. Fails twice: one level up, new agent.
5. Independent tasks run in parallel. Never two agents on the same files. At most two processes render at a time (`tools/lib/lock.mjs` enforces it).

**Statuses:** `todo` · `doing` · `check` · `done` · `cut`. **Needs** lists task ids.

**At the end of every milestone** (brief section 6): real-input playthrough from a new save including save/load · screenshots and strips next to the best games · blind diagnosis · balance bots · a fresh strict critic · fix until nothing serious · publish to the same link · screenshots and a few lines in Turkish to the user · `State now` updated · carry on.

**Machine facts.** 4 cores, no GPU, software WebGL (about 0.4 s for a plain 1280×720 frame of 1.8M triangles). Node 22 runs `.ts` directly. Playwright and Chromium are preinstalled: never install browsers. Blender runs as a Python module: `tools/setup-blender.sh` creates the environment. In a fresh container run `echo 0 > /proc/sys/kernel/sched_autogroup_enabled` once: until then `nice` counts for nothing between two programs, and long calculations take two thirds of the processor from the pictures (measured on 24 December). SwiftShader draws our scenes twice as fast as Mesa's llvmpipe. Never quote frame rates measured here. Never use paid services. No sound can be heard: check audio with rendered WAV files and spectra.

---

## M0 "One bolt"

*Playable end: a corner of the shop, a running engine that squeals, one bolt you tighten by hand, silence. Proves look, feel, engine sound and simulation before anything is widened.*

| id | L | Task | Status |
|---|:-:|---|---|
| 0.01 | 2 | Scaffold | done |
| 0.02 | 3 | Test harness | done |
| 0.03 | 4 | Asset pipeline | done |
| 0.04 | 5 | Simulation core | done |
| 0.05 | 4 | Renderer core | done |
| 0.06 | 4 | Engine sound | done |
| 0.07 | 3 | Walk, look, lean in | done |
| 0.08a | 4 | Corner: Keklik outside | done |
| 0.08b | 4 | Corner: engine front and bay | done |
| 0.08c | 3 | Corner: the room | done |
| 0.08d | 4 | Corner: Sabri and your hand | done |
| 0.09a | 4 | Look A: puppet film | done |
| 0.09b | 4 | Look B: printed poster | done, not taken |
| 0.09c | 4 | Look C: painted chunky | done, not taken |
| 0.10 | 4 | Hands bench: pull, turn, sweep | done |
| 0.11 | 4 | One-bolt build | done |
| 0.12 | 3 | Baked light | done |
| 0.13 | 3 | The sound of hands | done |
| 0.14 | 2 | Listening room: every sound on one page | done |
| 0.15 | 3 | The complaints box: a note to the maker that says by itself how the game ran | done |
| 0.16 | lead | The first picture no longer freezes the page | done |
| 0.17 | lead | The game finds its own pace on a slow computer | done |
| 0.18 | lead | What the third critic called serious: bad work comes back, a way home one can watch, a hand that finds the other bolt | done |
| 0.19 | lead | What the fourth critic asked for and could be had cheaply; M0 closes | done |

**0.01 Scaffold.** Project that builds, checks and opens. *Owns:* `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `tests/boundaries.test.ts`, `tools/wt.sh`, `README.md`. *Needs:* -. *Check:* `npm run check` and `npm run build` pass; the built page opens from a plain file server with no console message; a deliberate forbidden import makes the boundary test fail.

**0.02 Test harness.** Stills, strips, contact sheets, scripted play, budgets. *Owns:* `tools/*.mjs`, `tools/lib/`, `src/test/`. *Needs:* 0.01. *Check:* still, 12-frame strip and contact sheet of the scaffold scene; scripted real mouse and keyboard input; a third render waits for the lock; a console error fails the run.

**0.03 Asset pipeline.** From a Python script to a lit mesh in the browser: modelling helpers for hand-made shapes, vertex layout, occlusion and edge baking, pack writer and reader. *Owns:* `assets-src/lib/`, `assets-src/build.py`, `tools/setup-blender.sh`, `src/world/render/pack.ts`. *Needs:* 0.01. *Check:* a sample tray (cast bracket, bolt, hose on a curve, belt, folded cloth, enamel panel, lettering) looks the same in Blender and in the page; pack under budget; rebuild is identical byte for byte.

**0.04 Simulation core.** `GameState`, commands, events, `CarSpec` and `CarRun` for the Keklik, ten causes of the slice, patches, tests, text, ageing. *Owns:* `src/sim/`, `src/content/cars/`, `tests/sim/`, `docs/sim.md`. *Needs:* 0.01. *Check:* a healthy car starts, idles, revs, warms and cools believably; each of the ten causes shows the signs in `design/faults.md`; fairness table passes for the ten; chains 1, 2 and 6 happen; same seed gives same life; save and load in mid-run changes nothing; a day for thirteen cars costs under 50 ms.

**0.05 Renderer core.** Set material, texture arrays, palette, baked light components, sun and lamp shadows, reflections, post, quality levels. *Owns:* `src/world/render/` except `pack.ts`. *Needs:* 0.01, 0.03. *Check:* test room at three light states; same scene on low and high; draw calls and memory reported; no console message.

**0.06 Engine sound.** Physical four-cylinder built from pulses, pipes and boxes, driven by `Signals`; worklet and Node renderer. *Owns:* `src/audio/dsp/engine*.ts`, `src/audio/worklet/`, `src/audio/graph.ts`, `tools/audio/`. *Needs:* 0.01. *Check:* WAVs of start, idle, rev, load, overrun, dead cylinder, late spark, stop; spectra show firing frequency within 2 % and half-order lines for a dead cylinder; loudness even; processor cost reported.

**0.07 Walk, look, lean in.** Bindings, mouse look with and without pointer lock, free cursor, docked cameras, gestures. *Owns:* `src/input/`, `src/world/camera/`. *Needs:* 0.01, 0.02. *Check:* scripted real input walks a test room, leans in at three docks, pulls, sweeps and rubs; same with pointer lock refused.

**0.08 a / b / c / d Style corner.** Keklik outside · engine front and bay · the room · Sabri and the player's hand. First versions of the final models. *Owns:* `assets-src/cars/keklik/{body,wheel}.py` · `assets-src/engines/e1.py`, `assets-src/cars/keklik/bay.py` · `assets-src/corner/` · `assets-src/people/sabri_first.py`, `assets-src/hands/hand_first.py`. *Needs:* 0.03. *Check:* three cameras of the set; a fresh agent names every object from the pictures.

**0.09a / b / c Three looks.** The same corner as a puppet film / a printed 1970s poster / painted chunky realism, in the engine, in motion. *Owns:* `src/world/looks/<a|b|c>/`, `assets-src/looks/<a|b|c>/`. *Needs:* 0.05, 0.08, 0.12. *Check:* same three cameras, two light states, one strip of the bust moving. The lead picks, next to the best games studied, and writes why in `decisions.md`.

**0.10 Hands bench.** Six bolts and a stuck part, three ways: one pull per bolt, turning with the pointer, sweeping a row. Tightening by feel. *Owns:* `src/hands/`. *Needs:* 0.07, 0.08, 0.13. *Check:* scripted input for each way; the screen answers in the next frame; seconds per bolt; strips. The lead picks and writes why.

**0.12 Baked light.** From a set to lightmaps and a light volume. *Owns:* `assets-src/lib/light.py`, `assets-src/light/`, `public/assets/light/`. *Needs:* 0.03, 0.05. *Check:* no leaks, seams or blotches; moving things match the light around them.

**0.13 The sound of hands.** Struck and rubbed things, bolt events. *Owns:* `src/audio/dsp/{hit,rub}*.ts`, `src/audio/foley.ts`. *Needs:* 0.06. *Check:* spectra by size and metal; no two alike; creak climbs with torque.

**0.14 Listening room.** Nobody here can hear the game, its owner can: one page beside the game with every sound, what it should be, and notes to copy. *Owns:* `listen.html`, `src/listen/`, `src/content/listen.ts`. *Needs:* 1.21, 1.22, 1.23, 1.24. *Check:* every button makes a sound with a level in range; notes survive a reload; works in the published frame.

**0.15 Complaints box.** *Brief:* `docs/tasks/0.15.md`.

**0.16 First picture.** All programs are translated side by side behind the loading paper. *Owns:* `Stage.prepare`. *Needs:* 0.05. *Check:* no pause above 50 ms while the title loads, with a driver that can do it.

**0.17 Pace.** Fewer pixels, and if that isn't enough a simpler picture, by itself, at a moment nobody minds, and remembered. *Owns:* `src/world/render/pace.ts`, `src/app/computer.ts`. *Needs:* 0.11, 0.16. *Check:* a dozen simulated computers in `tests/render/pace.test.ts`; the built game in real time on this machine, which has no graphics card, goes down to the simplest picture by itself, keeps working and says why it is slow.

**0.18 The way home.** The bonnet comes down, the shutter falls, and a street in chalk shows what the whole street hears; whoever comes back pays nothing. Every car has its own number and life; Sabri shows two fingers when one bolt is still fast. *Owns:* `src/world/scenes/onebolt/{leaving,ledger}.ts`, `src/ui/screens/{farewell,street}.ts`, `src/hands/finding.ts`. *Needs:* 0.11. *Check:* `tools/plays/onebolt-goodbye.mjs` (131 checks), `onebolt-done.mjs`, a fresh critic.

**0.19 Before M0 closes.** The fourth critic: "Thumbs up for this piece, narrowly. It's the best-feeling belt I've ever tightened, but I wouldn't play a fourth car." One point was called serious: one job, three times, in what looks like the same car. That is what one bolt is, and what M1 is for, so M0 closes with it. What was cheap is done: the head leans over to a bolt that hides, a nut the belt pulls at keeps its last threads, any click shuts a bonnet one has been under, every car has its owner's things in it, the shadow of the sun has soft edges, Sabri has the face of 1.11, whoever steps back takes their arms along, nobody lifts the bonnet from across the shop, and a second tab with the game is noticed and forgotten again. *Check:* the four `tools/plays/onebolt*.mjs` against the finished build, `npm run check`.

**0.11 One-bolt build.** *Owns:* `src/app/`, `src/main.ts`. *Needs:* all above. *Check:* from page load with real input: start the engine, hear (measured) and see the squeal, tighten, squeal gone, overtighten possible. Published.

---

## M1 "It makes a sound"

*Playable end: the vertical slice at final quality. The shop, one Keklik, ten causes, Hayri Bey and Fikret, Sabri Usta, and a taped lead that comes back in the rain on a tow truck.*

| id | L | Task | Needs | Status |
|---|:-:|---|---|---|
| 1.01 | 4 | Final materials and palette | 0.09 | done |
| 1.02 | 4 | The shop building | 1.01 | done |
| 1.03 | 3 | Shop furniture and clutter | 1.01 | done |
| 1.04 | 4 | Keklik body | 1.01 | done |
| 1.05 | 3 | Keklik cabin, glass, lamps | 1.04 | done |
| 1.07 | 4 | Engine and engine bay, every part removable | 1.01, 0.04 | done |
| 1.07b | 3 | The engine, seen by somebody who knows engines: salts, clamps, small metal, cast letters, a lighter pack | 1.07 | todo |
| 1.08 | 4 | Your hands | 1.01, 0.10 | done |
| 1.09 | 3 | Tools | 1.01 | done |
| 1.10 | 4 | Puppet kit: body, face, cloth, stepped motion | 1.01 | done |
| 1.11 | 4 | Sabri, Hayri Bey, Fikret | 1.10 | done |
| 1.11b | 4 | The bride, her father, five tins | 1.11, 1.12, 1.04 | doing |
| 1.12 | 4 | How they move | 1.10 | done |
| 1.13 | 3 | Baked light for the shop | 1.02, 1.03 | doing |
| 1.14 | 3 | Forecourt, view across the street, tow truck | 1.01 | done |
| 1.15 | 4 | Car view: simulation to meshes | 1.07, 1.04 | done |
| 1.15c | 4 | A car comes in without a stutter: what belongs to the model is made once, the rest in small steps | 1.05, 1.16 | done |
| 1.16 | 4 | Verbs on the real car: the ground, bolts, parts, cloth, belt | 1.08, 1.15 | done |
| 1.16b | 4 | Verbs on the real car: touch, listen, spray, pour, tune, start | 1.16 (ground), 1.07 | done |
| 1.16c | 3 | The key: a hand at the driver's window; what stands on the wings, once more | 1.16, 1.16b | doing |
| 1.17 | 3 | Wiping, wetness, dirt | 1.15c, 1.20 | todo |
| 1.18 | 3 | Steam, smoke, sparks, drips, dust, rain | 1.01 | done |
| 1.19 | 3 | Paper sounds, Scribbler, tea | 0.04 | done |
| 1.20 | 4 | Patching by hand | 1.16 | doing |
| 1.21 | 3 | Twelve noises and the rod | 0.06 | done |
| 1.22 | 3 | Sounds of liquids, air and the shop | 0.13 | done |
| 1.23 | 4 | Voices and impressions | 0.06 | done |
| 1.24 | 4 | Theme and first radio piece | 0.06 | done |
| 1.25 | 4 | People logic: memory, questions, verdict, price, word | 0.04 | done |
| 1.26 | 4 | The handshake | 1.25, 1.08, 1.11 | todo |
| 1.27 | 3 | Paper interface, fonts, menus, settings | 0.07 | done |
| 1.27b | 3 | Paper for the new moments: costs in pencil, a second line on the bill, "that was me", Hayri's notebook | 1.27, 1.25b, 1.25c | done |
| 1.28 | 2 | Saving | 0.04 | done |
| 1.29 | 3 | Words for the slice | 1.25 | done |
| 1.29b | 4 | The second pen: the same words, less polished | 1.29 | done |
| 1.29c | 4 | Third pen: what a third stranger still saw: reused sentences, Sabri's two beats, Fikret's commas | 1.29b | done |
| 1.30a | 4 | The director: scenes that can be interrupted, habits, the whole slice in words | 1.25b, 1.25c, 1.31b | done |
| 1.30b | 4 | The set: No. 14, the street, a car and you, in one scene | 1.05, 1.14, 1.16 | done |
| 1.30c | 4 | The cast: what the director says, done by people | 1.12, 1.30a | doing |
| 1.30d | 4 | A whole visit, with your own hands: asking, pointing, the card, your word, the money, the night | 1.30c, 1.16c, 1.27b | doing |
| 1.30e | 4 | The bride comes by: her visit in the picture, and nineteen cars at six | 1.11b, 1.29f, 1.30d | todo |
| 1.30 | 5 | The slice from first light to the bouquet | all | todo |
| 1.29e | 4 | A short round after the fourth stranger: the money on the floor, the part's name back as a question, the swindler's price | 1.29c, 2.19 | done |
| 1.31a | 3 | The shop in words: the whole loop in a terminal, for blind diagnosis from now on | 1.25, 1.29 | done |
| 1.25b | 4 | The door, second look: ears at the handover, whole cars, owning up, the old part, a second line on the bill | 1.31a, 2.15 | done |
| 1.25c | 4 | The echo: thanks for what you said you did, hearsay at the door, a no that says something, Hayri's notebook | 2.15 | done |
| 1.25d | 4 | Fair engines: tests that stop in time, two signs before every end, three ways for every fault | 2.19 | done |
| 1.29d | 4 | What people say when it matters: the words for 1.25b and 1.25c | 1.29e, 1.25b, 1.25c | done |
| 1.31b | 3 | A week in words, and a second round of strangers | 1.31a, 2.15 | done |
| 1.25e | 3 | What a week in words found: a starter told as a noise, praise for a quiet that isn't there, a car that may stay till tomorrow | 1.29d, 1.31b | done |
| 1.25f | 3 | Small rules that two strangers missed: done before the price, "what brings you back?", dead cars leave on the hook | 1.25e, 1.30a | done |
| 1.29f | 4 | The bride: rules, words and acts of the slice's last visit, and sentences nobody has written yet | 1.25f, 1.30a | done |
| 1.33 | 4 | You answer: nod, shake your head, do the noise yourself · a: rules and words · b: head, mouth and sound | a: 1.29f · b: 1.30b, a | doing |
| 1.34 | 3 | A new one: the shelf, the telephone, a paper bag, and what is said about it | 2.16, 1.16, 1.30c, 1.29f | doing |
| 1.31c | 2 | The shop in words, third round: what two strangers typed in their first week | 1.25e, 1.30a | todo |
| 1.31 | 3 | Blind diagnosis, round 1 (ten causes) | 1.30 | todo |
| 1.32 | 3 | Strict critic, rounds until clean | 1.30 | todo |

**1.01** Texture array, palette, brush and thread scale, shine, final style sheet. *Owns:* `assets-src/textures/`, `public/assets/tex/`, `src/world/render/materials/`. *Check:* material chart under three lights; `docs/style.md` followed; 45 MB or less.
**1.02** Walls, floor, pit, loft, shutter with title, folding door, wiring, fittings. *Owns:* `assets-src/shop/building.py`. *Check:* six cameras; reads worn, not empty; under 90k triangles.
**1.03** Bench, vice, pegboard, shelves, crates, stove, Sabri's chair, radio, calendar, sink, box of broken parts, at least 60 distinct things. *Owns:* `assets-src/shop/props.py`. *Check:* no plain boxes; contact sheet; naming test by a fresh agent.
**1.04** Shell, doors, bonnet, boot, chrome, badges, plates, panel gaps, colour variants. *Owns:* `assets-src/cars/keklik/body.py`. *Check:* turntable of eight; highlights flow without dents; under 60k triangles.
**1.05** Seats, dashboard with live needles, wheel, pedals, glass, lamps, junk. *Owns:* `assets-src/cars/keklik/cabin.py`. *Check:* driver's view, passenger's view; needles readable.
**1.07** About 45 separate parts with bolts, worn and broken states, all anchors. *Owns:* `assets-src/engines/e1.py`, `assets-src/cars/keklik/bay.py`. *Check:* every slot, bolt and dock in the spec exists; exploded view; believable next to photographs of real bays; under 160k triangles.
**1.07b** What gave the models away to a stranger who could name 41 pictures of 42. *Owns:* `assets-src/engines/`, `assets-src/cars/keklik/bay.py`. *Check:* a third stranger, the same pictures; none of the thirteen points comes up again; the pack under 4.5 MB.
**1.08** Two rigged hands with sleeves, fourteen grips, dirt that builds up. *Owns:* `assets-src/hands/`, `src/hands/model.ts`, `src/hands/grips.ts`. *Check:* sheet of grips on real tools; no fingers through metal.
**1.09** Spanner roll, ratchet, screwdrivers, rod, lamp, rag, bottle, tea glass, Scribbler, jack, stands, tray, pliers, hammer, tape and the other patch materials. *Owns:* `assets-src/tools/`. *Check:* contact sheet, naming test.
**1.10** Parametric puppets: head with movable brows, lids, eyes and ten mouths; hair, hats, clothes, shoes; skeleton; poses on twos with surface boil. *Owns:* `assets-src/people/kit/`, `src/world/people/puppet*.ts`. *Check:* six random strangers that could not be confused; expression sheet; strip of a walk.
**1.11** *Owns:* `assets-src/people/{sabri,hayri,fikret}.py`. *Check:* portraits; recognisable as silhouettes.
**1.11b** A white dress of felt and tulle beside a pit; a glove that keeps your hand. *Owns:* `assets-src/people/bride*.py`, `assets-src/cars/keklik/wedding.py`, `src/world/people/clips/bride.ts`. *Check:* two readers without words say who she is and what has happened to the glove; one film with Hayri and Sabri.
**1.12** Idles with habits, walks, sitting, talking, listening, impressions, pointing, tea, paying, getting in and out, shaking hands. *Owns:* `src/world/people/clips/`, `src/world/people/act.ts`. *Check:* strips; no sliding feet; each habit readable without sound.
**1.13** *Owns:* `assets-src/light/shop.py`, `public/assets/light/`. *Check:* morning, noon, rain, evening; no leaks or blotches.
**1.14** Street front, two facades opposite, arch in the distance, sky. *Owns:* `assets-src/street/front.py`. *Check:* view through the shutter at three times of day.
**1.15** Parts on and off, bolts, belts that run, shaking, hoses, needles, lamps, damage, leaks. *Owns:* `src/world/car/`. *Check:* every sign of the ten causes visible; state restored after loading.

**1.15c** Making the view of a car costs seconds and 70 MB today; the second Keklik should cost next to nothing. *Owns:* `src/world/car/`, the keeping of `src/hands/tris.ts`. *Check:* ratios of time and memory, the same pictures as before, a rusty car beside a clean one, a car driving in while somebody looks round.
**1.16** Look, touch, listen, turn, pull/fit, spray, pour, tune, start and rev. Automatic spanner, blocked parts knock, cloth and tray, sweep after two. *Owns:* `src/hands/verbs/`, `src/hands/tools.ts`. *Check:* scripted input takes the whole engine front apart and back together; every action answers in the next frame.
**1.16b** What a hand feels, a rod hears, a bottle pours and a screw tunes, for all sixteen causes. *Owns:* `src/hands/verbs/{touch,listen,spray,pour,tune,start,hurt}.ts`. *Check:* a fresh agent tells each cause from its double by the pictures alone, then by the sounds alone, 8 of 10.
**1.17** *Owns:* `src/world/car/grime.ts`. *Check:* wipe, run, first wet place visible; survives saving.
**1.18** *Owns:* `src/world/fx/`, `src/world/weather/`. *Check:* strips; within budget; stepped where the style says so.
**1.19** *Owns:* `src/world/fx/paper.ts`, `src/hands/scribbler.ts`, `src/world/fx/tea.ts`. *Check:* rhythm on screen equals rhythm in the signal; ten causes told apart muted by a fresh agent from strips.
**1.20** Wrap, stuff, tie, smear, tap; neatness; patch models that sag, melt, burst. *Owns:* `src/hands/patch/`, `src/world/car/patches.ts`. *Check:* six materials on four places; failure strips.
**1.21** *Owns:* `src/audio/dsp/noise*.ts`, `src/audio/rod.ts`. *Check:* spectra and rhythm of all twelve; two bearings differ; loudness table.
**1.22** *Owns:* `src/audio/dsp/{liquid,air}*.ts`, `src/audio/foley.ts`, `src/audio/room.ts`. *Check:* every hand event has a sound; no two identical in a row; spectra by size and metal.
**1.23** *Owns:* `src/audio/dsp/mumble*.ts`, `src/audio/voice.ts`. *Check:* formants where intended; three voices measurably different; impression rhythm follows the real fault.
**1.24** Nine-eight theme, one old song, radio sound, music that stops for the rod. *Owns:* `src/audio/dsp/{strings,drums}*.ts`, `src/audio/music/`, `src/content/music/`. *Check:* notes against the score; loudness; no clicks.
**1.25** *Owns:* `src/sim/people/`, `src/sim/job/`, `tests/people/`. *Check:* tables of outcomes for truth × work × price; no opening offer beats everyone; ten witness lines for one fault differ sensibly.
**1.26** *Owns:* `src/world/scenes/handshake.ts`, `src/hands/shake.ts`. *Check:* played with real input: hold, give, show, clap, walk away; tells readable in strips.
**1.27** Fonts, job card, questions, verdict pointing, sentence at handover, subtitles, title, pause, settings with rebinding and comfort. *Owns:* `src/ui/`. *Check:* screens at 1280×720 and 1920×1080; Turkish letters; keyboard only; no rounded cards.
**1.27b** What 1.25b and 1.25c need on paper. *Owns:* `src/ui/` (new sheets and the job card). *Check:* the sheets at both sizes; a fresh reader finds the fault in Hayri's seven rows.
**1.28** *Owns:* `src/app/save*.ts`. *Check:* save in the middle of a bolt, reload, same state; blocked storage handled.
**1.29** *Owns:* `src/content/words/`. *Check:* read aloud test by the lead; 14 words a bubble.
**1.29b** A new, stronger writer goes over the same words after two blind readings. *Owns:* `src/content/words/`. *Check:* a third stranger reads ten visits and finds at most mild signs of a machine; the budget of wit is tested.
**1.29c** The same writer goes after what the third stranger still saw: single lines were a person's, their repetition a machine's. *Owns:* `src/content/words/`, `tools/words.ts`, `tests/words/`. *Check:* the list of reused sentences is empty but for running gags; a fourth stranger.
**1.31a** A text version of the loop, so that finding a fault can be tried before every picture exists. *Owns:* `tools/shop/`, `tests/shop/`. *Check:* the ten causes played to the end through it; a first blind round with fresh agents.
**1.25b** Nobody takes a car that is worse than it came, no car leaves in pieces, owning up is a move, "sorry" is for feelings, one lie out means all lies out, the old part is asked for, costs are known before the shake. *Owns:* `src/sim/job/`. *Check:* each case of the strangers as a test that fails today; the money of the four kinds of players stays.
**1.25c** Everybody lets you know how it went, and thanks you for what you *said* you did; what the street has heard comes in with the next customer. *Owns:* `src/sim/people/`. *Check:* nine jobs in ten reach the player within three days; the rule that picks the thanks can't see the truth.
**1.25d** No engine dies behind your back; every fault has a proper, a cheap and a tempting way. *Owns:* `src/sim/car/`. *Check:* the strangers' dead engines replayed; a table of ways by a script.
**1.29e** The writer's last short round before the new moments. *Owns:* `src/content/words/`, `tools/words.ts`, `tests/words/`. *Check:* the ten visits and three weeks, read by the lead.
**1.29d** Words for the new moments. *Owns:* `src/content/words/`. *Check:* a reader who can't tell deserved thanks from undeserved ones.
**1.31b** The text version learns the calendar, understands what the four strangers typed, and its lamp shows instead of telling. *Owns:* `tools/shop/`. *Check:* at most three lines in a hundred missed; then strangers live a week.
**1.25e** What people say agrees with what one sees, hears and feels. *Owns:* `src/sim/people/`, `src/sim/job/`, `src/sim/day/`. *Check:* sixteen causes, thirty seeds: whatever a customer reports is there for whoever looks for it; the balance stays.
**1.25f** What let two strangers down while the people carried them. *Owns:* `src/sim/people/`, `src/sim/job/`. *Check:* each of the eight points as a test that fails today; the bots' table.
**1.29f** Tins on strings, a quiet hose, a convoy at walking pace, a bouquet on the tarpaulin. *Owns:* `src/content/words/bride.ts`, `src/content/story/scenes/bride.ts`, `src/sim/day/convoy.ts`. *Check:* her visit to its end with four kinds of players; a stranger in words says when they knew.
**1.33** *Owns:* `src/sim/people/{answer,mimic}.ts`; `src/input/gestures/nod.ts`, `src/world/mouth/`, `src/audio/mouth/`. *Check:* a: did two strangers answer people without being told they can? b: no false nod in ten minutes, the noise right in four goes for each of the twelve kinds.
**1.31c** The text version says nothing that isn't so, and knows petrol. *Owns:* `tools/shop/`. *Check:* two lived weeks replayed, fewer than one line in a hundred missed.
**1.30b** Everything that stood on a bench page of its own, in the frame of the first build: walking, light by the clock, cars that arrive and leave, loading in the right order. *Owns:* `src/app/`, `src/world/scenes/shop*`. *Check:* one car played from its arrival to its leaving, budgets at six places, nobody gets stuck.
**1.30c** Every intent of the director becomes a way, a movement, a look and a voice, in a theatre that plays games lived in words. *Owns:* `src/world/scenes/cast*`, `src/world/people/clips/story.ts`. *Check:* the slice three times without a slide or a jam; a stranger understands nine moments of twelve without captions.
**1.30** Opening, Hayri, siftah, Fikret, evening, rain, tow truck, second word. *Owns:* `src/app/`, `src/world/scenes/`. *Check:* scripted real-input playthroughs (honest, patched, wrong) from a new save with a reload in the middle, no console message.
**1.31** Eight strangers, two visits each, in the real build: all sixteen troubles of week 1. *Check:* fourteen right in the first round, the rest after one change; no second answer that can be defended.
**1.32** Critic, newcomer, somebody muted, somebody blind, somebody who streams; what earlier critics called serious is looked at first by the lead. *Check:* a round in which nobody names anything serious.

**1.30d A whole visit.** *Brief:* `docs/tasks/1.30d.md`. Cut out of 1.30, so that the slice can be played to its end weeks before it is polished. *Owns:* `src/world/scenes/shop/visit/`, `src/app/shop-papers.ts`, `tools/plays/shop/visit*.mjs`, `tests/visit/`. *Needs:* 1.30c, 1.16c, 1.27b. *Check:* from a new save to the last line of the slice with real mouse and keyboard, honest and crooked, saved in the middle of every paper; a stranger gets through the first visit from pictures alone.

**1.30e The bride comes by.** *Brief:* `docs/tasks/1.30e.md`. Cut out of 1.30 as well: rules, words, bodies and cast are there, the convoy isn't. *Owns:* `src/world/scenes/shop/feast*`, her acts' movements, `tools/plays/shop/bride.mjs`, `tests/feast/`. *Needs:* 1.11b, 1.29f, 1.30d. *Check:* an honest play, a taped one with a load in the middle, a crooked one, each with a strip somebody would send to a friend; the budget while all nineteen are there.

---

## M2 "Seventh Street"

*Playable end: week 1 complete, with the whole street, Zeyno, days, money, the test drive and the first interlude.*

| id | L | Task | Needs | Status |
|---|:-:|---|---|---|
| 2.01 | 4 | Street buildings and ground | M1 | todo |
| 2.02 | 3 | Street things: stools, tyres, cables, plants, carts | 2.01 | todo |
| 2.03 | 3 | Signs, plates, stickers, lettering, invented firms | 2.01 | todo |
| 2.04 | 3 | Neighbours inside, two builders: a tea house, parts, lathe · b scrapyard, Doktor | 2.01 | todo |
| 2.05 | 4 | Zeyno | M1 | todo |
| 2.06 | 4 | The street's people, two builders: a Melek, Nurten, Vahit · b Şeref, Rıza, Cengiz | M1 | todo |
| 2.07 | 3 | Bayram, Perihan, Rüştü | M1 | todo |
| 2.08 | 3 | Keklik pickup, taxi, de luxe, official | M1 | todo |
| 2.09 | 4 | Street life: paths, habits, reactions, cat, dogs | 2.01, 2.06 | todo |
| 2.10 | 3 | Work, seen from outside: eighteen trades as movements | 2.05, 2.06, 2.09 | todo |
| 2.11 | 3 | Baked light for the street, four times of day | 2.01-2.04 | todo |
| 2.12 | 4 | The test loop: road, town edge, quince, backdrop | M1 | todo |
| 2.13 | 4 | Driving and what you learn from it | 2.12, 2.19 | todo |
| 2.14 | 3 | Arrivals, parking, traffic, tow truck | 2.01 | todo |
| 2.15 | 4 | Days: clock, visits, rent, siftah, return of cars, gossip (pulled forward: the slice lives by it) | 1.25 | done |
| 2.16 | 4 | Parts, tools and favours: Nurten, Rıza, Vahit, the shelf (pulled forward: the slice needs it) | 2.15 | done |
| 2.17 | 5 | Zeyno watches, learns, does chores | 2.15 | todo |
| 2.18 | 4 | The notebook: findings, rules, drawings | 2.17, 1.27 | todo |
| 2.19 | 4 | The road as rules, and the last six causes of week 1 (sim only, may run beside M1) | 0.04 | done |
| 2.20 | 3 | Parts and hand moments for them | 2.19 | todo |
| 2.21 | 4 | Test mechanics (honest, crooked, careless) and balance report | 2.15-2.17 | todo |
| 2.22 | 4 | Words, week 1, two builders: a customers · b the street and Zeyno | 2.15, 2.17, 1.29b | todo |
| 2.23 | 4 | Radio stations, band piece (sound only, may run beside M1) | 1.24, 1.23 | todo |
| 2.24 | 3 | Saturday: rent and the band | 2.06, 2.09, 2.23 | todo |
| 2.25 | 3 | Interlude map | 2.15 | todo |
| 2.26 | 2 | Shop improvements and gifts | 2.15 | todo |
| 2.27 | 5 | Week 1 in one piece | all | todo |
| 2.28 | 3 | Blind diagnosis, round 2 | 2.27 | todo |
| 2.29 | 3 | Strict critic | 2.27 | todo |
| 2.30 | 3 | The Scribbler in your hands: rod in its clip, the crank, strips on the edge of the bonnet, and showing one | 1.16b, 1.19, 1.26 | todo |
| 2.31 | 3 | Keklik underside: floor, axles, springs, exhaust, tank, propshaft, hubs, brakes | 1.04 | todo |

All briefs of this milestone are written (`tasks/2.*.md`); 2.28 and 2.29 follow [`tasks/review.md`](tasks/review.md). The plan of the street, with every plot, room and way in numbers, is a contract like the shop's: [`shop.md`](shop.md), section "The street", and `src/content/places/street.ts`. Good order: 2.01 first; then 2.02, 2.03, 2.04 and the people beside each other; light and life when both are in; words after Zeyno's rules.

## M3 "Rain"

*Playable end: weeks 1 and 2, inspection day, the tarp comes off the Turna.*

| id | L | Task | Needs | Status |
|---|:-:|---|---|---|
| 3.01 | 4 | Fındık: body, cabin, underside | M2 | todo |
| 3.02 | 4 | Sideways engine and its bay | M2 | todo |
| 3.03 | 4 | Wheels, brakes, joints, dampers, shafts as rules, and eight causes (sim only, may run beside M1) | 1.25d | todo |
| 3.03b | 4 | The Fındık as rules: sideways engine, front drive, a fan with a motor, three owners (sim only) | 3.03 | todo |
| 3.04 | 4 | Wheel, brake and joint work by hand; the bleeding duet | 3.03 | todo |
| 3.05 | 3 | Rain on everything | M2 | todo |
| 3.06 | 3 | Gülizar, Madam Anahit, Onur | M2 | todo |
| 3.07 | 3 | Doktor Cengiz as a mechanic, and his printouts (rules only) | 2.21, 3.08 | todo |
| 3.08 | 3 | The other thirteen causes of week 2 (sim only) | 3.03b | todo |
| 3.09 | 4 | Turna: body, tarp, museum of repairs | M2 | todo |
| 3.10 | 4 | Inspection day, a: rules · b: the scene | a: 3.08 · b: 2.09 | todo |
| 3.11 | 2 | Gauges, timing light, test lamp | M2 | todo |
| 3.12 | 2 | Shoe on the roof, coin by the lock, waiting stools | 2.15 | todo |
| 3.13 | 3 | Words, week 2 | 3.08 | todo |
| 3.14 | 3 | Radio pieces 3-5 | 2.23 | todo |
| 3.15 | 4 | Week 2 in one piece | all | todo |
| 3.16 | 3 | Blind diagnosis, round 3 · balance · strict critic | 3.15 | todo |

All briefs of this milestone are written ([`3.01`](tasks/3.01.md) to [`3.15`](tasks/3.15.md); 3.16 follows [`review.md`](tasks/review.md)). The rules ([`3.03`](tasks/3.03.md), [`3.03b`](tasks/3.03b.md), [`3.07`](tasks/3.07.md), [`3.08`](tasks/3.08.md), [`3.10`](tasks/3.10.md) a) need no pictures and run ahead of the rest.

## M4 "Cold"

*Playable end: weeks 1 to 3, Zeyno's morning, the baby.*

| id | L | Task | Needs | Status |
|---|:-:|---|---|---|
| 4.01 | 4 | Kervan: body, cabin, underside, minibus and van | M3 | todo |
| 4.02 | 3 | Kervan engine bay | M3 | todo |
| 4.03 | 3 | Frost, fog, stove, early dark | M3 | todo |
| 4.04 | 4 | Starting, charging, fuel and clutch causes | M3 | todo |
| 4.05 | 4 | Gearbox off, starter, carburettor on the cloth | 4.04 | todo |
| 4.06 | 3 | Adem, Nevzat, Salih | M3 | todo |
| 4.07 | 4 | Zeyno's morning: your numbers, her hands | 2.17, 2.21 | todo |
| 4.08 | 3 | The baby, both ways | 4.01 | todo |
| 4.09 | 2 | Ledgers in the loft | M3 | todo |
| 4.10 | 3 | The minibus and the quince | 4.01 | todo |
| 4.11 | 3 | Words, week 3 | 4.04 | todo |
| 4.12 | 3 | Radio pieces 6-8 | 2.23 | todo |
| 4.13 | 4 | Week 3 in one piece | all | todo |
| 4.14 | 3 | Blind diagnosis, round 4 · balance · strict critic | 4.13 | todo |

Briefs for M4: all written (`tasks/4.01.md` to `4.13.md`); 4.14 follows `tasks/review.md`. Read them again after the third blind round: what strangers trip over in weeks 1 and 2 belongs in here first.

## M5 "Snow"

*Playable end: the whole game to every ending.*

| id | L | Task | Needs | Status |
|---|:-:|---|---|---|
| 5.01 | 4 | Tayyare | M4 | todo |
| 5.02 | 3 | Turna underneath: sill, floor, dated parts | M4 | todo |
| 5.03 | 3 | Snow | M4 | todo |
| 5.04 | 4 | Engine internals: causes, head off, valves, shells | M4 | todo |
| 5.05 | 3 | Zeki; Cengiz's GT; dusk visit | M4 | todo |
| 5.06 | 4 | The sound nobody found | 5.02 | todo |
| 5.07 | 4 | The convoy | 5.01 | todo |
| 5.08 | 3 | The sash, the last drive | 5.06 | todo |
| 5.09 | 4 | Twenty-seven years later: street, shop, faces | M4 | todo |
| 5.10 | 4 | Doing the noise yourself | 1.23 | todo |
| 5.11 | 5 | Epilogue: she repairs your car from the recording | 4.07, 5.09, 5.10 | todo |
| 5.12 | 4 | Words, week 4 and endings | 5.06 | todo |
| 5.13 | 3 | Music for the end | 2.23 | todo |
| 5.14 | 1 | Credits | all | todo |
| 5.15 | 4 | Week 4 to the endings in one piece | all | todo |
| 5.16 | 3 | Blind diagnosis, round 5 · balance to the ending · strict critic | 5.15 | todo |

Briefs for M5: all written (`tasks/5.01.md` to `5.15.md`); 5.16 follows `tasks/review.md`. The rules of 5.04 a need no pictures and may run ahead, after 4.04.

## M6 "Good as new"

*Playable end: the finished game.*

| id | L | Task | Needs | Status |
|---|:-:|---|---|---|
| 6.01 | 3 | Open-ended street | M5 | todo |
| 6.02 | 4 | Performance | M5 | todo |
| 6.03 | 3 | Light and picture polish | M5 | todo |
| 6.04 | 3 | Movement polish | M5 | todo |
| 6.05 | 3 | Sound mix | M5 | todo |
| 6.06 | 2 | Settings, comfort, accessibility | M5 | todo |
| 6.07 | 1 | Every line proofread | M5 | todo |
| 6.08 | 3 | Balance to the final numbers | M5 | todo |
| 6.09 | 3 | Fifty causes, blind, one last time | M5 | todo |
| 6.10 | 3 | Three full playthroughs with real input | M5 | todo |
| 6.11 | 2 | Long runs, broken saves, odd windows | M5 | todo |
| 6.12 | 2 | Desktop package proof | M5 | todo |
| 6.13 | 4 | Final strict critic, rounds until clean | all | todo |

The briefs of M6 are written when M5 is standing, out of what the critics have said by then. Tasks may be split in their briefs, but the numbers in design section 15 stay.
