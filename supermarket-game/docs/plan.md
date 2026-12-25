# Small Change: plan

Everything that has to be done, in order, with proof for each step. A new session can carry on from this file alone: read `brief.md`, then this file from the top, then continue with the first open task whose dependencies are done.

**Now:** milestone 1, the slice. A01 to A20, A03b, B01 to B29 and B31 to B34 are done; Enamel is the look (`style.md` 1.7) and in the main branch. Running since 25 December 2026: B35, the way from the link into the game. It works on a local `worktree-agent-*` branch that is not pushed before its check has passed: if it is gone, start the task again from its brief. The first critic (B19) has finished: what they said and what became of each finding stands in `reviews.md`. From it come B24 to B28 and B31 to B34; when all are done, a second critic comes (B30); B35 comes from measurements of my own; B29, the cat, follows from B25. Briefs exist for A02 to A17, A19, A20, B01 to B29, B31 to B35, C01 to C19, D01 to D19, E01 to E18, F01 to F12, A03b, G01 to G14, H01 to H19, I01 to I15 and J01 to J17, A18 (B14 to B16 share `looks.md`, D03 to D05 `D03-05.md`, D09 to D11 `D09-11.md`, E01 to E03 `E01-03.md`, E15 to E17 `E15-17.md`, F09 and F10 `F09-10.md`, G07 and G08 `G07-08.md`, G11 to G13 `G11-13.md`, H06 and H07 `H06-07.md`, H11 to I14 in pairs and threes, all of J in `J.md`, all reviews use `critic.md`). Those of milestone 2 have a chapter "Since the slice exists" and can be used as they are; those of milestones 3 to 9 were written before the slice existed: check them against it before use. Who the 48 regulars are is in `cast.md`.
**Decided while building:** Dot is nobody's aunt: the player is the child who counted change at her counter on Saturdays (`design.md` 1). Invented names are checked before use (`names.md`). Prices belong to products, not to slots (A01). Boxes show front and right side on their label picture and repeat them behind (`LabelArea` in `src/data/types.ts`). Whatever is ordered before going to bed arrives next morning, every day of the week (A10). A product id is brand + name. Day and price of everything one can buy stand in `tools/lib/ladder.mjs`, and the data is tested against it (`balance.md`, "The ladder").
**Playable build:** https://claude.ai/artifact/XNB8kcu8kBPyWDkoVfiVJb (private to the user). The second interim one, of 24 December 2026, 16:20 UTC, from commit `143ec963` (light, things, feel and Dot's piano are in it; the repair of the people and what the critic finds are not); milestone 1 replaces it at the same link. `docs/published.json` holds slug, version and what each file contains. **To replace it:** `npm run build`; `node tools/publish-check.mjs --since docs/published.json --json <file>` says which files are new and which to remove; look at the build in the artifact viewer; `publish_files` with slug and `base_version` in patch mode; then `--note docs/published.json --as <slug> --version <version>`, `node tests/golden/make.mjs` (a save of every published build has to open in all later ones), commit. The page declares `ui: { claims: "all" }`, so the game has the whole window.

## How to run it

**Levels.** Every task has a level for how hard it is to get right, and runs in its own subagent with these settings:

| Level | Meaning | `model` / `effort` |
|---|---|---|
| 5 | core architecture, or several systems that have to work together | `opus` / `max` |
| 4 | one complex system with tricky behaviour, or art the whole game is judged by | `opus` / `xhigh` |
| 3 | a clear feature with some design choices | `opus` / `high` |
| 2 | follows a pattern that already exists | `opus` / `medium` |
| 1 | data, text, batches of small fixes | `sonnet` / `max` |

**One task, step by step (lead).**

1. Write the brief as `briefs/<id>.md` (goal in depth, direction, check), commit it, then start a new agent (Agent tool, `isolation: "worktree"`, setting `worktree.baseRef: "head"` in the user settings so that it starts from the current work). The prompt names: task id, base commit, the brief, the scratch folder, what changed since the brief was written, and the two attribution lines for commits.
2. When it hands in: read the diff summary, merge its branch into the working branch with `git merge --squash`, run `npm run check`, `npm run build` and the task's check **yourself**, look at the pictures yourself.
3. Not good enough: send the same agent a list of what to fix. A task that fails twice goes one level up to a new agent.
4. Good: commit as `<id>: <what exists now>`, push, set the status here, remove the worktree and its branch.

Run up to seven tasks at a time as long as their files do not overlap; at most two of them may be of the kind that computes all the time (Blender, music). The two render slots (`tools/slot.mjs`) keep the machine usable. Tasks in one milestone may start as soon as what they are "after" is done.

**Status:** `todo`, `doing`, `check` (handed in, lead is checking), `done`, `redo` (failed once).

**Closing a milestone.** All tasks done, then:

1. *Play it.* `tools/day` plays full days from opening to closing through the test API, with cash and card, saving and loading in between; at least one of the days with real mouse and keyboard events only.
2. *Look at it.* Same views every time (`tools/shot --set milestone`): shop from the door, aisle at eye height, shelf at 1 m, a face at 1.5 m, till, street, interface pages, morning and evening. Side by side with the reference pictures (scratch folder only), judged on finish, detail and light. Strips of consecutive frames for movement.
3. *Listen to it.* `tools/loudness` and the event log: every action has its sound, levels as in `style.md` 4. Write down what the user should listen for.
4. *Balance it.* `tools/bots`: careless, average and expert players over the weeks that exist so far. Nobody stuck, nobody broke without warning, nobody without a goal.
5. *Review it.* A new agent that has not seen the code plays the build and reviews it like a strict Steam critic. Serious findings become tasks (`x-fix`), then a new review. The milestone closes when nothing serious is left.
6. Publish to the same artifact link, send the user two or three pictures and a few lines in Turkish, write the results into `reviews.md`, read `brief.md` again, go on.

---

# Milestone 1: the slice

*Ends with:* one aisle, one checkout, a few customers and the opera glasses, at final quality.

## A. Foundation

#### A01 Core
Level 5 · after: none · **done**
**Goal.** The project and the kernel every feature plugs into: Vite, strict TypeScript, Vitest, lint; shared helpers (random streams, money, grid, packing, text); `WorldState`, commands, events, systems, clock; types and validation for all content; first specs for rooms, furniture, packages, materials; module list, main loop with fixed ticks and interpolation; test API; pack container in Python and TypeScript; `tools/slot`, `tools/setup.sh`, `tools/shot`.
**Files.** Root configuration, `index.html`, `src/main.ts`, `src/modules.ts`, `src/shared/**`, `src/sim/{types,kernel,registry}.ts`, `src/sim/systems/{index,clock}.ts`, `src/data/**`, `src/test/**`, `src/render/pack.ts`, `art/kit/pack.py`, `tools/{slot,shot}.mjs`, `tools/setup.sh`, `tools/lib/**`, `tests/core/**`.
**Check.** `npm run check` under a minute, `npm run build` clean. Same seed and commands give the same state hash after a day, another seed does not. `pack()` keeps every package on every shelf inside its slot, without overlap, ordered front to back (property test). A pack written in Python reads back the same in TypeScript. Of four `shot` calls at once never more than two draw. (Was: never more than two browsers. Those that wait keep an idle page open, which costs memory but no processor; measured by the lead: four open, two drawing.)

#### A02 Engine and material
Level 5 · after: A01 · **done** (958 tests; `node tests/render/browser.mjs`: 300 solids in 19 calls, at most 8 texture fetches, 200 rounds without a leak, lost context; seen in the artifact viewer with 3D; never measured on a graphics card)
**Goal.** The renderer: one world material fed by the material table, colour slots and a detail texture array; packs into batches; building shell from the room data with openings; moving parts; highlight; sun with a stable shadow map; sky and hour curves; anti-aliasing, tone and optional extras; quality levels with automatic resolution; the `look` interface through which a treatment replaces shading, grading and finishing.
**Files.** `src/render/**` except `goods/ light/ people/ street/ hands/ fx/`, `src/stages/furniture.ts`, `art/textures/**`, `public/tex/**`, `tests/render/**`.
**Check.** 300 pieces of furniture in at most 25 draw calls. Pictures at 8, 12, 17 and 21 o'clock hold up next to each other. Context loss, resize and 200 rounds of adding and removing leave texture and geometry counts where they were. No console message.

#### A03 Light
Level 4 · after: A02 · **done** (1,021 tests and the renderer test pass; an hour of light takes 0.2 s in `slice`, 0.9 s in `full_shop`, in a worker; weak: 4 to 17 ms on the main thread when much changes at once, for J-tasks; goods get only a little darker towards the lowest board)
**Goal.** Light that explains the room: sky and sun through the real windows, bounced from floor and walls, stopped by walls and furniture; lamps with reach; computed in a worker when layout or hour changes and blended over; contact shade under and inside furniture.
**Files.** `src/render/light/**`, `tests/light/**`.
**Check.** A closed room without lamps is almost dark; a window lights the floor near it first; a moved shelf moves its shade; no light through walls in four test pictures; an update takes under 1.5 s here and never blocks a frame.

#### A03b Light in the opening of the window
Level 3 · after: B03 · **done** (1336 tests; bars and woodwork have the light of the side one sees them from, enamel stays red at night, the pane is clearer; seen from the kerb it is 7 to 11 % darker than before, close up shades keep a slight grey sheen) · brief: `briefs/A03b.md`
**Goal.** Bars, frame and reveals of shop window and door are as bright as what is around them, from the street and from inside (today daylight counts seven times more in the depth of a window, too), and the red lampshades stay red at night. **Files.** `src/render/light/**`, `src/render/material/shaders/{light,fragment}.ts`, `src/render/environment.ts`. **Check.** Pairs of pictures at six hours; a Node test for the light on both sides of the glass; no more texture fetches; `browser.mjs`.

#### A04 Goods on shelves
Level 4 · after: A02, A10 · **done** (8,194 units in the picture take 29 calls and 0.4 ms of script; pour, sweep, take, face, swap, stack and throw judged as strips; 21 packages have no shape and 42 products no label yet: C and later; label memory: F12)
**Goal.** Everything for sale drawn from state: on shelves, in cartons, in baskets, on the belt; instanced by shape and distance, label layers, shade inside the shelf, price tags with real digits; units that fly in, settle, are taken, slide forward, driven by events.
**Files.** `src/render/goods/**`, `src/stages/goods.ts`, `tests/goods/**`.
**Check.** 7,000 visible units in at most 80 draw calls and 500,000 triangles. Every unit stands where `pack()` says. Strips of a pour, a take and a face-up show no popping. Half a day of trade leaves no leak.

