# Final Offer: plan

A new session can carry on from this file alone. Read `brief.md` first (and again at every milestone), then this page, then what the next open task points to.

**Where we are:** see the status column. `done` means: the lead ran the check, looked at the result and merged it.

| Milestone | Ends in | Status |
|---|---|---|
| **M0 One haggle** | one complete haggle in the real theatre: look, sound, feel | in progress |
| **M1 Monday** | a short run at final quality: title, doors, ten customers, tricks to choose, a Big Name, rent | open |
| **M2 The Week** | Monday to Friday, the Buyer, three endings, market, regulars, save | open |
| **M3 The Whole Bazaar** | all themes, customers, shopkeepers, seasons, collections, endless mode | open |
| **M4 Final Offer** | balance, polish, speed, packaging, credits; the last review finds nothing serious | open |

---

## How we work

Longer briefs live in `docs/briefs/`: `00-common.md` for everybody, then one file per task where the row here is not enough. A builder gets: "You build task NN of Final Offer. Read `final-offer/docs/briefs/00-common.md` and `final-offer/docs/briefs/NN-….md`."

**The lead** designs, plans, integrates, checks and has the last word on quality. **Every task runs in its own subagent**, with `model` and `effort` by difficulty:

| Level | Kind of task | model | effort |
|---|---|---|---|
| 5 | core architecture, or several systems that have to work together | opus | max |
| 4 | one complex system with tricky behaviour, or art the whole game is judged by | opus | xhigh |
| 3 | a clear feature with some design choices | opus | high |
| 2 | follows a pattern that already exists | opus | medium |
| 1 | filling in data, text, batches of small fixes | sonnet | max |

At `max` two builders planned until they were cut off, with nothing on disk. Level 5 therefore runs with `xhigh`, a brief in small steps and a commit after each, until that stops being enough.

A task that fails its check twice goes up one level to a new agent. Independent tasks run in parallel, each in its own git worktree; two agents never edit the same file at once. Fresh worktrees start from `main`: the first step is `git merge --ff-only claude/quirky-faraday-51rrbn`. The lead merges into `claude/quirky-faraday-51rrbn`, runs the check again on the merged tree, commits, pushes and updates this file.

### Ground rules for whoever builds a task

1. Read `design.md`, `architecture.md`, the guide for your craft (`art.md`, `writing.md`) and the tables you need in `content.md`. Your task below lists what you own. Leave other files alone; if a shared contract has to change, make the smallest change and say so in your report.
2. Everything is made in code by us or comes from CC0/OFL sources, and is entered in `credits.md`. No paid service, no fal.ai, no ElevenLabs, no network at run time. No names, art, text or sound from other games or brands.
3. The quality bar is a game people pay for. No placeholder leaves your hands: no emoji, no default fonts, no stock shapes, no lorem, no "TODO".
4. Prove it. `npm run check` is green. Anything visible: take screenshots, look at them, name the three weakest things, fix them, look again. Anything moving: a strip of consecutive frames. Anything that sounds: render it, look at the waveform and the spectrum, measure loudness.
5. The machine has four cores and several of you at once: one browser at a time, no watchers left running, stop only what you started, no command longer than about a minute (split it, run the parts side by side). Temporary files go to the scratch folder named in your brief, not into the repo.
6. Commit in your worktree with a clear message; do not push. Report in at most 250 words: what exists now, decisions you took, what is weak, exactly how to check it.

### Checks at every milestone (section 6 of the brief)

- [ ] `brief.md` read again
- [ ] played from a new save with real mouse and keyboard, saved and loaded in the middle
- [ ] stills and frame strips studied, weakest things fixed
- [ ] thousands of simulated runs: careless, average, expert; never-take cards, always-win builds, unfair losses
- [ ] rule tests for every card and item, and for how they meet
- [ ] a new agent who has not seen the code plays it and reviews it like a strict Steam critic; nothing serious left
- [ ] build published at the same link; screenshots and a few lines sent to the user in Turkish, with what to try and listen for
- [ ] this file updated, everything pushed

---

## M0 One haggle

