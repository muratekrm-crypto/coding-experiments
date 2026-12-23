# 06 · Feel, sound, look

**[S]** = the linked source says it. **[M]** = I measured it on this machine. **[I]** = my inference or recommendation. "(via search)" = I read it in a search extract, not on the page itself.

Companion files, same folder (`/tmp/claude-0/s/540843610820/scratchpad/research/notes/`):
- `06-synth-recipes.mjs`: 17 working sound recipes, dependency-free. `node 06-synth-recipes.mjs <outDir>` writes WAVs.
- `06-linocut-proof.html` / `.png`: a 3-ink linocut suitcase drawn in one WebGL2 fragment shader. It compiles and renders; it is a technique test, not game art.
- `06-font-specimen.png`: the shortlisted fonts rendered side by side.

---

## 1. Handling objects

### What developers say
- [S] *Papers, Please*, first stamp: draggable, it applied on release. "What you want is a nice solid THUNK when pressing the mouse down, not when you let go." The fix was a stamp bar that slides over the desk, with papers lined up under it. https://dukope.com/devlogs/papers-please/tig-01/
- [S] A player asked for a stamp whose strength follows mouse speed. Pope: dragging it at the right speed "would be cool at first and annoying later". Also: "Sounds definitely help the game feel more alive." https://dukope.com/devlogs/papers-please/tig-03/
- [S] Stamping every document "was fun, but… too much busywork". Turning documents into clean vectors made them harder to read. https://dukope.com/devlogs/papers-please/tig-04/
- [S] A tester loved handling the papers but found that "moving through a multi-page document or book feels clunky and unnatural". Pope kept the desk crowding: "shuffling things around is a pretty critical element". https://dukope.com/devlogs/papers-please/tig-05/
- [S] Phone port: "fundamental conflict between readability and having enough space for arranging things". Pope went fully for readability, and added a "peek" that snaps the neighbouring document into view, because tiny slides were "measurably frustrating". https://dukope.com/devlogs/papers-please/mobile/
- [S] *The Room*: objects "all have a weight attached to them and a physicality, so they've got a momentum and motion". https://gamedeveloper.com/business/how-i-the-room-i-devs-succeeded-on-mobile-the-only-option-left-to-us-
- [S] *The Room* UX: a button that switched between "move" and "interact" failed because players forgot the mode; using zoom level as the mode worked. Objects "were too small to read as tactile when the camera was zoomed out". Ribbing told the hand where to grip. https://uxmag.com/articles/player-centric-design-the-ux-of-the-room
- [S] *A Little to the Left*: the art is flat, so realistic sound describes "the space and material". The snap movement "alludes to the weight and material… and indicates the friction of the implied surface". https://www.gamedeveloper.com/design/the-methodical-catharsis-of-tidying-in-a-little-to-the-left
- [S] *Unpacking*: the pick-up animation is **one frame**, "so having a sound that was slow felt laggy. We kept everything tight." https://www.gamedeveloper.com/marketing/auditory-tales-from-the-making-of-zen-puzzler-unpacking
- [S] *Unpacking*, same article: 500 items × 15 surfaces × 10 variants would have been 75,000 files. They shipped about 14,000 by three rules: shared generic materials ("plastic light"); **the softest material wins** (on a bed, a metal cup and a wooden cup sound the same); and "sweeteners" (pencils rattling in a cup) layered over a shared sound. Shake sounds follow mouse speed. A few "hero objects" have unique sounds.
- [S] *Strange Horticulture*: the map is dragged from a drawer to the desk with "satisfying animation and crinkling paper sound effect". https://gamedeveloper.com/design/deep-dive-strange-horticulture
- [S] *Assemble with Care*: any part can be picked up and looked at from all sides. https://www.itsnicethat.com/articles/nicer-tuesdays-november-2019-adrienne-law-ustwo-games-digital-121219
- [S] *Hidden Folks*: every effect was made by mouth. https://wertn.com/2017/11/interview-sylvain-tegroeg-hidden-folks/ [I] A consistent, odd sound identity can beat realism.
- **Not found:** developer write-ups on handling for *I Am Dead*, *Escape Simulator* and *Gorogoa*.