#### A05 Art kit
Level 4 · after: A01 · **done**
**Goal.** The workshop for all solid art: a Python library over Blender with chunky bevelled building blocks, materials by name, baked openness and edges, light versions, sockets and moving parts, a checker for budgets and mistakes, preview sheets. Proven on final-quality pieces: wall shelf, low aisle shelf, carton, shop door, tin, jar, box, pillow bag, bottle.
**Files.** `art/kit/**` (except `pack.py`), `art/build.py`, `art/furniture/shelving/{wall_shelf,low_aisle_shelf}.py`, `art/building/shop_door.py`, `art/goods/{tin,small_jar,medium_box,pillow_bag,glass_bottle,carton}.py`, `public/packs/**`.
**Check.** A full build in under a minute. Sizes match the specs to 5 mm. The checker finds planted mistakes. The preview sheet passes `style.md` 5.

#### A06 People: body, skeleton, clips
Level 5 · after: A05 · **done** (skeleton, 34 clips, Greet and Fenwick, and the wardrobe: eight heads with hair, beards, caps, hats and scarves, coats, dresses, boiler suit, jumpers, short trousers, five builds; at most 6,902 triangles near and 2,015 far; `show.py` puts many people on one page; a rebuild from an empty cache gives the same bytes. Weak: people under 1.65 m hold a broom just below the chin)
**Goal.** The pipeline that makes every person: one skeleton; bodies in several builds and ages; heads with real features; garments with thickness that follow the body; hair; weights; clips from the two CC0 libraries retargeted and edited, plus our own (reach high, middle, low, basket, pay, look around, carry); recipes that assemble a person. Two finished people as proof.
**Files.** `art/people/**`, `art/sources.json`, `tools/fetch-sources.mjs`, `public/packs/people*`, `src/data/specs/people/**`.
**Check.** Turntables and strips of walk, reach low and high, carry, pay and talk for both people: no broken joints, no cloth through skin, planted feet, a face one would remember. Within the triangle budget.

#### A07 People in motion
Level 4 · after: A02, A06 · **done** (with everything the checkout asked for: unpacking, paying, signing, taking change and bag, pointing, nodding. No hand moves faster than 12 m/s, fingers close on what they take; 1587 tests. Not judged yet: what they look like in real time, and light specks along some outlines)
**Goal.** People on screen from state: one batch for all parts, joint matrices in a texture, blending, steps matched to speed, planted feet, turns, look-at, reach to a real slot, breathing and blinking, faces, distance versions.
**Files.** `src/render/people/**`, `src/stages/people.ts`, `tests/people/**`.
**Check.** 60 people in at most 6 draw calls and 2 ms of script per frame here. Strips: start, walk, turn, stop, reach, return, at three speeds; foot drift under 2 cm.

#### A08 First person
Level 4 · after: A02 · **done** (1132 tests; 575 m along all furniture with real events in both ways of looking, never inside anything, never slower than geometry allows; 0.08 ms per picture. Nobody has felt it in real time yet: the first published build shows. The verbs at the till are plain until B08)
**Goal.** Being there: input with rebinding, pointer lock and the free cursor when it is refused, camera with weight, crouch, collision with furniture and people, one interaction system with targets, prompts and hold actions, carrying.
**Files.** `src/game/{input,camera,move,interact,carry}/**`, `tests/game/**`.
**Check.** With real events: walk round the shop without getting stuck, along furniture edges at every angle, aim at each kind of target. The same tour with pointer lock refused. Prompt and highlight change in the same frame as the aim.

#### A09 Interface kit
Level 3 · after: A01 · **done**
**Goal.** Ink on paper: tokens, subset fonts, the florin sign, slips, tags, tickets, receipts, buttons, lists, tabs, dialogs, focus and keyboard handling, screen manager, first HUD, prompt, first 32 icons, text size and reduced motion.
**Files.** `src/ui/**`, `src/stages/interface.ts`, `public/fonts/**`, `tests/ui/**`.
**Check.** The stage page at 1280 × 720 and 1920 × 1080, at 100 and 150 % text, passes `style.md` 2 item by item. Everything reachable by keyboard. Contrast measured.

#### A10 Shop simulation
Level 4 · after: A01 · **done**
**Goal.** The shop as rules: rooms, furniture, slots, cartons, pouring, taking, sweeping, facing up; orders and deliveries; costs, fair prices and tags; money book; phases of the day; statistics.
**Files.** `src/sim/systems/{shop,slots,cartons,orders,prices,money,day,stats}.ts`, `src/data/economy.ts`, `tests/sim/shop*`.
**Check.** Nothing appears or vanishes: goods and money add up after 10,000 random valid and invalid commands. Every refusal has a reason. A day runs from morning to evening by commands alone.

#### A11 Walking
Level 4 · after: A01 · **done** (two rounds; on seeds nobody had used before: waits over 5 s 0.5 to 0.6 per person-hour, given up at most 0.05, nobody inside furniture, about 0.5 ms per tick for the whole simulation with 40 people. Twelve shoppers in the small shop of `slice` still wait about 3 times an hour. Measure again with the minds of A12; if jams show then, a new agent at level 5 takes it over)
**Goal.** Bodies that move like people: walk grid with clearance, routes, keeping right, waiting, squeezing past, queue places, doors, prams and wheelchairs that need width.
**Files.** `src/sim/nav/**`, `src/sim/systems/{bodies,movement}.ts`, `tests/sim/nav*`.
**Check.** 40 people in the full shop for a day: nobody stuck for more than 5 s, no overlap over 10 cm for more than 0.5 s, no walking through furniture; changing the layout while they walk works; under 0.4 ms per tick.

#### A12 Eyes and minds
Level 5 · after: A10, A11 · **done** (1452 tests; thoughtful layout 1.76 times careless, tea at eye level 4.3 times the floor, children the other way round; numbers, reasons and doubts in `balance.md`; a day with 150 customers takes 3.7 s of processor time instead of 2, which only the bots will feel: walking is 62 % of it)
**Goal.** Big idea one as a simulation: attention exactly as in `design.md` 2.1; shopping lists, routes, noticing, considering, reaching, substitutes, baskets, budgets, patience, the visit's score, remarks; first kinds of passer-by; arrival waves; the numbers for glasses and day sheet.
**Files.** `src/sim/systems/{attention,minds,arrivals}.ts`, `src/data/{attention,kinds}.ts`, `tests/sim/minds*`, `tools/lab-attention.mjs`.
**Check.** Tables from 200 simulated days: tea at eye level outsells tea at the floor by the factors of the design; children reverse it; light, facings, gaps, ends and pairings each move sales in the right direction; a thoughtful layout earns 1.6 to 2.2 times a careless one. A day with 150 customers in under 2 s.

#### A13 The till
Level 3 · after: A10 · **done**
**Goal.** Checkout as rules: queue, belt, scan, weigh, cash with real coins and notes, change right, short and over, neat change, card, patience, abandoned baskets, player and staff alike.
**Files.** `src/sim/systems/tills.ts`, `src/shared/coins.ts`, `tests/sim/till*`.
**Check.** Money adds up in 2,000 random checkouts with every kind of mistake. Smallest change is found for every amount. A till can be taken over in the middle.

#### A14 Sound engine
Level 4 · after: A01 · **done**
**Goal.** The ear: buses, places in the room, distance, walls, room size; sounds bound to events in small maps; variants; notes that climb in the key of the song; ducking; captions; packs built from CC0 clips and our own synthesis; the loudness tool. First 60 sounds.
**Files.** `src/audio/**`, `art/sound/**`, `tools/loudness.mjs`, `public/audio/**`, `tests/audio/**`.
**Check.** The loudness table passes `style.md` 4.2. An event log of a scripted day has a sound for every audible event. Offline renders show no clicks and no clipping with 30 sounds at once.

#### A15 Label engine
Level 4 · after: A01 · **done**
**Goal.** Packaging as a system: brands as graphic ideas with rules, illustrations from shapes, layout for wraps and faces, small print, printing character; builds sheets for the game and preview rows. Four brands, twelve products at final quality.
**Files.** `src/label/**`, `art/labels/**`, `public/labels/**`, `src/stages/labels.ts`, `tests/label/**`.
**Check.** Each label is read correctly by an agent that sees it at the size it has at 2 m. Four brands side by side look like four companies. Sheets rebuild identically.

#### A16 Saves
Level 3 · after: A10 · **done**
**Goal.** A shop that survives: codec, slots, header with picture, rolling backups, migrations, blocked storage, hot reload, golden saves.
**Files.** `src/save/**`, `tests/save/**`, `tests/golden/**`.
**Check.** Save, load, continue equals never having saved (state hash after a further day). A cut-off or damaged save falls back to the last good one and says so. Works with storage blocked.

#### A17 Test tools
Level 3 · after: A12, A13 · **done** (`accept`, `day`, `hands`, `bots`, `strip`, `milestone` with a set for the looks, `perf`, `publish-check`; planted mistakes are found. By mouse and keyboard alone, with the pointer lock and without: from the title to the second morning, six customers, day sheet, order, night, reload. On day 1 nobody happens to pay by card; `tools/day` has both. What the bots found stands in `balance.md` and in the brief of C18)
**Goal.** The machines that play: day player through the API, driver with real mouse and keyboard, bots with three characters that run weeks without graphics, strips, budget check, milestone picture set, publish check against the rules in `architecture.md` 8.
**Files.** `tools/{day,hands,bots,strip,perf,publish-check}.mjs`, `tools/bots/**`, `tests/tools/**`.
**Check.** Each tool runs and fails when it should: a planted leak, a planted silent action, a file type that is not served, a bot that goes broke.

#### A18 Names
Level 1 · after: none · **done** (28 brands, machines, places, bands, title; twenty names changed, ids included; ten names picked by the lead led to the same verdict)
**Goal.** Every invented name checked against real companies and brands, thoroughly, before the first build is published; replacements for those that exist (thirteen of the 28 brands did).
**Files.** `docs/names.md`.
**Check.** Every name a player can see is in the table; ten names picked by the lead lead to the same verdict. The lead decides and renames, ids included, while no saved shop of a player exists.