| # | Task | L | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| 01 | **Scaffold.** Project, strict types, single-file build, tests, layer rules, fonts, stub files for every content and art group so that later tasks only touch their own file. | 2 | root configs, `index.html`, `src/main.ts`, all stub files, `tests/layers.test.ts` | | `npm ci`, `npm run check`, `npm run build` pass; `dist/index.html` is one file, opens without console errors and without any request | done |
| 02 | **Core: the haggle.** State, actions, events, rule hooks, everything in `rules.md`, `preview`, `odds`, `moveInfo`, the test kit. Two attempts at the highest effort planned for an hour and were cut off without a file; now in six small steps with a commit after each. | 5 | `src/core/**` (not `describe.ts`), `tests/core/**`, `tests/kit.ts` | 01 | every section of `rules.md` has its tests; same seed = same run; save = load | done |
| 02b | **Core: words and proof.** `describe`, the fixtures for the strangest lines of `content.md`, property tests, speed, `content-howto.md` | 4 | `src/core/describe.ts`, `tests/core/{proof,property}*`, `docs/content-howto.md` | 02 | random play over fixtures finds no broken invariant; printed number = real change; at least 1,000 careless haggles a second; no line of `content.md` needs another change to the core | done |
| 03 | **Art kit.** Cut-hide drawing, palettes, jointed figures with six moods and spring motion, slides, contact sheets. Reference pieces: Rıfat, Miss Just-Looking, the Napper, the brass lamp, three slides. | 4 | `src/art/*.ts`, `src/art/figures/{rifat,ref}.ts`, `tools/sheet.mjs`, `sheet.html` | 01 | contact sheets of figures in six moods and of the slides look better than `ref/north.png`; silhouettes readable in black | done (332 tests; sheets with `npm run sheet`) |
| 03b | **Signs.** The sheet of cut signs used in card lines, bubbles, buttons and seats (about forty), and the leather look of tags. | 3 | `src/art/signs.ts`, `src/view/engine/skin.ts` | 03, 05 | every sign named correctly by someone who sees it for the first time at 24 px, in context | done |
| 04 | **Sound kit.** Synthesised instruments, buses, reverb, cue system, live sequencer with layers and tension, mumbled voices; one finished piece and the twenty most frequent effects. | 4 | `src/audio/**`, `tools/audio/**`, `tests/audio/**` | 01 | rendered mix-downs: no clipping, even loudness, right notes; the sequencer survives missing audio; bank under 2.5 MB | done (`audio:check` within all limits, bank 1.97 MB; nobody has heard it yet) |
| 05 | **View engine.** Stage and scaling, a clock that tools can step by hand, springs and travel, text at device resolution, one input map for mouse and keyboard, leather-tag buttons, hover cards. | 3 | `src/view/engine/**`, `tests/view/**` | 01 | demo page with all parts; keyboard-only and mouse-only work; stepping the clock gives identical frames | done (engine-check, 249 tests; sheets in `docs/view-howto.md`) |
| 06 | **Tricks I.** Base set, Doorstep, signatures, junk as data with tests. | 3 | `src/content/tricks/{base,doorstep,signatures,junk}.ts`, `tests/content/tricks-1.test.ts` | 02 | a test for every trick against its text, alone and with repeats, half price, reversed walking and in the handshake | done |
| 07 | **The theatre.** Cloth with lamp light and day colours, hide layers that hide each other, set pieces, woven runner, counter, door, audience, hanging lamps, focus pull, puppets on stage. | 4 | `src/view/theatre/**`, `src/view/puppet.ts`, `src/art/sets/**` | 03, 05 | stills in five lights and a strip of an entrance stand next to `ref/north.png` and win | done |
| 07b | **The landlord's box.** He shows the rent, whether it is paid, and the biscuits: the meter of the game is a person | 3 | `src/art/figures/landlord.ts`, `src/art/sets/box.ts`, `src/view/haggle/landlord.ts` | 03, 05 | strip of a bitten biscuit tells its story without words; readable at 720 pixels | done |
| 08 | **Monday's people and goods: rules.** Ten ordinary customers, Madam Carat, seven goods, with tests. | 3 | `src/content/customers/{mon,carat}.ts`, `src/content/goods/mon.ts`, `tests/content/{mon,goods-mon}.test.ts` | 02 | habit, soft spot and gift of each one tested, also against each other | done |
| 09 | **App shell and test mode.** Controller, save with backup, settings, `window.__fo`, tools that play with real input, take stills and strips. | 3 | `src/app/**` (not `voice.ts`), `src/main.ts`, `tools/{play,shots}.mjs`, `tests/app/**` | 02, 05 | a script plays a seeded haggle by real clicks and keys, reloads in the middle and ends in the same state | done |
| 10a | **Cards and the hand.** Card with live numbers, the hand, playing by click, key and drag, every journey a card makes, close up, the pile looked through | 4 | `src/view/card.ts`, `src/view/haggle/{hand,inspect,pile}.ts` | 03, 05 | demo page played with mouse, keys and drag; strips; ten cards moving stay smooth | done |
| 10c | **The things on the table.** Price tag with rent and ladder, beads, name plate, bubble, speech, receipt, pile and glass, money | 4 | `src/view/money.ts`, `src/view/haggle/{tag,beads,plate,bubble,speech,receipt,shelf}.ts`, `src/art/sets/table.ts` | 03b, 05 | five questions answered by one still: price, rent, what next, how long, why | done |
| 10 | **The haggle on stage.** Director and scene: core events become beats, all parts together, ghost and forecasts, reactions, the three endings playable | 5 | `src/view/director.ts`, `src/view/haggle/{scene,…}.ts` | 02, 04, 07, 07b, 10a, 10c | play three seeds by hand; input answers within 50 ms; strips of a play, a homecoming, a shake, a break, a last call each read as one clear gesture | open |
| 10b | **Three moments.** Handshake, last call and sale brought to clip quality | 4 | `src/view/haggle/{shake,lastcall,sale}.ts` | 10 | strips of nine moments tell their story without words; ten handshakes in a row stay pleasant | open |

