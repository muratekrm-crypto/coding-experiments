# Small open things

What reports and checks turned up and nobody owns yet. The lead puts each into the brief of the task that touches the place, then strikes it here.

| What | Where it belongs |
|---|---|
| `Signals` has no turns of the propshaft, so noises with `sync: 'prop'` run free of the wheels | in the brief of 3.03 |
| What each node of a car is made of (`PIECES` in `src/audio/machine.ts`) should come from `CarSpec` as soon as there is a second model | 3.03b |
| `assets-src/cars/keklik/skin.py` belongs in `assets-src/lib/` before a second car is built | second car |
| Snow takes the treble out of the street, not yet out of the echo and your own hands | winter milestone |
| Snow lies on the road (1.18), but the plane tree beside the shop still stands in full green, and roofs, canopy and cars have none | 5.03 |
| A cloudburst with everything on costs 7 % of a core for the street alone (limit was 6) | when frame time is looked at |
| Brakes, wheels, joints and `strangers` have no effect in the simulation yet | in the briefs of 3.03 and 3.08 |
| On `low` only 7 % of the triangles are left with one car and one man: every pack needs a coarser copy | 1.02 to 1.11 |
| A pack that changes its colours but not its shape is only noticed by `assets-src/light/<scene>.py --check`, not by the game: run it before every milestone | lead |
| The loop leaves the street through the arch (x −36) and comes back round the bend (x 32): both ends stay open for a car, also in the model of the street | 2.01 |
| `Signals.engine.spark` now has the points in it, not only the timing: the engine's voice must take it as "late and weak", and pops on lifting off belong to it (`live.pop`) | in the brief of 1.30; still 2.13 |
| Bearings, pump, weak cap and manifold can't be heard at the wheel (true to life). The drive must not promise that every fault is heard there | 2.13 |
| A lap takes 114 seconds with the light, not 80. If it feels long in 3D, shorten the straight, never the places | 2.13 |
| Clutch, valves, head gasket and starter will lift what an honest player earns by several hundred: raise `RENT` in `src/content/days.ts` when they come, and look at the table in `docs/days-logic.md` again | 4.04, 5.04, 2.21 |
| `tests/day/` costs 78 s of one core on a busy machine (about a fifth less since 24 December). Next: `cooling.stretch`, `waterLeaks` and `structuredClone`, which together eat an eighth | 2.21 |
| Bearings that were run dry are gone for good, and nobody can sell another engine for it yet: an exchange engine from the scrapyard, with a crane and a day's work, would be a story | 4.04, 5.04 |
| `boot_roller` and `tool_left`: taking the thing out beats every other way. The choice there is what you say and write on the bill; people and prices have to carry it | 1.31b looks at it |
| A minute beside an engine (`wipe`, `warm`, `wait`) and a lap cost 15 to 27 % more than before 1.25d. Measure again when the frame does everything | 1.30 |
| Şeref's radio, night from the street: the first sound comes after 49 seconds. `loose_tin` hardly differs between *clear* and *bad* | after the owner has listened |
| What a stranger made of the materials (24 December, 29 of 32 right): the pompon on the key looks like foil, asphalt like coal, plain sheet metal like grey plastic from outside, leaves like a crumpled lump, rust too orange and too lumpy, a mirror milky. Dusty, oily and wet haven't been looked at since the last changes to the crafts | pompon and mirror 1.05, asphalt and leaves 2.01, sheet and rust 1.07, dirt 1.17 |
| `assets-src/lib/pack.py` makes copies by share and counts borders of colour as errors. Two better ways exist, `building_copies.py` and `cars/keklik/coarse.py`: one of them belongs into `lib/`, with an error in millimetres | 1.07 or the first after it |
| White specks along brows, eyelids and knuckles of somebody across the room: with the new brows and moustaches they are left only where the lens is focused on something nearer (the bonnet in the one-bolt build), not at noon or in the evening | 1.13 |
| The morning sun burns out whatever is light: a cream boot becomes a lamp, Zeyno's chin glows | 1.13 |
| The same critic: the red hose and the rim of a wheel show their corners close up. (The knit is finer on Sabri, Hayri and Fikret, `finer` in `assets-src/people/near.py`; the crowd's jumpers still have the coarse one) | 1.07, 1.12 |
| On `low` the one-bolt build draws 396,000 to 489,000 triangles, 350,000 are allowed (`node tools/budget.mjs onebolt --quality low`; it counted nothing at all until 0.18, whatever it said before) | 1.13, 1.30 |
| The second strict critic (24 December): every car has the same rust spots. A second car of the same model has to have had another life. (Number, rag, dish and bottle have been their own since 0.18.) | 1.17 (dirt and rust by seed) |
| The same critic: the mallet on the board can't be taken, though the radio next to it plays | 1.09 |
| The same critic: an engine screams for a minute and the old man only looks. After half a minute with nobody at work he has to say something about it | 1.12, 1.30a |
| The same critic: "somebody is waiting for this car", and nobody is there. No face, no money, no thanks but two toots of a horn | 1.30 |
| Chips on `wood_painted` look like camouflage on something as large as a pegboard, `weave` is coarse on tarp and rag | the lead, in `src/world/looks/` |
| After the first click in the shop has caught the mouse, the pointer is the middle of the picture, and what was clicked (the radio, say) lies beside it: turn the head there, softly | 1.30 |
| The third strict critic (24 December): the hanging hose has corners; under parts that lie on the cloth there is no shade of contact | hose 1.07, shade 1.09 and 1.12 |
| The same critic: hammers, drawers, compressor and pit do nothing when one clicks them. What can be reached has to answer, if only with a sound | 1.09, 1.13 |
| The same critic: the forearm bends oddly at the lower bolt. The arms of 1.16 are new: look again with the strangers of the slice | 1.31, 1.32 |
| Taking hold of small bolts, one uses the whole hand; two fingers would do. Look again with the strangers of the slice | 1.31, 1.32 |
| The chalk street behind the shutter (`src/ui/screens/farewell.ts`, `src/world/scenes/onebolt/leaving.ts`) was made for one bolt. It can stay as the way out for every car whose noise can be heard from the street | 1.30, 1.31 |
| A thumb over the ring finger, and a palm that isn't black (`thumb` in `sign.ts`, `lit()` in `sabri.ts`): every sign with a hand needs the same look from where the player stands | 1.12 |
| The fourth strict critic (24 December, "thumbs up, narrowly"): one job three times over. Another owner, another body, another fault with every car is what M1 is for: check it again with a stranger as soon as the slice plays | 1.30, 1.31 |
| The same critic: what Sabri mimes happens behind the back of whoever works, who only hears a cough. Bent over an engine, one has to hear what kind of sign it is, or see it when one straightens up | 1.12, 1.30 |
| The same critic: bench, board and pit are beautiful and dead. Only the radio answers | 1.13, 1.30 |
| What is in the cars of the one-bolt build (`belongings.ts` there: six things for the key, five for the dashboard, four for the seat, and a dog that nods with the engine) can go to the real owners | in the brief of 1.05; 1.30 |
| The second stranger who read the faces of 1.11 (24 December; all twenty-four named as meant, seventeen the first time): the eyelids are smooth hard half shells, without a crease or a lash; Fikret's mouth is a pale slab with blotches round it, and as his face at rest already smirks, his listening, noticing and amusement look alike; both old men look worried at rest; Sabri's cap is a faceted lump like bark, and the yellow in his moustache is paint | 1.32, in `assets-src/people/kit/head.py` and the three people |
| Nothing in the game calls `noticed()` yet (what a hand, a nose or an ear tells: `src/content/words/noticed.ts`). The shop in words (`describe.ts`) and the views have to | 1.30a, 1.30 |
| A line that is nothing but a gesture (`seen` without `say`): the view shows the gesture for as long as a sentence, without a bubble, and nobody talks into it. Salih answers "That was me" in no other way, Perihan likes to let you wait | 1.27b, 1.30 |
| On the nineteenth day Sabri's own car comes in. What he says at the door and afterwards is his; how he tells it and how he pays is still anybody's | 3.09 |
| Nevzat's thanks are written and may never be heard, because his car seldom comes back quiet in twenty days | 4.06 |
| The wording of 1.29d's second round (strangers in a hurry, half the brackets) has not been read by a stranger yet | with the readers of 1.31b's second round |
| A stubby driver, sockets, the feeler gauge and chalk nearly vanish in the fist. Of the tools only the 10, the hammer, the pliers and a few others have been in a hand so far (since 1.16 and 1.16b also rod, spray, bottles, feeler gauge) | 1.17, 1.20 |
| A tool in the hand has at most 2,000 triangles. The patches (`tape`, `wire`, `tin`, `putty`, …) have never lain on the car itself. Four tools are over it | 1.20, 1.15c |
| Outlines of the tools at 60 pixels: about two in three are recognised by their shape alone; colour and lettering do the rest | accepted by the lead |
| The moments every job passes through had two to five lines for strangers; believing, shaking on it, taking and paying now have seven or eight. The offers (`shake.offers`) still have five | 2.22 |
| The shop in words still asks back at about one in five invented sentences ("let him drive", "is the battery charging?"), and somebody whose car is said to stand at home is then waved in | before the next round of strangers there |
| A leaking head gasket makes no bubbles in the water yet | 5.04 |
| The two new sentences of the papers ("Leave it till tomorrow", "That was me") stand in `SAYING` in `src/content/ui.ts`: they belong into `src/content/words/you.ts` with the rest of what one says | 1.30 |
| Nobody can own up to Şeref: the paper only has the nod. What the player says to a fence is a scene of its own | 3.07 |
| The third blind reader of the engine should get plugs and points closer up and lit: at 60 pixels the end that matters could only be read after enlarging | 1.07b |
| The engine's own list (1.07): the slot `valve` should say `under: ['rocker_cover']`; oily, white, nested, creamy and torn have no numbers of their own yet; the words for damage don't know coil, water pump, carburettor and fuel pump; coil and washer bottle hang on the wings | 1.07b |
| Turning the choke and the throttle by hand (`turn:choke`, `turn:throttle` in `keklik_bay`) isn't driven by anything; the new place at the belt (`bay_belt`) isn't used | 2.13 (choke), 2.20 |
| Some scenes of the director never came up in a hundred games of the bots | 1.30 looks which, and whether that is a pity |
| Thirty strangers have a wonderful line in `town.ts` (a magician on his way to a birthday, a goalkeeper of the second division, nine pigeons) and sentences anybody could say. Each needs one thing only theirs, seen and heard, before the first week is played: what they've brought, one habit, one answer | 2.22 a |
| "Hayri never came back, and I missed him" (whoever had sold him a belt he didn't get). People one has wronged should be seen again, if only through the gate | 1.30, 2.22 |
| Every car that passes in the street would carry the same number: `91 KL 407` is pressed into the plates of the far Keklik (`assets-src/cars/keklik/far.py`, pack `keklik_far`). The near one leaves the works with bare plates since 25 December and gets its number from `src/world/car/plate.ts`: do the same for the far one, or give it a handful of numbers and colours | whoever puts the first passing car into the picture: 2.14 |
| `hanger_broken`, `boot_roller` and `tool_left` can't be tried by hand yet: there is no dock behind the car or under it, and the exhaust and the boot have no metal that carries a sound | 2.20, 2.31 |
| The screw of the idle mixture turns and nothing happens: the simulation has no number for it, and the carburettor needs `frees: []` in `slots.ts` | 2.20 (`vacuum_leak` needs the screw) |
| How full a bottle still is isn't saved: after loading they are all full | 2.30 |
| `src/hands/touch.ts:114` measures a left arm against metal that hasn't been mirrored | whoever next touches `src/hands/touch.ts` |
| Pressing a bolt that something covers can send the hand to the part behind it | 1.31 (does a stranger notice?) |
| The blind test of the senses is still owed: a fresh agent gets the strips of rod, hand, soap and water and says in eight cases out of ten what is wrong | 1.31, or the lead before it |
| Soap on a gasket can hardly be told from soap on a sound one by ear alone, and soap on a thin pipe hardly shows in a still | 1.18, 2.20 |
| The clunk and pop stars and the *larger* setting of the paper sounds have never been seen in a picture | 1.30 |
| Trade: words for its events, part by part for the slice, properly for Rıza and Vahit | 1.34, 2.22 |
| Trade: how soon the torque wrench hangs on the wall depends on how freely a bot spends (a fifth of the tin). A person buys it when they want it: watch the first strangers | 2.28 |
| A hedge of the trade that wants to be seen: with `state.trade` a part can be `away` (`part.taken`) and a fitted one can come from anywhere (`why: 'none'`). The views don't know either yet | 1.34 |
| Lint in the light (`src/world/looks/motion/lint.ts`) is right when it moves; in a still at double resolution the curls look like small white scribbles on a hat, or on the ground before the gate. None in front of a face or of anything one looks at, and none outside in the sun | 1.13, 1.32 |
| Weather and steam (1.18): the water that a boiling radiator throws up can hardly be seen, and there is no shimmer of heat over an exhaust | 1.30, or the round after the next critic |
| The wipers have no rule in the simulation: they go with the running engine as soon as there is water on the glass (`src/world/weather/wipers.ts`). There is a knob for them in the cabin (`wipers_knob`) | 2.13 (a drive in the rain) |
| Nobody who hasn't read the briefs has named the sixteen strips of steam, smoke, sparks and drips yet (`docs/tasks/1.18.md`, check 2) | the lead, before 1.31 |
| The shop's budget with weather in it hasn't been measured in the whole shop, only by the parts: 5 calls and 15,458 triangles more on high, 5 and 7,788 on low | 1.30 |
| White cloth in the noon sun of the gate burns out: a bride glows like a lamp there, and one can't read the notes on her dress. The same light eats the faces near the door and the white boot of Hayri's car | 1.13 |
| Her father's calm, listening, trusting and seeing look nearly the same (1.11b). The hem that has been through the rain is hardly grey, and the note she unpins is pink on the dress and green in her hand | 1.30e |
| Everybody's head went through the glass of the open car door, and somebody whose game was loaded could walk his way twice: mended by 1.11b in `clips/car.ts`, `clips/places.ts` and `act.ts`. Whoever makes the next car has to measure `car.beside`, `car.pillar` and all `rear.*` places for it | 3.04 (the Fındık), 4.03 |
| One's own breath in the cold (1.18, `others` in `src/world/scenes/shop/gives.ts`): in a still of the second Monday it is a white ball of cotton at the chain, and the lead had to look into the code to learn what it was. It moves with every breath, so it may be clear when one plays. If not: thinner, larger, from the lower edge of the picture upwards | 1.30 (does a stranger say "it's cold"?) |
| The pack `tools` is asked for twice (`src/world/scenes/shop/hands.ts`: once by the old `loadModel`, once by `shop.models`), and before one can press *New game* 28 MB have been asked for, people and radio included. The title needs a tenth of that | 1.30, with the old `src/hands/model.ts` |
| `tests/cast/gaps.test.ts` (1.30c) takes seven minutes of a busy machine, `verbs/feel` and `verbs/arms` four each: whoever next changes one of them makes it cheaper, or half of it goes behind `--all` | 1.30c, 1.17 |
| Somebody from the crowd has a wreath of white hair that looks like a knitted bandage from behind | 1.11b looks which head it is |
| The small calendar on the back wall says 27 from the first day to the last, while the job card says 26 September (seen on 25 December) | 1.30: give its sheet the day of the game, as the plates have their numbers |
| When somebody asks for the old part, the three labels lie across his face (`12-pays-old` of `visit.mjs`) | 1.30 |
| A leaf of the calendar falls by itself while one reaches for "Tear off the day" | 1.30d, or 1.30 |
| Whoever stands beside a car that is about to go is made to step aside by five centimetres, and leaves what he was doing for it. Since 25 December he takes it up again, if something was still to come after it (`#steps_aside` in `cast/performer.ts`); a rap, a nod or a sentence with a gesture is cut off as before | 1.30c, when it next touches `#lets_by` |
| With people in it the shop draws more triangles than it may (1.15c, 25 December): 354,000 to 390,000 of 350,000 on low, 431,000 to 498,000 with two cars, 629,000 to 864,000 of 700,000 on high, where Hayri alone counts 214,000. On high a person needs a lighter copy as well | 1.30, 1.32 |
| The wheels of a car jump by a part of a turn when it stops | 1.30 |