#### A19 Nobody gets stuck
Level 4 · after: A11, A12, A17 · **done** (the cause: beside the open door a gap that wheels fitted into and no way led out of; now only floor connected to the street is floor, and nobody's legs leave it. A watch helps whoever stands about without a reason, and had nothing to do in forty weeks of bots, half of them with furniture moved all day. Weak: in shops rebuilt all day long somebody may wait a minute and a half behind others)
**Goal.** Found by the bots on day 27: a parent with a pram stands at the door for ever, and the day does not end. Cause cured, a watch under it, saved shops that already have such a person come back to life.
**Files.** `src/sim/nav/**`, `src/sim/systems/movement.ts`, `tests/sim/nav*`; `src/sim/mind/{visit,outside,doors}.ts` where the cure needs it.
**Check.** The saved shop empties. Forty weeks of bots: nobody stands longer than 20 s of game time without a reason that is visible in the state. As fast as before.

#### A20 The same arithmetic everywhere
Level 3 · after: A17, B08 · **done** (page, Node and Safari's engine live the same day to the last digit, seen over `day1` for three days, `week2` for two and `full_shop` for one with five seeds; `tests/shared/sources.test.ts` refuses `Math.sin` and its like in the simulation; 4 % less processor time; the bots no longer lock themselves in; careless ones still get stuck: C18) · brief: `briefs/A20.md`
**Goal.** Node and the page live through the same day to the last digit, so that a day that differs is a mistake and never chance.
**Files.** `src/shared/exact.ts`; for this change `src/sim/**`, `src/shared/**`, `tools/{day.mjs,lib/film.mjs,bots/**}`, `tests/golden/**`.
**Check.** `day1`, `week2` and `full_shop` with five seeds each are the same to the last digit; not more than 5 % slower; the bots stay as they were.

## B. Slice at final quality

#### B01 Goods of the slice
Level 4 · after: A04, A05, A15 · **done** (1336 tests; sixteen products with shapes, labels, close-up labels, trays, printed cartons; `sheen` is the share of gloss print keeps; seen on the shelf, under lamps, in the hand; not yet on the belt)
**Goal.** Sixteen products of the lines G1, G2, G5 and S1 as finished objects: shapes, labels, open cartons with printed sides, baskets and bags with goods in them.
**Files.** `src/label/{brands,products}/**` (their own files), `art/goods/**` (their own files), `src/data/products/{groceries,sweets}.ts`.
**Check.** Pictures at 0.6, 2 and 4 m in morning light and under a lamp; a full aisle; next to the reference. `style.md` 1.6 holds for each.

#### B02 Furniture of the slice
Level 4 · after: A05 · **done** (969 tests; every piece seen in the game; Dot's shelves are mint with oak boards; the department sign and the blackboard have no writing until the sign sheet of B03; brass and thin wire to be looked at again in the light of A03)
**Goal.** Everything that stands in the slice: shelf family, aisle end, basket stack, Dot's counter with the old till, drawer, scanner, short belt, scale, card imprinter, bags; storage rack, pendant and globe lamp, department sign, wall clock, radio.
**Files.** `art/furniture/**` (their own files), `src/data/specs/furniture/**` (their own files).
**Check.** Preview sheet and pictures in the game. All moving parts move about the right point. Budgets.

#### B03 The room and the shopfront
Level 4 · after: A03, A05 · **done** (rooms about 47,000 and front under 30,000 triangles, 8 draw calls from the door, no seams; lettering at run time as `ctx.view.writing`, department signs, marks of earlier years, wallpaper, opening-day photograph, two light switches with thing, verb and lever; lamps count fully where daylight is weak. Window bars glow when seen from the street: A03b)
**Goal.** The shop as a place with a past: floor, walls, ceiling, skirting, beams, door with bell and sign, window with lettering and reveal, back room, wires, radiator, hooks, marks where shelves once stood.
**Files.** `art/building/**`, `src/render/building/**`.
**Check.** Pictures from the door, the counter and the back room at four hours. An empty room must already look inviting.

#### B20 What Dot left behind
Level 4 · after: B03 · **done** (shelf, twine, telephone, chart, marks on the door frame, shoes by the stairs, bunting; 11,000 triangles, one draw call. A stranger named seven things about Dot from five pictures. Left for B17: from three metres the twine breaks up into dots)
**Goal.** Things somebody used, loved and forgot, so that the rooms stop being tidy: a high shelf with tins of four decades, the crate and the pencil marks of your childhood, telephone, twine, plants, umbrellas, barometer, framed things; in the back room the first sign of the shop, a corner for tea, ledgers. Added when the first pictures of the furnished shop showed bare upper walls.
**Files.** `art/building/keepsakes/**`, `src/render/building/keepsakes.ts`.
**Check.** Pictures with and without at three hours; a stranger names five things about Dot. 25,000 triangles, 2 draw calls.

#### B04 The street through the glass
Level 4 · after: A03, A05 · **done** (15 draw calls for all passes, 8 for the eye, almost 60,000 triangles; still open: no sound for the bus stop, the plain side wall of the corner house)
**Goal.** What one sees through the window and on the doorstep: pavement, cobbles, five dark fronts across the street, lamps, wires, a slice of harbour, sky; day, dusk and night.
**Files.** `art/street/**`, `src/render/street/**`.
**Check.** View from inside at four hours and from the pavement back to the shop at dusk. Budget: 60,000 triangles, 12 draw calls.

#### B05 Six people
Level 4 · after: A06, A07 · **done** (four regulars and ten strangers, each with a wardrobe, belongings and a face with two different halves; brows that say what the words say; children who hop, a stick that stands where it was set. At most 7,000 triangles near and 2,300 far. For a second pass: on the top board small people miss a thing by 15 to 35 cm; fingertips through the cape)
**Goal.** Greet Halloran, Edda Lind, Edgar Fenwick, Ivo Brandt, a school child and a commuter: finished heads, hair, clothes, signature items, walk styles.
**Files.** `art/people/cast/**` (their own files), `src/data/cast/**` (their own files).
**Check.** Portraits at 1.5 m, line-up at 8 m told apart by an agent from silhouettes, strips of each walk.

#### B06 Hands
Level 4 · after: A05, A08 · **done** (B08 takes over `hands.ts` and `work/till.ts` for two-handed scanning; still to be judged: evening light, lowest shelf)
**Goal.** The player's arms and hands: model, finger skeleton, poses and moves for carrying, pouring, scanning, coins, lever, tag, broom handle, glasses; they lag, settle and react.
**Files.** `art/hands/**`, `src/render/hands/**`, `src/stages/hands.ts`.
**Check.** Strips of every action from the player's eye. Fingers touch what they hold. No clipping at any field of view from 50 to 80.

#### B07 Stocking
Level 4 · after: A04, A08, A10 · **done** (1526 tests; by real mouse and keyboard: an empty wall shelf from ten cartons, 120 units, in 27 s, tea from the floor to eye level in 1.0 s; 5,000 random clicks lose and double nothing; dust and scraps for everybody in `src/render/fx`, architecture 7.16; for B18: in a quick row of notches the hand touches the last digit of the price)
**Goal.** The first pleasure: take a carton, open it, pour, watch rows fill with rising ticks, sweep back, face up, wheel the price, stamp the carton flat.
**Files.** `src/game/stock/**`, `src/render/fx/{pour,dust,cardboard}*`, `src/audio/map/stock.ts`.
**Check.** With real events: fill an empty wall shelf from cartons in under 40 s of game input. Strips and event log: something moves and sounds in the same frame as every press. Nothing can be lost or doubled by fast clicking.

#### B08 Checkout
Level 5 · after: A07, A13, B02, B06 · **done** (2134 tests; twenty customers by real mouse and keyboard with mistakes, cards and weighings, every step heard; a hundred in a row without anything growing; seven things in 8 to 12 s; all fourteen people pay in cash and by card without a jump; architecture 7.20. Waiting for others: the stamps on the friend's card are invented until households keep them (D01); nothing is loose yet, so the scale only shows with `__sc.sellLoose` (F02). For B18: the third note of a fan touches a fingertip; at the lever of the card machine the customer's hand comes within 2 to 4 cm of mine; the goods of the smallest child slide 40 cm to the belt, and its head twitches by 3 cm once)
**Goal.** The rhythm game nobody notices (`design.md` 6): belt, scanning by click and sweep, scale, bag, drawer, coins and notes, change, imprinter, signature, goodbye, stamp; camera, hands, goods, customer, sounds and song in one flow.
**Files.** `src/game/till/**`, `src/ui/till/**`, `src/audio/map/till.ts`.
**Check.** 20 customers in a row by real events, cash and card, with mistakes; 8 to 12 s for seven items; strips; every state can be left and entered again; a hundred checkouts without a leak.

#### B09 Opera glasses
Level 4 · after: A08, A09, A12 · **done** (raised in a quarter of a second through a moment of black; lamps along every shelf that is looked at, worn floor, beams; a ticket with numbers, the reason and the one change that helps most, which a test follows and proves; borrowed eyes. Three draw calls, nothing left behind when they are down)
**Goal.** Seeing what others see: the world fades, gaze lines, glowing shelf edges, floor paths, *seen, picked up, bought*; borrowed eyes; zoom; beautiful and readable.
**Files.** `src/render/overlay/**`, `src/game/glasses/**`, `src/ui/glasses/**`, `src/audio/map/glasses.ts`.
**Check.** Pictures and strips. What they show equals the numbers of the simulation (test). A stranger explains from three pictures alone which shelf is ignored and why.

#### B10 Start, evening and the day sheet
Level 3 · after: A09, A12, A16 · **done** (title over the living street, first morning with Dot's note, dusk, day sheet with *Small Changes*, order paper, lamps out one by one, night, next morning; three days with the books compared in Node, one by keyboard in the browser. Mornings have no music yet. When B05 is in: `node tools/start-picture.mjs`)
**Goal.** A frame around the slice: start screen, morning, sign on the door, closing time, day sheet printed line by line with *Small Changes*, bed, next morning.
**Files.** `src/ui/screens/{start,daysheet}*`, `src/game/day/**`, `src/sim/systems/changes.ts`, `src/audio/map/day.ts`.
**Check.** Three days in a row by real events. The sheet's numbers equal the books. A moved product appears with correct before and after.

#### B11 Remarks and voices
Level 3 · after: A07, A12, A14 · **done** (315 lines by cause, kind, hour and person; eight voices made at run time, nine sounds without words; greeting with E. At most three slips, none over a face or the crosshair in a crowd of twenty; 95 to 320 Hz, −26 to −22 LUFS. Nobody has listened yet. Brows that go with the voice come with B05)
**Goal.** People one hears and reads: paper slips at the speaker, at most three, voices from syllables, mouths and brows that go with them, first 150 remarks.
**Files.** `src/ui/remarks/**`, `src/audio/voice/**`, `art/sound/voices/**`, `src/data/text/remarks.ts`.
**Check.** Slips never cover the crosshair or each other; six voices are told apart by their measured pitch and formants; every remark fits its cause.

#### B12 Sounds of the slice
Level 3 · after: A14 · **done** (`tools/ears.mjs` judges a whole day: nothing of ours in silence, nothing by nobody, no take twice in a row; `tools/balance.mjs` measures twelve places, coins stand 12 dB and more above a full shop and 31 above the songs; ten things to listen for in `art/sound/README.md`; nobody has heard any of it. Our own steps stand only 1 to 5 dB above the crowd)
**Goal.** A room one could describe with closed eyes: every action of the slice with variants, room tone, street, sea, door, till, cardboard, tins, glass, paper.
**Files.** `art/sound/**` (their own files), `src/audio/map/{room,street,hands}.ts`.
**Check.** No audible event without a sound; spectrograms and loudness; no variant repeats twice in a row.

#### B13 Music workshop and three pieces
Level 4 · after: A14 · **done** (909 tests; a day with the radio off for two hours, a broken file and a minute at noon measured; the title page must call `ctx.music.page('title')`: C01; one song for the day until C17)
**Goal.** Instruments, players and a room in Python: plucked, struck, blown and electric sounds that hold up alone, timing and dynamics of people, mixing. *Small Change*, *Low Tide Bossa*, *Cash Up*, with chord tracks.
**Files.** `art/music/**`, `public/audio/music/**`, `src/audio/{music,radio}.ts`.
**Check.** Seamless loops, loudness, spectra next to real recordings' typical balance, no masking of the till; score review by an agent that reads the notes; the till's notes fit the chords.

#### B14 Look A: Enamel
Level 4 · after: B01, B02, B03, B04, B05, B20 · **done, and chosen** (low northern sun, windows that are reflected by formula, light that goes into skin, film; no textures. A third dearer than the plain look: B17)

#### B15 Look B: Print
Level 4 · after: as B14 · **done** (best labels, best title picture, weak on faces by day; its shade inks, pools of light and sky go into B17)

#### B16 Look C: Model town
Level 4 · after: as B14 · **done** (best cloth, foil and faces, light too dull; its cloth, metal, brush marks and matt skin go into B17)
**Goal (each).** The slice in this treatment (`style.md` 1.7) as far as it can be taken: shading, light, texture, line, grading, faces, movement style. Same rooms, goods and people.
**Files (each).** `src/render/look/{enamel,print,model}/**`, `art/textures/{enamel,print,model}/**`.
**Check (each).** The same eight pictures and three strips from each; measured cost. The lead compares by the criteria in `style.md` 1.7, decides, and writes the decision there.

#### B17 The chosen look
Level 4 · after: B14 to B16 · **done** (light that tells the hour, violet shade, lamps with an edge, one shader for high and medium and a cheap one for low, ten rules for everybody who makes things in `style.md` 1.7; 1 to 14 % dearer than the plain look on high, cheaper on low. Bright light is squeezed before the samples of a pixel are averaged, so sunlit edges in the street are smooth. Left: basket wires, shelf posts, price rails and the family photographs still crawl a little when one walks, 20 to 30 % more than under the plain light, because they are thinner than two pixels; plum jam and dark chocolate have 0.94 to 0.98 of their contrast in full sun)
**Goal.** One look out of three: Enamel with eight things from the others (`style.md` 1.7), its own faults repaired, the hours of the day tuned, at most 15 % dearer than the plain look. Rules for everybody who makes things. The contest and its switches are gone.
**Files.** `src/render/look/**`, `src/render/material/**`, `src/render/light/**`, `src/render/street/{things,loose,windows}.ts`, `art/textures/**`, `tests/render/**`.
**Check.** The eight views at five hours and twelve random ones, before and after; labels measured in every light; fourteen faces; strips without flicker; cost.

#### B21 The things of the slice, once more
Level 4 · after: B01 to B05, B08, B20 · beside: B17 · **done** (forty-one springs behind the counter with a nail for the next one, a back room with a window, a yard with walls and a bicycle, shelves without scars, a corner house with the shop sign of 1935, two kinds of boarded shops; hair, collars, sleeves and mouths. Left: the rain cape flares when an arm goes up, card and empty tags, inside of a carton, storage rack, the wall right behind the counter, the cinema in constant shade)
**Goal.** Every single thing in the first shop at the level of the best: materials, lids, cloth, hair, walls and floor with a history, a window for the back room, a real yard behind its door.
**Files.** `art/**` without textures, sound and music; `src/label/**`; `src/data/specs/{materials,rooms,street}.json`; `src/render/{building,street}/**` without the lamps.
**Check.** A list of everything with marks before and after; milestone picture set; nothing below 4 of 5; budgets.

#### B18 Feel
Level 4 · after: B07 to B13; beside: B17, B21, A20 (until they are in, their files are theirs) · **done** (every press is answered in the first picture, a refusal moves, says why and makes its sound; one button uses what is in the hands; kinder aim; the sign is turned by hand and closing is held; the way to bed begins at the latch; the title waits until it knows the shops; Dot says where to stand for the first customer. Table of forty actions before and after, strips of five. Left: the walk is 12 of the 15 seconds of a tenth carton (C05), the third note of a fan touches a fingertip, the wrist with a carton at eye level)
**Goal.** One pair of hands goes over the whole slice: timing, easing, camera, weight, sound offsets, first minute, transitions, until every action answers and nothing feels stiff.
**Files.** Any file of the slice; no other task runs on them meanwhile.
**Check.** Before and after strips of twelve actions; latency from press to first change is one frame for all of them.

#### B22 Dot's piano
Level 4 · after: B13; beside: B17, B18 · **done** (three pieces and a second performance of one; she is heard in the shop at −31 LUFS, at the foot of the stairs at −28 and in the street at −30, where sea and street step back while she plays; a week of mornings and twenty moments of turning the sign tested. Judged by measurement: nobody has heard it yet. The page grew by 4.2 MB, none of it before the first picture. `ctx.music.upstairs(false)` stops her in the middle of a bar)
**Goal.** The mornings have been without music. Dot plays upstairs, on an old upright, heard through the ceiling, until the sign is turned: *Small Change* her way on the first morning, *Before Opening*, *The Crate on Saturday*. Three recordings of her own, a place in the flat, a programme for the mornings.
**Files.** `art/music/pieces/**`, `public/audio/music/**`, `src/data/songs.ts`, `src/audio/{music,radio,speaker,space,offline}.ts`, `tools/music.mjs`, `tests/audio/music.test.ts`.
**Check.** As B13; a minute of morning measured at five places; a week of mornings; the sign turned at twenty moments.

#### B23 People from near
Level 4 · after: B05, B17, B21; beside: B18 · **done** in two passes. First: the cape is an oilskin with sleeves and a hood; lids of skin with a crease and lashes that cover the ball; blood in the colour of each skin; dark irises except Lind's; curls are rolls; everybody touches the top and the lowest board within 2 cm, except the smallest child, who hops and may miss the top one by 10 cm. Second: no bright chip under a lowered nose, a lid at 21 h is at most 1.2 times as bright as the skin around it, no dotted lines along collars and lapels (bright dots in a picture of somebody walking past: 812, now 192). Left: single glints on spectacles, a coarse weave in coats, a faint light under the eyes of children in the evening, printed scarves flicker a little
**Goal.** What the lead has seen from one metre under the final light, repaired: the rain cape that swells and lets a hand through, salmon lids through which the light of the eye shines, one red for the blood of every skin, light irises in dark faces, curls like carved wood, hands that end short of the top board. Then every look with less than four of five marks at the counter, at the shelf, in the queue and in the door.
**Files.** `art/people/**`, `public/packs/people.wasm`, `src/data/specs/people/**`, `src/render/people/**`, `src/render/look/skin.ts`, `tests/people/**`.
**Check.** A test over all clips and all looks for cloth, hands and lids; sheets of fourteen faces at three hours, ahead, down and closed; strips of high and low reaches; cost.

#### B24 Settings, keys and sounds in words
Level 3 · after: B18; beside: B19, B23 · **done** (taken out of C01, because whoever buys a game looks there first). Left: full screen has no test; captions at the till were seen at 1280×720 only; the switch for colour marks comes with the first thing that needs it (heat on the floor, wires of the plan).
**Goal.** One page with settings from the title and behind Escape: picture, sound, mouse, keys, comfort, each acting at once. The keys that nobody finds beside the buttons of the pause. Sounds in words on the screen, which the switch has promised without keeping it. Nothing on the page that has no effect.
**Files.** `src/ui/screens/{start,settings,keys}*`, `src/ui/captions/**`, `src/settings.ts`, `src/game/input/actions.ts`, `src/data/text/{start,settings}.ts`, `tests/ui/settings*`, `tests/core/settings*`.
**Check.** By mouse only and by keyboard only in four places; a test that every setting has a listener and every key shown does something; a reload with and without `localStorage`; pictures at two sizes and two text sizes.

#### B25 Quiet hours
Level 3 · after: B24 · **done**: the bell at most 7.4 s after the sign (it was 22 to 36), the longest look at an empty shop 30 s, 29 on the first three days (it was 98), over twelve seeds and three characters; takings as before, but the careless player's go up and down by 10 % from one set of seeds to the next. Left: who always has full hands never gets the note about the glasses; the careless one of seed 1 is broke on day 14 instead of 21 (C18 has the way back); a stand for goods under the window would cut the board of the cat (B29)
**Goal.** Nothing to do is short, good for something, and one knows when the last guest has gone: somebody waits when the sign is turned, no dead quarter of an hour on the first days, the opera glasses are found in the first quiet moment, the last guest is announced. From B19: "BORED/sigh"; measured with bots, the shop stands empty for 40 % of the first two days.
**Files.** `src/sim/systems/arrivals.ts`, `arrivals` in `src/data/minds.ts`, `src/sim/mind/outside.ts`, `src/game/day/guide.ts`, `src/data/text/dot.slice.ts`, `src/render/overlay/held.ts`, `src/game/glasses/**`, `tools/bots/week.ts`.
**Check.** Limits for empty stretches over twelve seeds and three characters, takings within three per cent, the guide in every order, pictures.

#### B26 Across the counter
Level 4 · after: B23; what the whole report of B19 adds is sent after it · **done** 25 December 2026 (whoever pays looks 24° down at most instead of 52°, and an arm hides a hundredth of the face instead of two thirds; a bag of three goods shows them; the basket hangs outside of the coat; words stand beside a thing, at every size of text; a sun says what it is for in two words, "Neat change", "Long wait"; the till stands on the counter. Left: the basket of small children still brushes their coat, and a stack of baskets more than 1.2 m off the way is not reached by a hand)
**Goal.** Whoever pays is somebody one looks in the face: no bow down to the bell, no arm before a mouth; words beside things and not on them; what is in the bag can be seen in it; baskets have a place; the suns on the card say what they are for.
**Files.** `src/render/people/{hands,gaze,attention,contents}.ts`, `src/game/till/{seat,looks,friend,bags,basket,returns,farewell}.ts`, `src/ui/{world,till}/**`, places in `counters.json`.
**Check.** Angles of heads and covered part of faces as a test for all looks and steps; strips of five people; the prompt on eight things at two text sizes.

#### B27 Nobody twice
Level 4 · after: B23; beside B26 with the tests of `tests/people` divided · **done** 25 December 2026 (the first part of C13: twelve more strangers, twenty-two in all, each with three or four rows of wardrobe; a face is remembered in the simulation, so that nobody comes who looks like one of the last four guests, and the same recipe is always dressed otherwise; the pack is 2.64 MB. Of twenty pairs shown at 6 m and across the counter the lead told all twenty apart. With twenty-two recipes a day of 46 guests still sees 24 of them twice, hours apart: C13 and C13b bring forty more)
**Goal.** Twelve more strangers, more to vary in all of them, and a memory for faces: whoever comes looks like nobody who was just here.
**Files.** `art/people/**`, `src/data/specs/people/*`, `src/render/people/looks.ts`, `tests/people/looks*`, `tests/art/people*`.
**Check.** Sheets at 6 m and 0.95 m, strips, a week of bots without a face that came four guests before, another agent tells twenty pairs apart.

#### B19 The first critic
Level 4 · after: B18, A17; beside: B23 (the faults of the people are known, and are left out of the count) · **done**: "Not recommended yet. I would play about three hours", look and feel 8, clarity for new players 4; nothing broke. Six serious findings, each with its task: `reviews.md`
**Goal and check.** See *Closing a milestone*, step 5, and `briefs/critic.md`. What is serious becomes tasks `B25`, `B26`, … with files that do not overlap.

#### B28 What one puts right is right
Level 4 · after: A12, B05 · **done**: of those who want a thing find it in the first shop on the floor 1 %, at the knees 20 (in the slice 22), at the hips 79 (78), at eye level 91 (92; it was one in four), on top 41 (43), in the dark corner 31 (40), a single packet 15 (12). Layout ×2.1 in the lab; bots ×1.46 before, ×1.70 now. Takings of days 6, 13 and 20: careless ƒ38, 74, 69; average ƒ121, 227, 236; expert ƒ174, 269, 270. The last one has gone 51 s after closing at worst, nobody at the counter for 15 to 19 s of them. Left: the careless one is broke in 4 of 12 games (it was 7) and always warned; everything is bought by day 12 to 14, then 3 to 5 days without news (both C18); the limit for closing has no margin; prams once wedged in a Sunday line (B32); the sheet has to be scrolled at 1280×720 (B31); two tests depend on how busy the machine is (B33)
**Goal.** People look along a shelf to the end; what stands well is found by those who want it; the day sheet says in three words why something was missed, and never contradicts itself; glasses, people and sheet use the same words. **Files.** `src/sim/mind`, `src/sim/look`, `src/sim/systems/{minds,attention}.ts`, `src/data/attention.ts`, the day sheet, `tools/lab-attention.mjs`, `tools/bots/{characters,places,keeper,layout}.ts`, their tests.
**Check.** Of those who want a thing find it at the bottom at most 5 %, at knees 15 to 35, hips 60 to 80, eyes at least 85, top 30 to 50, in the first shop with twelve seeds. Layout factor 1.6 to 2.2. Bots over 21 days before and after. Thirteen sheets read for contradictions.

#### B29 The cat on the sill
Level 4 · after: B25 · **done** 25 December 2026 (a black and white cat with a skeleton of its own, a pack of 150 KB and a mind: it sits, washes, stretches, curls up, comes and goes, looks at whoever taps on the glass, first with an ear and then with the head, purrs under a hand and has had enough after a while. Left: its black is very dark in the evening)
**Goal.** An animal that is finished like the people and lives: breathes, watches, washes itself, jumps, sleeps, and may be stroked. **Files.** `art/cat/**`, `src/render/street/cat.ts`, `src/game/verbs/cat.ts`, the cat's lines in `things.ts`, `street.ts`, `street.json` and the sounds of the street.
**Check.** Beside a person and under the player's hand it comes from the same workshop; six poses at three hours from 0.6 m and 3 m; strips of jump, washing and stroking; no paw in the frame in any pose.

#### B31 Any window
Level 3 · after: B26, B28; beside: B32 to B34 · **done** 25 December 2026 (the eye opens at least 72° across and at most 84° high, `src/shared/field.ts`; the seat at the counter keeps bag, drawer and face in the picture from 400×225 to 3840×2160; every page is whole in nine windows, in most of them at 150 % type as well; the title offers full screen; `tools/windows.mjs` draws everything in every window and names what is cut off or covered. Left: long evenings scroll at 420×720 and 800×500)
**Goal.** From a panel like a postcard to a wide monitor every page is whole and one sees all one needs; the title offers full screen. **Files.** `src/ui/**`, `src/render/camera.ts`, `src/game/camera/lend.ts`, the angle in `src/game/{module,glasses/glasses,till/seat,day/places}.ts`.
**Check.** One sheet of pictures per size, eight sizes, text at 100 and 150 %; ray and picture agree for twelve shapes of window; one day with real mouse and keyboard at 750×800.

#### B32 Room for two
Level 4 · after: B26, B27, B28; beside: B31, B33, B34 · **done** 25 December 2026 (from B19: "twin old men stand INSIDE each other". Of the time in which two are near each other they were deeper than 2 cm in each other for 28.0 %, now 5.4: bodies 10.1 and 0.9, arms and legs 10.9 and 1.4, baskets, bags and sticks 25.4 and 4.5; with other seeds, played by the lead, bodies 0.35 with an average keeper. Three things do it: elbow room at shelves and in line (`nav/mover.ts`), a soft step aside in the picture (`src/render/people/apart.ts`), and people who keep 0.46 m from the eye of the player. `tools/lab-room.mjs` measures it. Left: bodies more than 4 cm in each other for longer than 0.3 s 96 times in 72 days (1478 before), nearly all in the shops of the careless one; who waits longer than 5 s does so 0.64 times an hour (0.36 before); the net had to help in 4 of 112 games; the careless one takes 3.2 ± 3.8 % less over 64 seeds; one expert once sold out from day 14, on an earlier version, and nobody knows why)
**Goal.** Nobody stands in anybody: at a shelf one takes the next place or waits a step behind, in a narrow aisle shoulders, elbows and baskets make room. **Files.** `src/sim/nav/**`, `isTaken` in `src/sim/mind/buy.ts`, `src/render/people/{apart,crowd,actor,pose,strides,carry,belongings}.ts`, their tests.
**Check.** Real figures in Node over days of the bots: nothing deeper than 4 cm for longer than 0.3 s; no new jams; takings within three per cent; strips.

#### B33 What is left of the first review
Level 3 · after: B19, B28; beside: B26, B27, B29, B31, B32, B34 · **done** 25 December 2026 (the door stays wedged open while cartons are carried in, so eleven of them ring the bell once instead of twenty-three times; one click at the kerb folds the carton in the hands and leaves it there with all others; cardboard under the arm keeps out of the picture; the sign can be turned while the leaf is open; the hands of the clock move with the light. It was: small things that one touches, each seen by the first critic or left by B08 to B28: flat cardboard under the arm stands in the picture like a plank; at the kerb it cannot be left with an empty carton in the hands; eleven cartons ring the bell twenty-two times; the plate with the clock stands still while the sun goes down)
**Goal.** All of them. **Files.** `src/render/goods/{cards,pace,plain}.ts`, `src/game/verbs/cartons.ts`, `src/game/carry/**`, `src/game/{door,prompt}.ts`, `readClock` in `src/ui/module.tsx`, `src/ui/captions/lines.ts`, their tests.
**Check.** Strips and pictures before and after; a morning with eleven cartons in seconds and rings; a day with real mouse and keyboard; the lead walks about with eight flat cartons and a full one.

#### B34 What lies ahead
Level 3 · after: B19, B25, B28; beside: B26, B27, B29, B31 to B33 · **done** 25 December 2026 (the day sheet ends with "Ahead": new goods of the next days, the rent, and whether the till will do for it; the whole evening stands on the screen at once, 126 of 126 at 1280×720 and 750×800, 121 at 1024×600; a coupon falls through the flap of the door on the morning on which a line is new, lies on the mat and goes with the hand to the clipboard; on the second morning Dot writes about the rent, once about where the money is, and in the first week about the first goods that are gone, with the key of the clipboard; every remark of hers is about something on the sheet. Nobody has heard the flap yet)
**Goal.** The evening ends with what comes: the rent and whether the till will do, new goods from tomorrow. In the morning they lie on the mat as post. Dot says only what is true. The day sheet is seen whole. **Files.** `src/ui/screens/daysheet*`, `src/data/text/{daysheet,dot.slice}.ts`, `src/game/day/{guide,post}.ts`, `src/game/verbs/post.ts`, the coupons in `src/ui/screens/order*`, a model and a sound for the post.
**Check.** Sheets of six evenings at three sizes; strip of the fourth morning; foot of the sheet and post against forecast and lines for 21 days of three bots.

#### B35 The way in
Level 4 · after: B31, B33; beside: B32, B30 · **doing** since 25 December 2026 (measured with the built page on a line of 20 Mbit/s: a still picture after 0.9 s, the first word after 12 s, then the page stands still for 5 to 9 s while the graphics card makes its programs one after the other)
**Goal.** From the link to the first morning something answers all the time: name and buttons at once, files early and side by side, programs of the graphics card in the background, nothing that makes the picture stop when it happens for the first time. **Files.** `index.html`, the start in `src/{main,app}.ts`, `src/render/{engine,view,quality,pack}.ts`, which programs `src/render/material/**` has, `src/ui/screens/start.*`, `tools/arrive.mjs`.
**Check.** `tools/arrive.mjs` with four lines and with a card whose driver is slow, before and after; no question that has to wait, no stop over 100 ms, no program that comes later in a played day; the same pictures as before.

#### B30 The second critic
Level 4 · after: B23, B25 to B29, B31 to B34 and everything else that came out of B19 · **todo**
**Goal and check.** As B19, by a new agent that knows neither the game nor the first review. If this one finds something serious too, it is repaired and a third one comes.

---

# Milestone 2: the first week

*Ends with:* days 1 to 7 as a real beginning, except the people of milestone 3.

*Order* (so that nobody works on the same files): first C02, C04, C05, C06, C13, C17; then C01, C03, C07, C09 (after C04), C10, C11, C12, C13b (after C13); then C08 (after C06 and C07), C14 (after C02), C15 (after C01 to C05, C09, C14); then C16, C18, C19. The state of the world changes in C03, C04, C09, C10, C11 and C15: each of them adds its fields to the same step of `STATE_VERSION`, which counts once per published build (architecture 10.1).

#### C01 Title, shops, settings, pause
Level 3 · after: B19 · **todo**
**Goal.** Title over the living shop at dusk, five shops with pictures and their own settings (difficulty, length of the day), credits. Settings, keys and pause are finished since B24.
**Files.** `src/ui/screens/{title,shops,settings,pause,credits}*`, `src/settings.ts`.
**Check.** By keyboard and by mouse; every setting has its effect at once and survives a reload.

#### C02 The Curlew: orders, prices, money
Level 4 · after: B19 · **todo**
**Goal.** The store computer as a machine one likes to use: boot, tabs, keyboard; order page with stock, sales and tomorrow; price page; money page.
**Files.** `src/ui/curlew/**`, `art/furniture/storage/desk_curlew.py`.
**Check.** A typical day-seven order in under 60 s by real events. All numbers equal the books.

#### C03 Clipboard, goals, HUD
Level 3 · after: B19 · **todo**
**Goal.** Tab: goals, warnings, quick order, notes, while walking. HUD that fades. Goal system from data.
**Files.** `src/ui/{clipboard,hud}/**`, `src/sim/systems/goals.ts`, `src/data/goals.ts`.
**Check.** Goals complete exactly when they should, also after loading. HUD is quiet for ten idle seconds.

#### C04 Week, rent and power
Level 3 · after: B19 · **todo**
**Goal.** Weekdays with their character, Sunday hours, rent, electricity by appliance, week sheet.
**Files.** `src/sim/systems/{week,bills}.ts`, `src/ui/screens/weeksheet*`.
**Check.** Three simulated weeks: books balance, warnings come by Thursday.

#### C05 Cartons in the world
Level 4 · after: B19 · **todo**
**Goal.** Deliveries on the pavement, carrying, stacking, throwing and tumbling with physics, racks, hand truck, cardboard cage, wet cartons, Cousin Bram's van.
**Files.** `src/game/{cartons,truck}/**`, `src/render/fx/carton*`, `art/street/van.py`, `art/furniture/storage/**` (their own files).
**Check.** Strips of throws and stacks; a hundred cartons at rest cost nothing; nothing falls out of the world; saves keep poses.

#### C06 All 180 products as data
Level 1 · after: B19 · **todo**
**Goal.** Every product of `content.md` E with brand, group, tier, size, shape, carton size, cost, fair price, shelf life, storage, unlock, label text.
**Files.** `src/data/products/**`, `src/data/lines.ts`.
**Check.** Validation passes; counts equal the content list; margins 28 to 35 %; prices are multiples of 5 and rise with quality tier.

#### C07 All package shapes
Level 3 · after: B19 · **todo**
**Goal.** The remaining shapes of the 26, near and far, with label mapping.
**Files.** `art/goods/**` (their own files), `src/data/specs/packages.json`.
**Check.** Preview sheet, budgets, test label undistorted on each.

#### C08 Labels I: groceries and dairy
Level 3 · after: C06, C07 · **todo**
**Goal.** 38 labels and their brands.
**Files.** `src/label/{brands,products}/**` (their own files).
**Check.** Rows of eight at 2 m; two brands never look related; spelling.

#### C09 Dairy
Level 3 · after: C04 · **todo**
**Goal.** Fridges that hum and glow, batches with dates, sticker gun, waste, the way cold goods must not stand around.
**Files.** `src/sim/systems/fresh.ts`, `src/game/tools/sticker*`, `art/furniture/cold/**` (their own files), `src/audio/map/cold.ts`.
**Check.** A batch lives, gets its sticker, sells or spoils exactly by the rules; pictures of a full fridge.

#### C10 Cleaning
Level 4 · after: B19 · **todo**
**Goal.** Footprints that show real paths, spills, dust; broom, mop, cloth in strokes; dull windows after salt; people who react.
**Files.** `src/sim/systems/dirt.ts`, `src/render/fx/dirt*`, `src/game/tools/{broom,mop,cloth}*`, `src/audio/map/clean.ts`, `art/hands/tools/**`.
**Check.** Strips of strokes; a floor cleaned by real events; a dirty shop measurably costs patience.

#### C11 Weather I
Level 4 · after: B19 · **todo**
**Goal.** Sun, cloud and rain in sky, light, street, windows, sound, umbrellas and demand; forecast.
**Files.** `src/sim/systems/weather.ts`, `src/render/weather/**`, `src/audio/map/weather.ts`.
**Check.** Pictures and strips of each and of the change between them; demand shifts as in the data.

#### C12 Street life
Level 4 · after: B19 · **todo**
**Goal.** Pedestrians with errands who look through the window with the same eyes and decide; the twelve kinds; arrival waves by hour and weekday.
**Files.** `src/sim/systems/{street,arrivals}.ts`, `src/data/kinds.ts`, `src/data/text/kinds.ts`.
**Check.** A better window measurably brings more people in, and other people. Targets of `design.md` 9 for week one.

#### C13 Dock hands, clerks, tourists, anglers
Level 4 · after: B27 · **todo** (was: wardrobe for passers-by. B27 has shown that recipes with an outline of their own and a small wardrobe beat a generator that mixes parts)
**Goal.** Five strangers of each of these four kinds of C12, as good as the twenty-two of B27, and rows of the wardrobe that belong to the weather, for everybody.
**Files.** `art/people/**`, `src/data/specs/people/**`, `src/data/strangers.ts`, `src/render/people/looks.ts`.
**Check.** Line-ups by day and evening, a crowd of forty at 3 and 8 m, strips of walk, reach and crouch without a tear; the lead tells twenty pairs apart.

#### C13b Bargain hunters, gourmets, backpackers, magpies
Level 4 · after: C13 · **todo**
**Goal.** Five of each, in the same way; sixty strangers in all. Whoever cannot come in the first days lies in a second pack.
**Files.** As C13. **Check.** As C13; the kind is told from a picture without words in ten of twelve cases; bots on days 20 and 40.

#### C14 Building mode I
Level 4 · after: C02 · **todo**
**Goal.** Place, turn, move with goods on it, sell, undo; ghost with reasons; catalogue; who will see this shelf.
**Files.** `src/game/build/**`, `src/ui/build/**`, `src/audio/map/build.ts`.
**Check.** By real events: refit the shop in five minutes. No layout can block the door or trap a person.

#### C15 Dot and the first seven days
Level 4 · after: C01 to C05, C09, C14 · **todo**
**Goal.** `design.md` 13 as a played beginning: key, light, dust sheets, notes, broom on the ceiling, first customer, opera glasses, fridge, payday, rent, café lamp. Headlines from data.
**Files.** `src/sim/systems/{story,notes}.ts`, `src/data/story/week1.ts`, `src/data/text/dot.ts`, `src/game/intro/**`, `art/furniture/story/**`.
**Check.** First sale within five minutes, glasses within twenty, by a script that plays like a beginner; no note over 12 words; everything can be done in the wrong order.

#### C16 Sounds of the week
Level 2 · after: C05, C09 to C15 · **todo**
**Files.** `art/sound/**`, `src/audio/map/**` (their own files). **Check.** Coverage and loudness.

#### C17 Three pieces of music
Level 3 · after: B13 · **todo**
**Goal.** *Terrazzo, The Clerk's Shuffle, Orange Lamps.* **Files.** `art/music/pieces/**`. **Check.** As B13.

#### C18 Play and balance
Level 3 · after: all above · **todo**
**Goal.** Days 1 to 7 by real events; bots over two weeks; tuning.
**Files.** `tools/**`, `src/data/economy.ts`. **Check.** Targets of `design.md` 9; report in `reviews.md`.

#### C19 Critic
Level 4 · after: C18 · **todo**

---

# Milestone 3: the regulars

*Ends with:* a town of 48 people who remember, and the first helpers.

#### D01 The town
Level 5 · after: C19 · **todo**
**Goal.** Big idea two as a simulation: 30 households with pantries, habits, budgets, memory of places and service, trust, stamps, choice between us and Bulkhead, talk between neighbours.
**Files.** `src/sim/systems/{town,regulars}.ts`, `src/data/{households,habits}.ts`, `tests/sim/town*`.
**Check.** Eight simulated weeks with a good, a careless and an absent shop: visits, trust and stamps move as designed; everyone eats; a moved product is searched once and learned.

#### D02 Wardrobe and heads for the cast
Level 4 · after: C13b · **todo**
**Goal.** The remaining parts the 48 need: head shapes, ages, beards, hats, uniforms, knitwear, wheelchair, sticks, signature items.
**Files.** `art/people/{heads,wardrobe,items}/**`.
**Check.** Part sheets; every part on three bodies in motion.

#### D03, D04, D05 The cast I, II, III
Level 4 each · after: D02 · **todo**
**Goal.** 14 or 15 people each: recipe, portrait, walk, signature, as in `cast.md`; Cousin Bram.
**Files.** `art/people/cast/**`, `src/data/cast/**` (their own files).
**Check.** Portrait sheet, silhouettes told apart at 8 m, strips.

#### D06 Faces and gestures
Level 4 · after: C13 · **todo**
**Goal.** Expressions, talk, laughter, doubt, delight, cold, heat, waiting; clips for staff and for neighbours who chat.
**Files.** `art/people/clips/**`, `src/render/people/{face,gesture}*`.
**Check.** An agent names the mood from pictures without text in at least 9 of 10 cases.

#### D07 Talk
Level 3 · after: C19 · **todo**
**Goal.** Short conversations at the till, on the pavement, by letter; greeting (E); choices that matter now and then; camera with manners.
**Files.** `src/sim/systems/talk.ts`, `src/ui/talk/**`, `src/game/talk/**`.
**Check.** Limits of `style.md` 3 enforced by validation; a queue is never blocked by a story.

#### D08 Cards and corkboard
Level 3 · after: D01 · **todo**
**Goal.** Loyalty cards that fill with what one learns, stamps that come down, strings between people whose stories belong together, map of the town, share of the town, letters.
**Files.** `src/ui/corkboard/**`, `src/game/corkboard/**`.
**Check.** Every note on a card was really observed. Pictures.

#### D09, D10, D11 Forty-eight stories I, II, III
Level 3 each · after: D07 · **todo**
**Goal.** 16 people each: three beats, requests, remarks in their own voice, the threads of `cast.md`.
**Files.** `src/data/story/people/**` (their own files).
**Check.** Read aloud test by a reviewer: who is speaking can be guessed without the name; facts agree across files.

#### D12 Favours, slate, whip-round
Level 3 · after: D01, D07 · **todo**
**Files.** `src/sim/systems/{favours,slate}.ts`, `src/data/favours.ts`, `src/ui/slate/**`.
**Check.** All 48 favours fire once and do what they say; the slate settles on Friday by the rules.

#### D13 Staff
Level 5 · after: D01 · **todo**
**Goal.** People who work: jobs from zones and priorities, real cartons from real racks, tills, cleaning, breaks, tiredness, skill, quirks, wages, days off, Bulkhead's offers.
**Files.** `src/sim/systems/{staff,jobs}.ts`, `src/data/staff.ts`, `tests/sim/staff*`.
**Check.** A shop run by staff alone for a week does what the plan says; no two people do the same job; no one starves a till; skill shows in the numbers.

#### D14 Staff at work
Level 4 · after: D06, D13 · **todo**
**Goal.** One can watch them: fetching, kneeling, pouring, scanning, mopping, leaning, tea.
**Files.** `src/render/people/work/**`, `art/people/clips/work/**`.
**Check.** Strips of each role; hands and tools meet.

#### D15 Staff page, zones and hiring
Level 3 · after: D13, C14 · **todo**
**Files.** `src/ui/staff/**`, `src/game/build/zones*`.
**Check.** By real events: hire, set zones and priorities, praise.

#### D16 Forty-eight voices
Level 3 · after: B11, D07 · **todo**
**Files.** `src/audio/voice/**`, `art/sound/voices/**`. **Check.** Measured difference between any two of a household; loudness.

#### D17 Sounds
Level 2 · after: D07 to D15 · **todo**
**Check.** Coverage and loudness.

#### D18 Play and balance
Level 3 · after: all above · **todo**
**Goal.** Four simulated weeks, two played days, stamps and lamps on schedule. **Files.** `tools/**`, `src/data/economy.ts`.

#### D19 Critic
Level 4 · after: D18 · **todo**

---

# Milestone 4: build and grow

*Ends with:* a shop that can be shaped, enlarged and run at a risk.

#### E01, E02, E03 Furniture I (shelving, display), II (cold, counters, fresh), III (storage, light, signs, charm)
Level 3 each · after: D19 · **todo**
**Goal.** The remaining pieces of the 64, finished, with specs.
**Files.** `art/furniture/<group>/**`, `src/data/specs/furniture/<group>.json`.
**Check.** Preview sheets, pictures in the shop, budgets, moving parts.

#### E04 The plan from above
Level 4 · after: C14 · **todo**
**Goal.** The shop as a drawing: move much at once, see light, looks and paths, zones.
**Files.** `src/ui/plan/**`, `src/render/plan/**`.
**Check.** By real events: swap two aisles in 30 s. The plan and the world never disagree.

#### E05 Walls come down
Level 4 · after: D19 · **todo**
**Goal.** Ten expansions with hammer, dust and evening light; rooms, openings, walk grid and light follow.
**Files.** `src/sim/systems/expansion.ts`, `src/game/hammer/**`, `src/render/fx/{rubble,dustcloud}*`, `src/audio/map/expansion.ts`.
**Check.** All ten in five random orders; strips; no leak of light or people.

#### E06 Ten rooms
Level 4 · after: E05 · **todo**
**Goal.** Each room with a character and a past, as it is found and as it is when restored.
**Files.** `art/building/rooms/**`.
**Check.** Pictures of each, empty and furnished, at two hours.

#### E07 Surfaces and shopfronts
Level 3 · after: D19 · **todo**
**Files.** `art/textures/**`, `src/data/surfaces.ts`, `src/ui/build/surfaces*`, `art/building/fronts/**`.
**Check.** 10 floors, 14 walls, 8 fronts: sheet and pictures.

#### E08 Light as a rule
Level 3 · after: E03 · **todo**
**Goal.** Lamps draw eyes and cost money; dark corners are ignored; preview while building. **Files.** `src/sim/systems/lighting.ts`, `src/game/build/light*`. **Check.** Rule and picture agree at twenty test points.

#### E09 Signs, mirrors, benches, charm
Level 3 · after: E03 · **todo**
**Files.** `src/sim/systems/{guidance,charm}.ts`. **Check.** Searching times fall with signs; patience rises with charm; numbers in the notebook.

#### E10 Pairings, clashes, notebook
Level 4 · after: D19 · **todo**
**Goal.** Sixty discoveries by trying: rules, the moment of discovery, a drawn book with hints that are not a list. **Files.** `src/sim/systems/pairings.ts`, `src/data/pairings.ts`, `src/ui/notebook/**`, `src/label/drawings/**`.
**Check.** An average bot finds 8 to 14 by the end of week three; every group is used; pictures of the book.

#### E11 Price rules
Level 3 · after: C02 · **todo**
**Files.** `src/sim/systems/pricerules.ts`, `src/ui/curlew/prices*`. **Check.** A full price round in under a minute; price image moves arrivals.

#### E12 Risk
Level 3 · after: C04 · **todo**
**Goal.** Loans, forecast, warnings, letter, three ways out, Vane's quiet scene. **Files.** `src/sim/systems/risk.ts`, `src/ui/risk/**`, `src/data/text/bank.ts`. **Check.** A bot that fails is warned at each step and can be saved at each step.

#### E13 Twenty-four upgrades
Level 3 · after: C05, C10, B08 · **todo**
**Files.** `src/sim/systems/upgrades.ts`, `src/data/upgrades.ts`, `src/ui/curlew/upgrades*`, small hooks in the tools. **Check.** Each changes a measured time or a visible thing.

#### E14 The window
Level 3 · after: C12, E01 · **todo**
**Goal.** Plinths, dressing the window, who stops and why. **Files.** `src/sim/systems/window.ts`, `src/game/window/**`. **Check.** Three window styles bring three different crowds.

#### E15 Three pieces of music
Level 3 · after: C17 · **todo**
*Bus at 9.30, Herring in Love, Sixty Buns.* **Check.** As B13.

#### E16 Sounds
Level 2 · after: E04 to E14 · **todo**

#### E17 Play and balance
Level 3 · after: all above · **todo**
**Goal.** Weeks one to four with three bots; layout factor 1.6 to 2.2; no money hole, no idle time.

#### E18 Critic
Level 4 · after: E17 · **todo**

---

# Milestone 5: new departments I

*Ends with:* sweets, produce, drinks, frozen and kiosk, each with its own way of working.

#### F01 Sweets and snacks
Level 3 · after: E18 · **todo**
**Goal.** Till rack, bottom-shelf eyes, groups of three with coins. **Files.** `src/sim/systems/children.ts`, `src/data/dept/sweets.ts`. **Check.** Children buy low, parents pay, till rack earns its place.

#### F02 Produce as objects
Level 4 · after: E18 · **todo**
**Goal.** Sixteen fruits and vegetables, near and far, fresh and tired, in crates and tiers. **Files.** `art/goods/produce/**`, `src/data/specs/goods/produce.json`. **Check.** Pictures at 0.5 and 2 m; one wants to eat them.

#### F03 Produce as work
Level 4 · after: F02 · **todo**
**Goal.** Scale and picture keys, freshness one can see, pavement stand, water spray, market boat. **Files.** `src/sim/systems/produce.ts`, `src/game/{scale,spray}/**`, `src/audio/map/produce.ts`. **Check.** Weighing at the till by real events; freshness curve; strips.

#### F04 Drinks and deposits
Level 3 · after: E18 · **todo**
**Files.** `src/sim/systems/deposits.ts`, `src/game/crates/**`, `src/data/dept/drinks.ts`. **Check.** Bottles sold come back; money and bottles add up.

#### F05 Frozen
Level 3 · after: E18 · **todo**
**Files.** `src/sim/systems/frozen.ts`, `src/data/dept/frozen.ts`, `src/render/fx/frost*`. **Check.** Power cut and thaw by the rules; pictures.

#### F06 Kiosk
Level 3 · after: E18 · **todo**
**Goal.** Papers that sell in the morning and foretell the day after, returns, postcards, stamps. **Files.** `src/sim/systems/kiosk.ts`, `src/data/dept/kiosk.ts`. **Check.** What the paper says comes true.

#### F12 Labels in memory
Level 4 · after: E18, before F07 · **todo** (added on 23 December 2026: A04 measured 217 of 260 MB with 54 products)
**Goal.** 180 products in one shop inside the texture budget: labels compressed in the graphics memory, also those drawn at run time, layers used again. **Files.** `src/render/goods/{labels,layers}.ts`, `src/label/build/**`, `tests/goods/memory*`. **Check.** 360 layers below 260 MB for everything; compressed and uncompressed cannot be told apart at 0.6 m; no frame dropped when a label arrives.

#### F07 Labels II: sweets, drinks, frozen, kiosk
Level 3 · after: C08, F12 · **todo**
**Goal.** The remaining labels of these departments, about 49. **Check.** As C08.

#### F08 Children, prams, wheels
Level 4 · after: D06 · **todo**
**Goal.** Movement and room for people who are not one adult on two feet. **Files.** `art/people/{children,wheels}/**`, `src/render/people/wheels*`. **Check.** Strips; aisles that are too narrow are really too narrow.

#### F09 Sounds
Level 2 · after: F01 to F06 · **todo**

#### F10 Play and balance
Level 3 · after: all above · **todo**

#### F11 Critic
Level 4 · after: F10 · **todo**

---

# Milestone 6: new departments II

*Ends with:* all thirteen departments, all 180 products, recipes, theft.

#### G01 Bakery as objects
Level 4 · after: F11 · **todo**
**Goal.** Ten breads and cakes, raw, risen and baked, trays, oven. **Files.** `art/goods/bakery/**`, `art/furniture/fresh/**`. **Check.** As F02.

#### G02 Bakery as work
Level 4 · after: G01 · **todo**
**Goal.** Dough, oven, timing, batches, the smell that pulls people through the shop. **Files.** `src/sim/systems/{bakery,scent}.ts`, `src/game/oven/**`, `src/render/fx/{steam,scent}*`, `src/audio/map/bakery.ts`. **Check.** Scent changes routes; a baking morning by real events.

#### G03 Household and clashes
Level 3 · after: F11 · **todo**
**Files.** `src/data/dept/household.ts`, `src/sim/systems/clashes.ts`. **Check.** Ten clashes noticed, named, avoidable.

#### G04 Deli, fish and flowers as objects
Level 4 · after: F11 · **todo**
**Goal.** About 24 models and their counters, ice, bowls, buckets, season goods. **Files.** `art/goods/{deli,fish,flowers,season}/**`. **Check.** As F02.

#### G05 Counter service
Level 4 · after: G04 · **todo**
**Goal.** Asking, slicing, weighing, wrapping, handing over: a second rhythm next to the till; today's catch. **Files.** `src/sim/systems/counter.ts`, `src/game/counter/**`, `src/audio/map/counter.ts`. **Check.** Twenty orders by real events; staff can do it too.

#### G06 Health and beauty
Level 3 · after: F11 · **todo**
**Goal.** Open shelf or locked cabinet. **Files.** `src/sim/systems/cabinet.ts`, `src/data/dept/health.ts`. **Check.** Both choices are right in some shop.

#### G07 Flowers and seasonal
Level 3 · after: G04 · **todo**
**Files.** `src/sim/systems/{flowers,season}.ts`, `src/game/watering/**`. **Check.** Watering, wilting, gifts, goods that must go before the date.

#### G08 Imports
Level 2 · after: G07 · **todo**
**Files.** `src/data/dept/imports.ts`. **Check.** Arrivals by ferry, margins.

#### G09 Magpies
Level 4 · after: E09, F08 · **todo**
**Goal.** Blind spots, a look that says "I see you", goods put back, mirrors, Teo. **Files.** `src/sim/systems/theft.ts`, `src/game/theft/**`, `src/audio/map/theft.ts`. **Check.** Loss falls from 5 % to under 1 % by layout alone; no innocent is ever accused.

#### G10 Recipes
Level 3 · after: E10 · **todo**
**Files.** `src/sim/systems/recipes.ts`, `src/data/recipes.ts`, `src/ui/notebook/recipes*`. **Check.** Twelve recipes learned from their people; the table sells meals.

#### G11 Labels III: household, health, imports, season
Level 3 · after: C08 · **todo**
**Check.** As C08.

#### G12 Sounds
Level 2 · after: G02 to G10 · **todo**

#### G13 Play and balance
Level 3 · after: all above · **todo**
**Goal.** Six weeks, three bots; every department pays for itself within eight days for the average player.

#### G14 Critic
Level 4 · after: G13 · **todo**

---

# Milestone 7: the town

*Ends with:* fifty-six days, ten lamps, one story, from the key to the lighthouse.

#### H01 Lantern Street
Level 4 · after: G14 · **todo**
**Goal.** Both sides of the street, ten places, dark and reopened, by day, dusk and night, with signs, windows and things on the pavement. **Files.** `art/street/**`, `src/render/street/**`. **Check.** Pictures of each place in both states; budget.

#### H02 Harbour and traffic
Level 4 · after: H01 · **todo**
**Goal.** Water, boats, ferry, lighthouse with its beam, bus, van, bicycles, gulls, flags, washing on the line. **Files.** `art/street/moving/**`, `src/render/street/moving/**`. **Check.** Strips; nothing slides.

#### H03 The calendar
Level 4 · after: G14 · **todo**
**Goal.** 56 headlines, conditions, pacing for slow and fast players, announcements. **Files.** `src/sim/systems/calendar.ts`, `src/data/story/calendar.ts`. **Check.** Slow, average and fast bots: never two big headlines on a morning, never a day without one, nothing dropped.

#### H04 Ten lamps
Level 4 · after: H01, H03 · **todo**
**Goal.** The dusk ceremony and what each place changes in the shop. **Files.** `src/sim/systems/lamps.ts`, `src/game/ceremony/**`, `src/audio/map/lamps.ts`. **Check.** Strips; effects measured; can be watched or walked past.

#### H05 Weather II and the seasons
Level 4 · after: C11, H01 · **todo**
**Goal.** Heat, storm with power cut, fog, frost, snow, high tide, gale; four seasons in light, trees, clothes and shop. **Files.** `src/render/weather/**`, `src/sim/systems/weather.ts`, `src/data/seasons.ts`. **Check.** Pictures and strips; demand and work change.

#### H06, H07 Events I, II
Level 3 each · after: H03 · **todo**
**Goal.** 18 events each: something happens, a choice, a consequence. **Files.** `src/sim/systems/events/**`, `src/data/events/**`, `art/furniture/events/**`. **Check.** Each runs in a test, can be ignored, never blocks the shop.

#### H08 Four festivals
Level 4 · after: H03, H05 · **todo**
**Files.** `src/sim/systems/festivals.ts`, `src/data/festivals.ts`, `art/festivals/**`, `src/game/festivals/**`. **Check.** Pictures; each plays differently.

#### H09 Bulkhead
Level 4 · after: D01, H03 · **todo**
**Goal.** Share of the town, Monday flyers, eight moves, ways to answer. **Files.** `src/sim/systems/rival.ts`, `src/data/rival.ts`, `src/ui/flyer/**`. **Check.** Each move is felt, announced and survivable; ignoring all of them hurts but does not kill.

#### H10 Chapters, Vane, the last lamp
Level 4 · after: H03, H04, H09 · **todo**
**Goal.** Eight chapters with goals and scenes; Vane's arc; the lighthouse; the end that goes on. **Files.** `src/data/story/{chapters,vane,finale}.ts`, `src/game/scenes/**`, `src/ui/screens/finale*`. **Check.** Played by script from each chapter's start; strips of the finale.

#### H11 The Ternsea Gull
Level 3 · after: F06, H03 · **todo**
**Goal.** A front page every morning, made from what happened and what comes. **Files.** `src/ui/newspaper/**`, `src/data/text/news.ts`. **Check.** 56 pages without contradiction or repetition.

#### H12 Ternsea FM
Level 3 · after: B13, D16 · **todo**
**Goal.** Stations, Nadia between songs, weather, requests, one advert for Bulkhead. **Files.** `src/audio/radio.ts`, `src/data/text/radio.ts`. **Check.** Schedule over a week; the till stays in key.

#### H13 Standing customers and waves
Level 3 · after: H04 · **todo**
**Goal.** Café, guest house, boatyard, school, bus, ferry. **Files.** `src/sim/systems/{standing,waves}.ts`, `src/data/standing.ts`. **Check.** Shape of the day before and after each lamp.

#### H14 Open till nine
Level 2 · after: H04 · **todo**
**Files.** `src/sim/systems/hours.ts`. **Check.** Evening crowd, wages, fatigue.

#### H15 Remaining music
Level 3 · after: E15 · **todo**
*Regatta, Long Table, Snow on the Slipway, The Last Lamp.* **Check.** As B13.

#### H16 Sounds
Level 2 · after: H02 to H14 · **todo**

#### H17 Texts of the town
Level 1 · after: H06 to H12 · **todo**
**Goal.** Remarks for weather, season, events and lamps; small news; notices. **Files.** `src/data/text/**`. **Check.** Limits, spelling, no repetition within three days.

#### H18 Fifty-six days
Level 4 · after: all above · **todo**
**Goal.** Three bots through the whole year, tuning, long-run faults. **Check.** `design.md` 9 and 12: money, stamps, lamps, longest gap without something new.

#### H19 Critic
Level 4 · after: H18 · **todo**

---

# Milestone 8: the long game

*Ends with:* everything in `design.md`.

#### I01 Own label
Level 4 · after: H19 · **todo**
**Goal.** Printing press and design studio on the label engine; trust, margin, pride. **Files.** `src/ui/press/**`, `src/label/studio/**`, `src/sim/systems/ownlabel.ts`, `art/furniture/story/press.py`. **Check.** Random designs always look printable; labels appear on the shelf at once and survive saving.

#### I02 A day off
Level 4 · after: D13, H10 · **todo**
**Goal.** Vane and other deputies run the shop by the plan; one can watch from the bench. **Files.** `src/sim/systems/manager.ts`, `src/ui/staff/manager*`. **Check.** A managed week lands between average and expert.

#### I03 Standing orders and forecasts
Level 3 · after: H19 · **todo**
**Files.** `src/sim/systems/autoorder.ts`, `src/ui/curlew/standing*`. **Check.** Four weeks without a manual order.

#### I04 The basket round
Level 3 · after: H19 · **todo**
**Files.** `src/sim/systems/round.ts`, `src/game/round/**`, `art/street/bicycle.py`. **Check.** Pack, send, come back; strips.

#### I05 Honesty shelf
Level 2 · after: H19 · **todo**
**Files.** `src/sim/systems/honesty.ts`. **Check.** Trust decides the loss.

#### I06 Photo mode and posters
Level 3 · after: H19 · **todo**
**Files.** `src/game/photo/**`, `src/ui/photo/**`. **Check.** Pictures hang as posters after loading.

#### I07 Thirty pins
Level 2 · after: H19 · **todo**
**Files.** `src/sim/systems/pins.ts`, `src/data/pins.ts`, `src/ui/pins/**`. **Check.** Each can be earned; sheet of drawings.

#### I08 The second year
Level 3 · after: H19 · **todo**
**Files.** `src/sim/systems/afterwards.ts`, `src/data/projects.ts`. **Check.** 112 days without an empty day or a runaway economy.

#### I09 Six postcards
Level 3 · after: H19 · **todo**
**Files.** `src/data/postcards.ts`, `src/ui/screens/postcards*`. **Check.** Bots earn bronze, experts gold, nobody by accident.

#### I10 Copies of the shop
Level 3 · after: A16 · **todo**
**Goal.** Export, import, private copy in the artifact's storage. **Files.** `src/save/cloud.ts`, `src/ui/screens/copies*`. **Check.** Refused storage, two devices, older copy.

#### I11 Three difficulties
Level 2 · after: H18 · **todo**
**Files.** `src/data/difficulty.ts`. **Check.** Bots on each.

#### I12 Texts
Level 1 · after: I01 to I11 · **todo**

#### I13 Sounds
Level 2 · after: I01 to I11 · **todo**

#### I14 Play and balance
Level 3 · after: all above · **todo**

#### I15 Critic
Level 4 · after: I14 · **todo**

---

# Milestone 9: polish and balance

*Ends with:* a game one would pay for.

#### J01 Speed
Level 5 · after: I15 · **todo**
**Goal.** The full shop at its fullest hour inside every budget; long sessions without growth; smooth automatic quality. **Check.** `tools/perf` on the ten worst views; three simulated hours; script time per frame.

#### J02 The first thirty seconds
Level 3 · after: I15 · **todo**
**Goal.** Loading that is part of the game; playable after 15 MB; everything else in the background. **Files.** `src/boot/**`. **Check.** Slow line simulated; order of requests.

#### J03 Every package, J04 every piece and room, J05 every person, J06 every street
Level 4, 4, 4, 3 · after: I15 · **todo**
**Goal.** One eye goes over all assets of a kind, side by side, and lifts the weakest third. **Check.** Sheets before and after.

#### J07 Every screen
Level 3 · after: I15 · **todo**
**Check.** All screens at three sizes and two text sizes against `style.md` 2.

#### J08 Feel, everywhere
Level 4 · after: J03 to J06 · **todo**
**Check.** As B18, for every verb of the game.

#### J09 The mix
Level 3 · after: I15 · **todo**
**Goal.** Loudness, balance, variety and coverage over a whole year. **Check.** Table of all sounds and pieces.

#### J10 For everyone
Level 3 · after: I15 · **todo**
**Goal.** Accessibility options of `design.md` 17 tested one by one. **Check.** A day played with each.

#### J11 Every word
Level 2 · after: I15 · **todo**
**Goal.** All text read once in order: spelling, tone, facts, limits. **Check.** List of changes; validation.

#### J12 A newcomer
Level 3 · after: J02, J08 · **todo**
**Goal.** An agent who knows nothing plays the first two days by real events and says where it was lost. **Check.** Findings fixed and tried again with another newcomer.

#### J13 A whole year in balance
Level 4 · after: J08 · **todo**
**Check.** Three characters, three difficulties, five seeds each: targets, longest gap, broke without warning = 0, stuck = 0.

#### J14 The whole game in one run
Level 4 · after: J13 · **todo**
**Goal.** From the first day to the last unlock by script, with real input in every chapter, saving and loading, console watched. **Check.** The run's log.

#### J15 When things go wrong
Level 3 · after: I15 · **todo**
**Goal.** Old saves, blocked storage, refused pointer lock and sound, lost graphics context, tiny and huge windows, tab in the background. **Check.** One test each.

#### J16 Sources
Level 1 · after: J09 · **todo**
**Goal.** `credits.md` and the credits screen complete and true, nothing listed that is not used. **Check.** Script compares files, sources and list.

#### J17 Two last critics
Level 4 each · after: all above · **todo**
**Check.** Nothing serious found, by two reviewers who do not know each other's review.

#### J18 Final report
Lead · after: J17 · **todo**