## M1 Monday

| # | Task | L | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| 11 | **Core: the week.** Phases of a day, doors, offers, favours, seats and gifts, ribbons, rent and the landlord, market, night encounters as data, letters, statistics. | 4 | `src/core/{run,week}.ts`, `tests/core/week*.test.ts` | 02 | a bot plays 2,000 complete weeks over fixtures without an illegal state; every phase saves and loads | done |
| 12 | **Puppets: Monday A.** The Man on the Phone, Mr. Half-Price, the Contrarian, the Critic, the Gambler. | 3 | `src/art/figures/monA.ts` | 03 | sheet: six moods each, black silhouettes unmistakable | done |
| 13 | **Puppets: Monday B.** Auntie Pockets, the Kid With One Coin, the Shy One, Madam Carat, Hikmet the tea man. | 3 | `src/art/figures/monB.ts` | 03 | the same | done |
| 14 | **Slides I.** Base set, signatures, junk (26). | 3 | `src/art/slides/{base,signatures,junk}.ts` | 03 | sheet at 100 % and 25 %: each says its trick without text, no two alike | done |
| 15 | **Slides II and Monday's goods.** Doorstep (9), seven goods. | 3 | `src/art/slides/doorstep.ts`, `src/art/goods/mon.ts` | 03 | the same | done |
| 16 | **Monday's lines.** All spoken lines for Monday's cast, base, Doorstep, signatures. | 3 | `src/content/lines/{mon,tricks1}.ts`, `tests/content/lines*` | | table of `writing.md` complete; the lead reads all of them | done (544 lines, all read; `node tools/lines.mjs`) |
| 16b | **Voice.** The line picker. | 3 | `src/app/voice.ts`, `tests/app/voice.test.ts` | 02, 16 | no line twice in a simulated run while unused ones are left; every line fits its moment in ten printed haggles | done |
| 16c | **Shouts and thin spots.** What the shopkeeper shouts in a last call; more lines where 100 simulated runs ran out | 3 | `src/content/lines/{shout,mon,tricks1}.ts`, `src/app/voice/**` | 16b | `node tools/overheard.mjs --count 100`: no common occasion runs out in more than a quarter of the runs; the lead reads all of them | done |
| 17 | **Scenes around a haggle.** Title, morning, doors, choice of trick, seat, evening, end of the run. | 3 | `src/view/scenes/{title,morning,doors,offer,seat,evening,over}.ts` | 07, 09, 11 | mouse-only and keyboard-only run from title to end; every scene could be a store screenshot | open |
| 18 | **Sound for Monday, first half.** A cue for every event, fourteen voices, title, evening and shop pieces, second section of the handshake. | 3 | `src/audio/pieces/{monday,handshake,title,evening,shop}.ts`, `src/audio/{cues,voices}/**` | 04 | every event of a haggle has a sound; `audio:check` | done (nobody has heard it yet) |
| 18b | **Sound for Monday, second half.** The mix of a played haggle: levels against the music at every tension, thin layers of shop and title, `rule`, `print`, `mm` | 3 | `src/audio/**`, `tools/audio/**` | 10, 18 | mix-down of a played haggle, loudness within 3 dB, nothing masks a number changing | open |
| 19 | **Bots and balance report.** Careless, average, expert; report on tricks, gifts, customers, decisions. | 3 | `src/sim/**`, `tools/sim.mjs`, `tests/sim/**` | 06, 08, 11 | 1,000 average Mondays in a minute on four cores; report names outliers | open |
| 20 | **First steps.** Hikmet's eleven lines, the stacked first customer, hover cards, glossary. | 3 | `src/app/teach.ts`, `src/content/lines/hikmet.ts`, `src/view/engine/hover.ts` | 10, 16, 17 | a new agent who knows nothing explains the rules correctly after two customers | open |
| 21 | **Monday: review and fixes.** Critic review, then fix tasks by level. | | | all | milestone checklist | open |