### What players say (Steam reviews)
| Praise / complaint | Source |
|---|---|
| [S] Textures plus audio give an "incredibly tactile feel to every moving part" (*The Room*) | https://steamcommunity.com/id/badwhippet/recommended/288160/ |
| [S] "animations take unnecessarily long… I promise you I will live with 3 seconds"; drag-to-turn view nauseating (*The Room*) | https://steamcommunity.com/profiles/76561199234585667/recommended/288160/ |
| [S] "Takes too long to page through books… Page turns should be instant"; wants pinning, search, notes (*Strange Antiquities*) | https://steamcommunity.com/profiles/76561198022341620/recommended/2885870/ |
| [S] "spent my time flipping pages", no bookmark | https://steamcommunity.com/id/guimauverose/recommended/2885870/ |
| [S] Hates finding out an object "secretly has movable parts" | https://steamcommunity.com/id/murfbard/recommended/2885870/ |
| [S] "everything being TINY. Even with the magnifying glass!"; dragging is a "chore" (*Strange Horticulture*) | https://steamcommunity.com/id/AmarnaPlays/recommended/1574580/ |
| [S] Forced repeat sequence is "clunky the way this happens EVERYTIME" (*Obra Dinn*) | https://steamcommunity.com/profiles/76561197982371681/recommended/653530/ |
| [S] "hurts physically to play… constant dragging", wants hotkeys (*ReStory*) | https://steamcommunity.com/id/WhaleMenace/recommended/3812600/ |
| [S] The item flips by itself; parts get misplaced; "clunky" (*Assemble with Care*) | https://steamcommunity.com/id/LunarWaffle/recommended/1202900/ |
| [S] Near-miss snapping is maddening (*A Little to the Left*) | https://steamcommunity.com/id/atracid/recommended/1629520/ |
| [S] The snap and its sound gave answers away by accident | https://steamcommunity.com/id/auraisbad/recommended/1629520/ |
| [S] Finished work is whisked away before you can admire it | https://steamcommunity.com/profiles/76561198080592520/recommended/1629520/ |
| [S] An automatic "PING ALL DONE" at 90% robs the finish (*ReStory*) | https://steamcommunity.com/id/Traffikjam/recommended/3812600/ |

### What this means for us [I]
1. **Verdict stamp:** the player lines the slip up under a fixed stamp arm, then presses. Ink, thunk and paper kick land on mouse-down. Lift and peel follow on release. No speed test.
2. **One gesture per meaning.** Drag empty space or the object's body = turn. Click a part = work that part. Wheel = closer. No mode buttons.
3. **Movable parts look movable:** ribs, tabs, worn edges, thread ends. On hover, the part itself shifts 2–4 px and gives a tiny tick. Do not put a glowing outline on it. This announces "this moves", not "this is a clue".
4. **Every object has at least one pleasant thing to do that is not a clue** (a click, a rattle, a spin). Otherwise "it moves" would mean "it matters".
5. **Snap only to the furniture** (tray, ticket hook, stamp plate). Never snap when a deduction is right.
6. **First time slow, later fast.** An opening plays in full once per object; afterwards it takes at most 40% of the time. A click or key skips to the end at any moment.
7. **Give the hand a rest.** Everything done by drag also has a click or key: flip = F, open = E, put back = Esc or right click.
8. **Pages:** holding the key riffles; a ribbon or folded corner is a bookmark; two documents can lie side by side.

---

## 2. Feel in numbers

