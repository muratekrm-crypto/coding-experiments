# Small open things

What reports and checks turned up and nobody owns yet. The lead puts each into the brief of the task that touches the place, then strikes it here.

| What | Where it belongs |
|---|---|
| `Signals` has no turns of the propshaft, so noises with `sync: 'prop'` run free of the wheels | in the brief of 3.03 |
| What each node of a car is made of (`PIECES` in `src/audio/machine.ts`) should come from `CarSpec` as soon as there is a second model | 3.03b |
| Coil and washer bottle hang on the `bulkhead` in `slots.ts`/`metal.ts`, on the wings in the model. Only matters for sentences about places | 1.07 |
| `assets-src/cars/keklik/skin.py` belongs in `assets-src/lib/` before a second car is built | second car |
| The hand lamp seen from afar costs 460k triangles on low (limit 350k): simpler shapes for its shadow | 1.13 |
| Wet ground hardly looks wet: ripples, darker stone, long reflections | 1.18 |
| Two browser tabs share one autosave: the slip of 1.27 for it has never been seen on screen with a real second tab, nor the one for a storage that doesn't answer | 0.11 |
| Snow takes the treble out of the street, not yet out of the echo and your own hands | winter milestone |
| A cloudburst with everything on costs 7 % of a core for the street alone (limit was 6) | when frame time is looked at |
| Brakes, wheels, joints and `strangers` have no effect in the simulation yet | in the briefs of 3.03 and 3.08 |
| The glass on Sabri's thigh has a pale halo, a pale streak lies on the tile ledge behind him | 1.11 |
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
| Thin hair and fine relief turn into white specks on the knuckles and brows of somebody across the room, on Sabri's moustache too | 1.11 |
| Faces, as a stranger saw them (24 December, 16 of 16 read right): lower lids are heavy shells and make everybody a little sleepy; a grey shade over the upper lip; Fikret's beard is a grey-white haze; skin still half a computer's | 1.11 |
| The morning sun burns out whatever is light: a cream boot becomes a lamp, Zeyno's chin glows | 1.13 |
| A strict critic at the first build (24 December): the dashboard is cheaper than everything round it, gauges without numbers, a bare footwell, and bits of light where the old dashboard meets the new body | 1.05 |
| The same critic: water falls as white pellets instead of a stream | 1.18 |
| The same critic: headlamps are on and light nothing, not even the wall in front of them | 1.13 |
| The same critic: the knit of a jumper is so coarse that it looks like basketwork; the red hose and the rim of a wheel show their corners close up | 1.11, 1.07 |
| Hayri's left brow, raised all the way, may show a tiny speck of skin | 1.11 |
| The mist before the door (`MIST` in `src/world/scenes/onebolt.ts`) is there because the fronts across are simple; take it out with the real street | 1.14 |
| On `low` the one-bolt build draws 396,000 to 489,000 triangles, 350,000 are allowed (`node tools/budget.mjs onebolt --quality low`; it counted nothing at all until 0.18, whatever it said before) | 1.13, 1.30 |
| The second strict critic (24 December): every car has the same rust spots. A second car of the same model has to have had another life. (Number, rag, dish and bottle have been their own since 0.18.) | 1.17 (dirt and rust by seed) |
| The same critic: the steering wheel is lumpy and its hub is angular | 1.05 |
| The same critic: the mallet on the board can't be taken, though the radio next to it plays | 1.09 |
| The same critic: an engine screams for a minute and the old man only looks. After half a minute with nobody at work he has to say something about it | 1.12, 1.30a |
| The same critic: "somebody is waiting for this car", and nobody is there. No face, no money, no thanks but two toots of a horn | 1.30 |
| Children of one region of the furniture have to be merged before the shop stands in the game: 54 to 233 draw calls per view at noon, 288 with the lamp | 1.13 |
| The tarp over the car in the dark bay: the floor rule should take `solid` from `tarp-dark` and not the cloth itself | 1.13 |
| Chips on `wood_painted` look like camouflage on something as large as a pegboard, `weave` is coarse on tarp and rag | the lead, in `src/world/looks/` |
| After the first click in the shop has caught the mouse, the pointer is the middle of the picture, and what was clicked (the radio, say) lies beside it: turn the head there, softly | 1.30 |
| The third strict critic (24 December): the hanging hose has corners; under parts that lie on the cloth there is no shade of contact | hose 1.07, shade 1.09 and 1.12 |
| The same critic: the back of the shop is bare, the panes of the door are flat olive, the patches of brick look stuck on | 1.13, with the building of 1.02 |
| The same critic: hammers, drawers, compressor and pit do nothing when one clicks them. What can be reached has to answer, if only with a sound | 1.09, 1.13 |
| The same critic: the street is blank beige boxes | 1.14 |
| The same critic: the forearm bends oddly at the lower bolt | the lead, when 1.16 has been through the grips |
| The tiles of the old corner stood up to 9 mm clear of the plaster, and the sky shone through as a thin bright line, also in the paint of the car. `bead()` in `src/world/corner/set.ts` closes it. Look for the same in the new building, with a white sky behind it | 1.13 |
| At noon the light by the door burns out a chin, a glass of tea, a white notebook | 1.13 |
| All three people of 1.11 hardly touch the floor: no shade of contact under their shoes | 1.13 |
| Taking hold of small bolts, one uses the whole hand; two fingers would do | 1.16 |
| Things go back to the front panel on their own, without a hand | 1.16 |
| `onebolt-slips` failed once in four runs on a machine at its limit: "goes with the tab within 15 real seconds" | the lead, if it happens again |
| The chalk street behind the shutter (`src/ui/screens/farewell.ts`, `src/world/scenes/onebolt/leaving.ts`) was made for one bolt. It can stay as the way out for every car whose noise can be heard from the street | 1.30, 1.31 |
| A thumb over the ring finger, and a palm that isn't black (`thumb` in `sign.ts`, `lit()` in `sabri.ts`): every sign with a hand needs the same look from where the player stands | 1.12 |