## M2 The Week

| # | Task | L | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| 30 | **Tea House**: rules and tests | 3 | `src/content/tricks/teahouse.ts`, its test | 06 | as 06 | open |
| 31 | **Tall Tales**: rules and tests | 3 | `src/content/tricks/talltales.ts`, its test | 06 | as 06 | open |
| 32 | **The Crowd**: rules and tests | 3 | `src/content/tricks/crowd.ts`, its test | 06 | as 06 | open |
| 33 | **Slides III.** Tea House, Tall Tales | 3 | `src/art/slides/{teahouse,talltales}.ts` | 14 | as 14 | done |
| 34 | **Slides IV.** The Crowd; twelve ribbons; theme signs | 3 | `src/art/slides/crowd.ts`, `src/art/{ribbons,shopsigns}.ts` | 14 | as 14 | done |
| 35 | **Tuesday's people: rules** (10) | 3 | `src/content/customers/tue.ts`, its test | 08 | as 08 | open |
| 36 | **Wednesday's and Thursday's people: rules** (10), with two walkers, hidden length, reversed prices | 4 | `src/content/customers/{wed,thu}.ts`, their tests | 08 | as 08 | open |
| 37 | **Big Names and the Cat: rules** (7 + 1) | 4 | `src/content/customers/{big,cat}.ts`, their tests | 08 | as 08 | open |
| 38a | **Puppets: Tuesday A.** Poet, Lady With the Parrot, Strong Man, White Gloves, Fortune Teller | 3 | `src/art/figures/tueA.ts` | 12 | as 12 | done |
| 38b | **Puppets: Tuesday B.** Tax Inspector, Tour Guide, Retired Judge, Hiccupper, Man in a Hurry | 3 | `src/art/figures/tueB.ts` | 12 | as 12 | done |
| 39a | **Puppets: Wednesday.** Painter, General, Couple, Parents, Storyteller, Waiting Man | 3 | `src/art/figures/wed.ts` | 12 | as 12 | done |
| 39b | **Puppets: Thursday.** Twins, Magician, Ghost, Rival; the Cat | 3 | `src/art/figures/{thu,cat}.ts` | 12 | as 12 | done |
| 40a | **Puppets: Big Names A.** Ambassador and Interpreter, Matriarch, Man of Round Numbers | 3 | `src/art/figures/bigA.ts` | 12 | as 12 | done |
| 40b | **Puppets: Big Names B.** Duchess and Dog, Admiral, Philosopher, the Landlord on his feet | 3 | `src/art/figures/bigB.ts` | 12, 07b | as 12 | done |
| 41 | **Goods of Tuesday to Thursday: rules** (21) | 2 | `src/content/goods/{tue,wed,thu}.ts`, their test | 08 | as 08 | open |
| 42 | **Goods of Tuesday to Thursday: art** (21) and the shop | 2 | `src/art/goods/{tue,wed,thu}.ts` | 15 | sheet; every item recognisable at 80 px | done |
| 43 | **Ribbons and the Ribbon scene** | 3 | `src/content/ribbons.ts`, `src/view/scenes/ribbon.ts`, test | 11, 34 | every ribbon tested on three different tricks | open |
| 44 | **The night market** | 3 | `src/view/scenes/market.ts`, `src/art/sets/night.ts` | 11, 17 | buy, forget, re-deal, stool, by mouse and by keys | open |
| 45 | **The alley.** Sixteen encounters: rules, scene, art, text | 3 | `src/content/alley.ts`, `src/view/scenes/alley.ts`, `src/art/sets/alley.ts`, test | 11, 44 | both choices of each tested; each has its own picture | open |
| 46 | **Friday: rules.** The Buyer, purse, three acts, endings | 4 | `src/core/friday.ts`, `src/content/customers/buyer.ts`, tests | 11 | every road to every ending tested; expert bots win 60 to 80 % of the Fridays they reach | open |
| 47 | **The Buyer: puppet** without light, and with light at last | 4 | `src/art/figures/buyer.ts` | 12 | the change from shadow to colour, as a strip | done |
| 48 | **Friday on stage and the three endings** | 4 | `src/view/scenes/{friday,endings}.ts` | 10, 46, 47 | all endings played by hand; a reader who does not know the story can retell it | open |
| 49 | **Letters, closing shops, the emptying street** | 3 | `src/content/letters.ts`, `src/view/scenes/letter.ts`, evening scene | 17 | Monday to Thursday tell one story in order | open |
| 50 | **Music of the week.** Tuesday, Wednesday, Thursday, night market, Big Name, the Buyer; the ensemble that shrinks and returns | 3 | `src/audio/pieces/**` | 18 | eight pieces, four layers each, no loop seam; mix-downs measured | open |
| 51 | **Lines II.** Tuesday's cast; Tea House, Tall Tales | 3 | `src/content/lines/{tue,tricks2}.ts` | 16 | as 16 | done |
| 52 | **Lines III.** Wednesday's and Thursday's cast; the Crowd | 3 | `src/content/lines/{wed,thu,tricks3}.ts` | 16 | as 16 | done |
| 53 | **Lines IV.** Big Names, the Cat, the Buyer, the landlord | 3 | `src/content/lines/{big,buyer}.ts` | 16 | as 16 | done |
| 54 | **Profile.** Memory of customers, unlocks, records, what a lost run leaves behind | 3 | `src/app/profile.ts`, `src/content/unlocks.ts`, tests | 09, 11 | unlocks fire once, survive reload, old saves load | open |
| 55 | **Balance I** | 4 | numbers in `src/content/**`, `content.md`, `docs/balance.md` | all rules | targets of design 17 for season 1 | open |
| 56 | **The Week: review and fixes** | | | all | milestone checklist; a new player wins a run and reaches the ending | open |