### From sources
| Number | Source |
|---|---|
| [S] 0.1 s: limit for feeling you move the object directly. 1 s: limit for unbroken thought | https://www.nngroup.com/articles/response-times-3-important-limits/ |
| [S] ~100 ms for small feedback; 200–300 ms for big changes; 500 ms "a real drag"; exits shorter than entries; too long is far more common than too short | https://www.nngroup.com/articles/animation-duration/ |
| [S] Desktop 150–200 ms; enter 225, leave 195; over 400 feels slow | https://m1.material.io/motion/duration-easing.html |
| [S] Dragging: people can notice 2–7 ms of lag, but ~50 ms while drawing; it depends on what the eye compares with | https://webdocs.cs.ualberta.ca/%7Ewfb/publications/C-2014-GI-Latency.pdf |
| [S] Sound vs picture: noticed when sound is 45 ms early or 125 ms late; unacceptable at 90 early or 185 late | https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.1359-1-199811-I!!PDF-E.pdf |
| [S] Eye–brain–hand correction loop ≈ 240 ms | https://www.pocketgamer.biz/best-of-british-stephen-morris-considers-the-split-second-timings-needed-for-intuitive-controls |
| [S] When a dragged item pushes others aside: ~100 ms, triggered when the item's **centre** crosses the edge. Edge-triggered feels "twitchy", cursor-triggered "mushy". Drop zones should reach past their visible border | https://www.nngroup.com/articles/drag-drop/ |
| [S] Springs have two dials. Damping 1 = no overshoot; lower = bouncier; frequency = strength | https://gamedeveloper.com/game-platforms/instant-game-feel---springs-explained |
| [S] Swink: raw mouse input has almost no sense of mass, so contact has to supply it; you fake physics, you do not simulate it | https://www.gamedeveloper.com/design/principles-of-virtual-sensation |
| [S] Study with ~3,000 players and four juice levels: **none and extreme were both worse** than the middle (via search) | DOI 10.1016/j.entcom.2020.100359, cited in https://arxiv.org/html/2512.13695 |
| [S] Vlambeer's list: impact effects, permanence, hit pause, camera lerp, bass | https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games |
| [S] A shipped card-drag recipe: tilt from velocity, smoothed, clamped at 30° | https://forum.godotengine.org/t/efficiently-smoothing-a-2d-card-tilting-effect/123963 |

**Not verified:** Swink's book (thresholds only seen second-hand); a transcript of "Juice it or lose it"; any published constants from Balatro or Hearthstone.

### Starting values [I]
```ts
// semi-implicit spring; f = frequency in Hz, z = damping ratio. Substep at 1/240 s so it is frame-rate independent.
function spring(s,{f,z},target,dt){const w=2*Math.PI*f;for(let n=Math.ceil(dt*240),h=dt/n;n--;){s.v+=(w*w*(target-s.x)-2*z*w*s.v)*h;s.x+=s.v*h;}}
```
| Moment | Motion | Sound |
|---|---|---|
| Hover | 80 ms; part shifts 2–4 px | tick at −30 dB, at most 1 per 120 ms |
| Pick up | lift visible in the **first frame**; scale 1 → 1.04; f 9, z .75 | same frame; energy in the first 30 ms |
| Drag | **the grabbed point stays under the cursor, no smoothing.** Only tilt, sway and shadow lag | scrape level follows speed |
| Tilt while dragging | `clamp(v*.012°, ±10°)` paper, ±5° heavy; f 5 z .5 paper, f 7 z .8 heavy | none |
| Shadow | offset 4 → 18 px, blur 3 → 14 px, opacity .45 → .25 | none |
| Put down | 90–130 ms drop; squash 2%; heavy items kick neighbours 1–2 px | on contact, −0/+15 ms |
| Turn | 0.4°/px; inertia half-life 180 ms; eases into a face when within 12° | cloth or leather at low level |
| Open lid or clasp | 220–320 ms; clasp 60 ms before lid | latch, then creak |
| Unfold | 140–180 ms per fold, overlapping by 40 ms | one crackle burst per fold |
| Page | 160 ms first; 70 ms when riffling | pick from at least 6 |
| Stamp down | arm travels 45–60 ms, hold 60 ms, paper drops 3 px, desk shakes 2 px for 90 ms | peak inside 5 ms of contact |
| Stamp up | 140 ms; ink darkens over 200 ms | peel, −8 dB |
| Reject / cannot | 2 shakes, 3 px, 120 ms | dull wood, no buzzer |

- Permanence: ink stays on the blotter, tickets pile on the spike, a drawer remembers how far it was left open.
- Shake must be off when "reduce motion" is on. [S] XAG 117 asks for a way to turn off shake, bob and motion: https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117

---

## 3. Sound

### 3.1 Facts to build on
- [S] **How long it rings tells the material, more than pitch does.** `t_e = τd / f`, with τd ≈ 2.9 rubber, 3.2 wood, 126 glass, 447 steel. https://www.cs.ubc.ca/labs/lci/papers/docs2000/pai-KlaPai00.pdf
- [S] Paper makes two noises: friction (near-white, level follows mean speed) and crumpling. Crumpling is "clac" (held sheet, a few ms) or "flap" (free edge, a few hundred ms). https://diglib7.eg.org/bitstream/handle/10.2312/sca20161238/211-220.pdf
- [S] The energies of paper clicks follow a power law: many tiny, few loud. https://www.cs.columbia.edu/cg/crumpling
- [S] In a bell, higher partials die faster. https://ccrma.stanford.edu/guides/planetccrma/Additive_Synthesis_on.html
- [S] Farnell's *Designing Sound* patches are a free 200 MB zip (298 patches), reachable here: https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip [I] Take techniques from them; do not ship them, since I found no open licence.
- [M] **Counter bells ring high.** Two CC0 recordings peak at 4.28 and 6.74 kHz. A bell built around 800 Hz will sound like a different object.
- [I] ZzFX/jsfxr-type tools make one swept oscillator plus noise. They have no banks of modes, no grains and no body, so paper, wood and leather come out as arcade sounds. Not suitable here.
- [I] Karplus-Strong is right for plucked strings (zither, guitar) in music, and of little use for the desk.

### 3.2 Recipes (code in `06-synth-recipes.mjs`)
"Centroid" is the average frequency of the energy, in Hz. The match is between spectra: **I cannot hear these, so a person has to listen.**

| Sound | How | Key parameters | Centroid: mine / CC0 reference |
|---|---|---|---|
| Paper rustle | friction bed + Poisson grains, power-law loudness | bed band-pass 2.2–4.2 kHz Q .6; 140 grains/s; 95% clac 0.8–5 ms at 1.5–8 kHz, 5% flap 25–70 ms at 0.7–1.9 kHz | 4995 / 4466–5508 |
| Page flip | swept noise with 26–42 Hz flutter, slap at 62% | sweep 1.7 → 5.2 kHz; slap 5 ms at 3.6 kHz + 38 ms at ~1.1 kHz | 4822 / 2700–5733 |
| Put down | desk modes + click + second contact | modes 92/148/236/410/690 Hz; second hit 18–40 ms later | 954 / not compared |
| Stamp | desk thud + "tok" + rubber noise + mechanism | 68 Hz thud kept low; tok 430 Hz 26 ms; handle 2.6 kHz 2 ms; bottom-out at 21 ms; tanh 1.8 | 591 / no CC0 stamp found |
| Stamp lift | dense tiny releases, rising | 45 ms, 1.5 → 3.7 kHz, then tick at 58 ms | 1493 / none |
| Counter bell | 7 measured modes, each split in two for beating | 880/2313/4278/6736/9637 Hz at −11/−5/0/−2/−17 dB; T60 7/5.4/2.6/1.5/1.2 s | 3355 / partials copied from reference |
| Typewriter bell | same | 2669 + 6880 Hz | 4417 / same |
| Latch | scrape, 2 clicks, spring ring, body | clicks 4 and 7 kHz, 3 ms apart, 28 ms after the scrape; body 186/354/656 | 4165 / 2881 |
| Zipper | one click pair per tooth, **rate = pointer speed** | 70–190 teeth/s; 3.2–4.8 kHz + 0.9–1.2 kHz | 2139 / 746–1841 |
| Coin | close mode pairs, geometric bounces | 5523/5576/6410/6455/10678 Hz; gap ×.55–.68 | 6242 / 7559 |
| Leather creak | stick-slip pulses through 6 resonances | 24–95 pulses/s following force; 195/221/395/448/670/1150 Hz | 461 / 692 |
| Cloth | slow noise band, no clicks | 600–1500 Hz, 2–3 strokes of 100–240 ms | 1446 / 403–1175 |
| Drawer | friction through a wood box, then stop | 1.3 kHz rail; stop 5 ms at 1.7 kHz + 30 ms at 520 Hz | 1991 / 1078–1357 |
| Typewriter key | lever, strike 22 ms later, fall-back | strike 9 kHz + 4.6 kHz; body 163–975 Hz | 2008 / 6218 (too dull: use recordings) |
| Clock | 5 taps in 19 ms; tick and tock differ | 7543/3245/1356 and 6200/2900/1180 Hz | 1927 / 323–2900 |
| Pneumatic tube | comb-filtered air, joints speeding up, thump | comb delay 2L/c, L 1.1 m, feedback .82; 380 → 1500 Hz | 992 / none |
| Rain on glass | bed + sparse power-law drops + pane mode | 38 drops/s, 420–2100 Hz; pane 1986 Hz | 2967 / 1365 |
| Tram outside | hum partials, joint pairs, low-pass 1.1 kHz | 56/83/105/138/165 Hz; pairs 130 ms apart | 208 / no fair match (too bassy: use recordings) |
| Pen | friction strokes with a hook | 5–7 strokes/s, 1.1–2.8 kHz | 3167 / 2482 |