## M3 The Whole Bazaar

| # | Task | L | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| 60 | **Patter and The Grip**: rules and tests | 3 | `src/content/tricks/{patter,grip}.ts`, tests | M2 | as 06 | open |
| 61 | **Sob Story and Long Silence**: rules and tests | 3 | `src/content/tricks/{sobstory,silence}.ts`, tests | M2 | as 06 | open |
| 62 | **Throw It In and The Cousin**: rules and tests | 3 | `src/content/tricks/{throwin,cousin}.ts`, tests | M2 | as 06 | open |
| 63 | **Slides V.** Patter, The Grip | 3 | `src/art/slides/{patter,grip}.ts` | 14 | as 14 | open |
| 64 | **Slides VI.** Sob Story, Long Silence | 3 | `src/art/slides/{sobstory,silence}.ts` | 14 | as 14 | open |
| 65 | **Slides VII.** Throw It In, The Cousin | 3 | `src/art/slides/{throwin,cousin}.ts` | 14 | as 14 | open |
| 66 | **Lines V.** Six themes, five shopkeepers | 3 | `src/content/lines/{tricks4,keepers}.ts` | 16 | as 16 | open |
| 67 | **Shopkeepers: rules** (4 more) | 3 | `src/content/keepers.ts`, test | M2 | each plays differently in the report | open |
| 68 | **Shopkeepers: puppets and shops** (4) | 3 | `src/art/figures/keepers.ts`, `src/art/sets/shops.ts` | 12 | sheet and stills | open |
| 69 | **The street.** Choose shopkeeper, season, themes; seed; daily performance | 3 | `src/view/scenes/street.ts`, `src/app/daily.ts` | 67, 68 | by mouse, by keys, from a seed | open |
| 70 | **Seasons** (8) | 3 | `src/content/seasons.ts`, test | M2 | each tested; ladder opens one by one | open |
| 71 | **Guest book, album, receipt wall** with *The Ones That Got Away* | 3 | `src/view/scenes/{guestbook,wall}.ts` | 54 | full and empty state are both worth a look | open |
| 72 | **Feats** (40) and the unlock ceremony | 2 | `src/content/feats.ts`, `src/view/scenes/unlock.ts`, test | 54 | each feat can be earned in a test | open |
| 73 | **The Longest Saturday** and the Buyer's return | 3 | `src/core/saturday.ts`, `src/view/scenes/saturday.ts`, tests | 46 | numbers up to "everything" stay readable and never break | open |
| 74 | **Neighbours on stools.** Regulars answer each other, friendships and feuds | 3 | `src/content/feuds.ts`, `src/content/lines/stools.ts`, test | M2 | twelve pairs with a rule and a voice of their own | open |
| 75 | **Settings and comfort.** Sliders, speed, reduced motion, no flashes, large text, save as text | 2 | `src/view/scenes/settings.ts`, `src/app/settings.ts` | 17 | every switch does what it says and survives a reload | open |
| 76 | **Balance II**: all themes, shopkeepers, seasons | 4 | numbers in content, `docs/balance.md` | all rules | targets of design 17 | open |
| 77 | **The Whole Bazaar: review and fixes** | | | all | milestone checklist | open |