- [M] All recipes render without errors, in 1–250 ms each on this machine.
- [M] My first stamp had nearly all its energy below 125 Hz. [I] Laptop speakers would have lost it. Give every "heavy" sound a knock at 300–600 Hz.

### 3.3 Recommended plan: a mix [I]
| Use CC0 recordings for | Use code for |
|---|---|
| paper, pages, tearing, cloth, leather, drawers, typewriter, keys, umbrella-like fabric, rain, tram | bells, latch, coin, stamp body, zipper, tube, scrapes, anything that follows pointer speed |

- **Glue:** the same small room on every sound (`room()` in the file), high-pass 60 Hz, −1 dB limiter.
- **Set size:** material (paper, cloth, leather, wood, metal, glass) × surface (desk, felt tray, metal shelf), softest wins, 5 takes each. That is about 90 short files, plus 10–15 hero sounds.
- **Variation:** never the same take twice in a row; ±1.5 dB, ±3% speed.
- **Fast response:** decode everything beforehand; `latencyHint:'interactive'`; trim silence so each file starts within 2 ms; resume the AudioContext on the first click. [S] `interactive` is the default and meant for user actions: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/AudioContext
- **Levels:** handling −18 LUFS short-term, bell and stamp 4–6 dB above it, room tone −38, music −28.
- **Rule:** no clue is ever only a sound. [S] A player who muted the game then hit a puzzle that needed sound: https://steamcommunity.com/profiles/76561198124290318/recommended/1629520/

### 3.4 Music
- [S] *Creaks*: identical restarts cause "listener fatigue"; layers are picked at random; beats are saved for the end of a level "to avoid distracting you while solving". https://blog.playstation.com/2020/07/22/composing-the-self-generating-soundtrack-for-creaks/
- [S] *Ashi*: 2–3 minute pieces split into synced stems, one layer first. https://pcgamer.com/composing-the-score-for-puzzle-game-ashi-lake-of-light
- [S] *Untitled Goose Game*: low-energy and normal versions cut into short stems, with silence as a real state. https://gamedeveloper.com/audio/getting-goosey-with-debussy-creating-an-adaptive-score-for-i-untitled-goose-game-i-
- [S] *Minecraft*: long silences between pieces. https://www.pcgamesn.com/minecraft/sssssss-boom-inside-c418-gleeful-childlike-personality-behind-every-noise-minecraft
- [S] *Blue Prince*: score built around bass clarinet. https://interlude.hk/blue-prince-bart-knol-and-bass-clarinet-an-interview-with-the-composer-behind-the-smash-hit-indie-game/ [I] So bass clarinet as the lead would be compared to it.
- [S] What annoys: "very repetitive… same track on a loop" (*Strange Antiquities*) https://steamcommunity.com/profiles/76561198043967856/recommended/2885870/ ; "incredibly repetitive music" (*Obra Dinn*) https://steamcommunity.com/profiles/76561198002994478/recommended/653530/

**Plan [I]:**
- 4 stems per piece: felt piano or celesta, vibraphone, plucked zither, low reed or bowed bass. 60–72 bpm feel, no drums.
- Phrases of 4–8 bars with written tails, chosen at random, never the same phrase within 3 picks. Then **40–120 s of rain and room only**.
- Changes with the state of the day (morning, claimant at the desk, after closing), never with "you are close".
- One 4–5 note figure per linked object, heard whole only near the end. It is a reward for listeners, not a hint.
- Sampled CC0 instruments will sound better than synthesis. Reachable: VCSL and VSCO-2-CE files on raw.githubusercontent.com, and Salamander piano at https://tonejs.github.io/audio/salamander/ (CC-BY, as I recall: check before use).

### 3.5 Free sources, tested with curl from this machine [M]
| Source | Reach | Licence |
|---|---|---|
| **FSD50K mirror**: `https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/dev/<id>.wav` | 200, no account; sometimes 429, so retry slowly | **per clip**: 14,959 CC0 in the dev set, the rest BY, BY-NC or Sampling+. Filter with `metadata/dev_clips_info_FSD50K.json`. Credit the dataset (CC-BY 4.0 as a collection) |
| **OpenGameArt**: `/content/10-book-page-flips`, `/typewriter-sounds`, `/zipper`, `/opening-and-closing-a-map-sounds`, `/book-flip-sounds`, `/100-cc0-sfx` | 200, direct files | these pages show CC0; check each |
| **Kenney RPG Audio**: `https://opengameart.org/sites/default/files/RPGsounds_Kenney.zip` | 200, opened | CC0 (licence file read): cloth, leather, belt, latch, book, coins, creak, doors |
| VCSL, VSCO-2-CE (instruments) | raw files 200; whole repo too big for jsDelivr | CC0 |
| Cleveland Museum API, Art Institute of Chicago API + IIIF images | 200, images downloaded | CC0 / public-domain flag per work |
| fonts: google/fonts raw | 200 | OFL or Apache |
| **Blocked**: freesound, Sonniss, Pixabay, BigSoundBank, 99Sounds, ZapSplat, Zenodo, itch.io, Shadertoy, loc.gov, Font Squirrel, archive snapshots | 403/406 or no connection | n/a |

- [S] Sonniss GDC bundles: royalty-free, commercial use, no attribution, no reselling of raw files; secondary sources say AI training is banned. **It is not CC0.** (via search) https://gamefromscratch.com/sonniss-27-5gb-sound-effect-giveaway-at-gdc-2024/

**CC0 clips worth trying (FSD50K ids):** service bell 221515, 96521 · briefcase 424371 · latch 125343 · leather 127555 · paper 398897, 405320, 426256 · newspaper 332112, 429508 · tearing 389465, 390864, 327519 · drawer 119141, 413284, 364106 · coin 423340, 400115 · typewriter 204465, 204466, 360601, 360603, 360604 · tram 322203, 417657, 417658, 110378, 398683, 323391 · rain on window 243774, 202636, 398741, 427549 · clock 414469, 417593; winding 414260 · music box winding 336606–336608 · pencil 412155 · matches 423809–423811 · keys 319808 · zips 393453–393458, 63515 · vinyl 398809–398817. No stamp or umbrella was found.

---

## 4. Look

### 4.1 Which looks are taken
- [S] *Card Shark*: every graphic hand-printed (monotype and paper cut-outs), then scanned. https://www.sifter.com.au/post/every-piece-of-art-in-card-shark-was-hand-printed-heres-how-it-was-made
- [S] *South of the Circle*: 1960s screen-print look with a limited palette, "to focus the eye on what's important". https://www.pocketgamer.biz/how-a-trip-to-antarctica-helped-bring-authenticity-to-south-of-the-circle , https://80.lv/articles/the-story-and-development-of-south-of-the-circle/
- [S] Steam ran a "Monochropoly" event for black-and-white games, so pure monochrome is getting crowded. https://www.creativebloq.com/3d/video-game-design/steams-monochropoly-event-highlights-the-rise-of-black-and-white-game-art
- [I] From memory: 1-bit engraving = *Obra Dinn*; ink manuscripts = *Pentiment*; pencil = *Mundaun*; dark painted desk = the *Strange* games.
- [M] My searches found **no released linocut deduction game**. That is absence of evidence, not proof.

### 4.2 Ranking [I]
| # | Style | For | Against | Fresh |
|---|---|---|---|---|
| 1 | **Linocut, black block + 2–3 spot inks** | Easy to make in a shader; black masses give drama; thumbnails read at once; paper goods and print belong together | Fine clues need a cleaner treatment; faces need drawn design; heavy black can feel grim | high |
| 2 | Mid-century screen print / riso | Warm, funny, great posters; flat shapes suit code | *South of the Circle* and many indie posters; easily "generic retro" | medium |
| 3 | Cut paper + gouache travel poster | Friendly, tactile, soft light | Convincing brushwork is hard to code; drifts to flat vector | medium |
| 4 | Wood engraving (fine white line) | Best detail for close looks; very period | Shimmers when turned; tiring over hours; near *Obra Dinn* | medium-high |
| 5 | Etching / cross-hatch | Moody, bookish | Most common "hatch shader" look; noisy; hurts small text | low |