## M4 Final Offer

| # | Task | L | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| 80 | **Feel pass.** Every frequent action looked at frame by frame | 4 | `src/view/**` | M3 | strips before and after | open |
| 81 | **Speed pass** | 3 | where the profile points | M3 | budgets of `architecture.md` 9 | open |
| 82 | **Line edit.** Every line read aloud, weakest tenth rewritten; tricks that a run plays often get at least five lines | 3 | `src/content/lines/**` | M3 | the lead reads a random fifth and laughs often enough | open |
| 83 | **Truth pass.** Every text against what the code does, names, spelling, numbers in `content.md` | 1 | texts | M3 | audit list empty | open |
| 84 | **Desktop package** ready for Steam: wrapper project, icon, window, offline | 2 | `desktop/**` | M3 | starts on Linux here, instructions for the others | open |
| 85 | **Credits and licences** | 1 | `docs/credits.md`, credits scene text | all | every asset and package listed | open |
| 86 | **Soak test**: a thousand runs through the real interface at high speed | 2 | `tools/soak.mjs` | M3 | no error, no leak, no stuck screen | open |
| 87 | **Balance III** | 4 | numbers | 76 | targets of design 17 | open |
| 88 | **Last reviews and fixes** | | | all | two new critics find nothing serious | open |

---

## Log

| Date | What |
|---|---|
| 2026-12-23 | Research done. Seven rule sets for the haggle tried as text games, four blind rounds, one kept (`design.md`, section 2). |
| 2026-12-23 | Design, content tables, architecture, art and writing guides written. Plan written. |