### 4.3 What makes a print look real
- [S] No grey: each spot is ink or paper. Paper in the light, cuts in mid-tones, solid ink in shadow. **White cuts carved out of dark**, not lines drawn on top. https://superhivemarket.com/products/woodcut-shader
- [S] Vallotton: broad black masses, very few lines, detail cut out of black as negative. https://archiv.ub.uni-heidelberg.de/artdok/id/eprint/8245/contents
- [M] Looking at his *Laziness* (1896, public domain; https://api.artic.edu/api/v1/artworks/60694): the figure is a blank white shape with almost no inner line, and each cloth has **its own cut pattern** (checks, zigzags, worms, dots). [I] Give each material one cut pattern: leather = long gouges, wool = worms, metal = few straight cuts, paper = blank.
- [S] Lino has no grain and gives bold clean lines; wood shows grain. https://www.bachelorprint.com/printing-guide/printmaking/woodcut
- [S] Halftone breakthrough: jitter the **grid itself** with noise instead of laying grain over everything. https://paper.design/blog/retro-print-cmyk-halftone-shader
- [S] Overprint = multiply; plates about 3 px out of register. https://www.shadcn.io/shaders/cmyk-halftone-shader
- [S] Real-time hatching method: https://gfx.cs.princeton.edu/proj/hatching/ ; line width from tone: https://www.clicktorelease.com/code/codevember-2016/22
- [S] **Texture must stick to the object.** *Obra Dinn*'s screen-fixed dither swam and caused discomfort until it was mapped to the world. https://dukope.com/devlogs/obra-dinn/tig-32/ [I] So: pattern coordinates come from the object's own surface; only the paper grain belongs to the screen.

### 4.4 Shader recipe (working in `06-linocut-proof.html`)
1. **Shape** = signed distance field. Add slow noise (±1.6 px at ~22 px, ±0.5 px at ~6 px) so edges look cut by a knife, not shaky.
2. **Tone** from one light, upper left; quantise it.
3. **Gouge layer:** rotate to the stroke direction; split into rows 8–11 px high; in each row place strokes 5–16 rows long.
```glsl
float taper = smoothstep(0.,.10,x) * pow(max(0.,1.-x),.45);   // sharp entry, long lift-out
float w     = .60*sqrt(clamp(tone*1.15,0.,1.))*taper*(.8+.4*h(vec2(id,lane+9.)));
float keep  = step(h(vec2(id,lane)*1.7), tone*1.55);           // darker = fewer strokes
if (w*keep < .035) return 1.;                                  // else hairlines appear in solid black
```
4. **Chatter:** sparse leftover ridges in cleared areas, direction bending slowly, thresholded with `fwidth`. Keep it off documents and away from clues, or players will read it as marks.
5. **Print:** ochre plate offset (3.2, −2.4) px, multiply; red; then black. Ink = coverage × (1 − salt) × (.90 + .10·noise).
6. **Paper** last, fixed to the screen.

[M] It renders correctly in software WebGL2; frame rate on a real GPU was not measured. [I] For the game: bake each object's faces into textures at 2× and run only the light-dependent step live.

- **Small text [I]:** documents are printed matter inside the print world. Blank paper, crisp type, no gouges, no register error on black, salt at most 15%.
- **Faces [I]:** half the face in solid black; 1–2 cuts for the cheek; eyes as shapes; one strong silhouette item (hat, collar, glasses). Change mood by swapping brow, mouth and hand blocks at 6–8 poses, not by morphing. Hold poses; blink in 2 frames.

### 4.5 Who can be used
- [S] Vallotton died in 1925: public domain in life+70 countries. CC0 images: https://openaccess-api.clevelandart.org/api/artworks/?artists=vallotton
- [S] **Masereel died in 1972 and is not public domain in Europe** (per a reprint's own notice). https://theanarchistlibrary.org/library/frans-masereel-25-images-of-a-man-s-passion [I] Expires at the end of 2042 there.
- [I] Lynd Ward died in 1985: protected in Europe until the end of 2055. *Gods' Man* (1929) should be US public domain since 2025; not confirmed.
- [I] Study how they place light; copy no composition.
- **Thin:** I did not find good sources on 1930s–50s travel posters.

---

## 5. Legibility and access
- [S] Minimum text height at 1080p: **18 px PC, 26 px console**; scalable to 200%. https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101
- [S] TV guidance: 28 px at 1080p. https://gameaccessibilityguidelines.com/use-an-easily-readable-default-font-size/
- [S] Contrast 4.5:1 for text, 3:1 for large text, 7:1 in high-contrast mode. https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102
- [S] Small text is one of the biggest access complaints. https://gamedeveloper.com/design/legible-font-still-one-of-the-biggest-accessibility-issues-in-games
- [S] Handwritten text gets flagged as a barrier (*Venba*). https://www.familygamingdatabase.com/accessibility/Venba

**Rules [I]:**
1. UI text 20 px minimum. Print on a held document 24 px; handwriting 30 px. Check at 1280×720 as well.
2. `T` shows a plain transcript of the visible side, in Atkinson Hyperlegible. It also describes marks neutrally ("a line is struck through") and never says what matters.
3. The transcript exists only for sides the player has already turned up, so it does not skip handling.
4. No clue rests on colour alone. Inks need shape or label partners.
5. Options from the first screen: text size to 200%, reduce motion, reduce print texture, hold vs toggle, separate volumes, captions for meaningful sounds.
6. Everything reachable by keyboard; targets at least 32 px.

---

## 6. Fonts
[M] Each returned 200 from `https://raw.githubusercontent.com/google/fonts/main/<ofl|apache>/<dir>/<file>` unless noted, and I checked glyphs. **TR** = full Turkish set. OFL unless noted.

| Use | Fonts |
|---|---|
| Typewriter | **Cutive Mono** (TR), **Courier Prime** (TR), Xanh Mono (TR), **TT2020** (worn alternates; https://raw.githubusercontent.com/ctrlcctrlv/TT2020/master/README.md) |
| Forms, tickets | **Old Standard TT** (TR), IM Fell DW Pica (TR), Sorts Mill Goudy, Alegreya (TR) |
| Signs, headings | **League Gothic**, Familjen Grotesk, Bricolage Grotesque (TR), Smythe, Holtwood One SC |
| Rubber stamps | **Big Shoulders Stencil** (TR), Saira Stencil One, Rubik Dirt (TR) |
| Hands, one per person | **Cedarville Cursive, Zeyada, Over the Rainbow, Loved by the King, Mynerve, Marck Script, Bad Script, Kalam, Sedgwick Ave** (all TR); school hands **Borel, Playwrite** DE/IT/FR/GB (TR) |
| Transcript, UI | **Atkinson Hyperlegible Next** (TR), Lexend (TR), OpenDyslexic (npm, 200) |
| Special | Libre Barcode 39 |

- **Avoid, overused [I]:** Special Elite, Caveat, Homemade Apple.
- **Missing Turkish letters [M]:** Londrina Solid, Reenie Beanie, Homemade Apple, Beth Ellen, Mr De Haviland, Stardos and Allerta Stencil, Share Tech Mono, B612 Mono. La Belle Aurore, Nothing You Could Do, The Girl Next Door and Waiting for the Sunrise lack only `ı`.
- **Too thin at small sizes [M]:** League Script, Herr Von Muellerhoff, Mr De Haviland, Mrs Saint Delafield.
- Most lack `№`; draw it.
- [I] If handwriting is evidence, repeated letters look identical and expert players will notice. Add 2–3 jittered variants per letter, and make comparison clues rest on a drawn feature, not on telling two fonts apart.

---

## 7. What is weak here
- No sound was heard by a person. Typewriter key and tram recipes are poor matches; use recordings.
- Feel values marked [I] are starting points and need hands on a mouse.
- The *Kao* juice study and the *Sonniss* terms were read second-hand.
- No developer source for *I Am Dead*, *Escape Simulator*, *Gorogoa*; little on travel posters.
