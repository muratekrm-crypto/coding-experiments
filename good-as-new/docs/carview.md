# The car you see

`src/world/car/view.ts` draws one car from its state and its signals. It is never told the name of a fault: a sign that isn't in the numbers can't be seen, and a car without signs is a healthy one. Look at `bench/car.html`, where any cause can be brought on.

```ts
const view = new CarView(stage, spec, await loadCar(models, 'keklik'), { wears: ['taxi'] });   // joins the scene by itself
view.sync(run.car);                          // arrived or loaded: it stands there as if it had always been like this
view.react(event);                           // everything `game.drain()` says about this car
view.update(run.car, signals(run), dt);      // every frame, before `stage.draw`
```

Both the constructor and `sync` take as long as they take, which is for benches and loading. While somebody plays, the same work is done in steps, one or a few in every frame:

```ts
const makes = CarView.inSteps(stage, spec, models, { wears });   // makes.next() until `done`, and then `value` is the view
const paints = view.becoming(run.car);                           // what `sync` does, a part in every step; `sync` in the middle of it finishes at once
```

A car that rolls says so before `update`: `view.roll(turned, steer)`, in radians. How it dives and leans on the road is in the signals.

## Taking it apart

```ts
const part = view.take('rad_cap');           // the same object, dirt and all; it is now a child of the scene
view.put('rad_cap', part);                   // home again
view.twin('belt');                           // a copy that no longer changes, with all that hangs on it, for the old one beside the new one
```

`take` and `put` know bolts, too. They only move objects: whether a part is on is said by the state, so dispatch the act, and take what `part.off` names. A part of another slot of the same kind can go in; then the two change places. `whose(object)` says which slot or bolt a ray has hit, `sees(slot)` whether anything is in the way of seeing it, `rock(slot, −1…1)` moves what its bearing or joint lets move, `open(door, 0…1)` swings one of `doors` (`bonnet`, `boot`, `fl`, `rr` …), `load(who, { kg, x, z })` leans on the springs and `load(who, null)` lets go.

`at(name, out)` is the place of a node, a slot or a bolt **in the world**, wherever the part is just now. `leaksAt(slot, at, way)` is where water or gas leaves it.

## Inside

`loadCar` brings `<name>_cabin` along for the cars in `WITH_CABIN` (`view.ts`). What the simulation knows shows by itself. The rest is for whoever sits there to say:

```ts
view.light('radio', 1);                      // the scale of the wireless glows, 0 to 1
view.tune(radio.dial);                       // and its hand goes there; the numbers are those of `RadioSet`
view.move('steering', 0.4);                  // anything with two ends, 0 one of them, 1 the other: wheel, levers, winders, visors, key
```

`view.move` is at once, so whoever does it by hand moves it a little in every frame.

## What comes out of it

`gives` is refilled in every frame, and its entries are used again: copy what you keep. `key` stays the same from frame to frame, so a cloud can be followed. Draw what `kind` says; the keys are

| Key | When |
|---|---|
| `steam:<slot>` `jet:<slot>` `drip:<slot>` | water leaves there, by how hot it is and how hard it is pressed |
| `blow_1`…`blow_4` | a port blows, in the moment its cylinder fires |
| `spark_lead_1`… | a lead sparks to the metal beside it, only when it fires |
| `smoke:belt` `smoke:oil` | the belt slips, oil burns on the exhaust |
| `tail:white` `tail:blue` `tail:black` | breath of the exhaust, one push after the other |
| `heat:cover` `heat:manifold` | no light: air that trembles over hot metal |
| `lamp:<slot>` | the beam of a lamp, dimmer with the voltage |
| `dust:…` `spill:…` `burst:…` | a few seconds, after a bolt let go, something was drained or a hot cap was opened |

## Which number shows as what

| Number | Seen as |
|---|---|
| `belt.tension`, `belt.slip` | the runs hang and flap; marks on the belt fall behind the pulleys, then it smokes |
| damage of a bearing | what sits on its shaft goes round askew, three times as far as a hand could rock it |
| `dirt` of a clamp, `turn` of its nut | green fur, crumbs on the battery; it sits askew |
| `dirt` of a plug | the end that was in the fire is black |
| `push` of each cylinder, `shake` | one push each as it fires; a dead one leaves the engine to fall back |
| `spark` of a lead | a spark from the top of the lead to the head, more when wet; the crack itself only if `kinds.lead.shows` has `damage: 'cracked'` |
| damage of a hose, `water` | a split that opens; full of pressure it is hard, without it soft |
| damage of the radiator cap | its rubber ring crumbles away; scale round the filler |
| `gap` of a port | soot in a fan round it, puffs in time |
| `adjust` of a tappet, `turn` of its nut | with the cover off it hangs askew from its rod, and comes down late |
| `grime` of a region | oil, dust, soot, scale and water, thickest where it comes from |
| `needles`, `lamps`, volts | needles with weight, lamps that go dim |
| `odo` | the drums of the counter |
| `heat.ambient` | the thermometer on somebody's dashboard |

Two things are shown larger than they are, because nobody could see them otherwise: play in a bearing (three times) and the gap of a tappet (five times).

What swings comes to rest within a few seconds, exactly where a car stands that was just loaded. Glints on flat steel show it if anything still creeps.

What turns is shown as it is up to five turns a second. Beyond that it creeps slowly forward, so it never seems to stand still or to run backwards, and its blades are gone, down to their roots: a veil in their colour stands in for them. Never both, or it looks like torn tin. Hub, bolts and pulleys stay solid.

## Models

Everything goes by name: `slot:`, `bolt:`, `door:`, `node:`, `needle:` (`temp`, `charge`, `oil`, `fuel`, `speed`; turns round `userData.axis` between `userData.ends`, in degrees), `glow:`, `wear:`, `stay`, `engine`, the pulleys. A name no model has is no error; it stands in `missing`, and the bench page lists it.

- **Faces** (`faces.ts`). A slot may have children `is:<face>:<slot>`; a pack holds every name only once, so the slot stands behind it: `is:worn:hose_top`. A slot that has `is:new` shows exactly one of its faces: `broken` above 0.25 damage, `worn` above 0.55 wear, or above 0.25 damage if nothing is broken. What hangs on the slot itself is there with every face, and faces of a slot without `is:new` come on top of it. Whatever isn't a matter of wear and damage alone has a rule of its own in `WHEN`: `sooty`, `clogged` and `corroded` go by dirt, `port1` and `port4` by which way through a gasket has burnt, `soldered` by the patch. `NOT_YET` lists faces that a model brings and no number says yet; whoever gives the simulation that number adds the rule. Faces are drawn as they are, however far away; a face that shows over the whole thing, such as a worn seat, may bring coarser copies if its node says `copies: true`. `view.face(slot, name)` shows one whatever the car says, and null lets the car speak again: for benches, and for a part that nobody has in a car. Without any faces a part is painted and bent, by `kinds[…].shows`.
- **Tears** (`marks.ts`). The split in a hose and the burnt place on a lead are no part of a model. They are laid on the mesh that is drawn, not on the line measured through it: `Tube.skin` says how far out the rubber is, because a line cuts corners and in a hairpin the tear would lie inside. `tests/car-view/marks.test.ts` watches that all of them look outward, too: for weeks both were there and nobody could see them, because their triangles faced the engine.
- **Lamps.** A node `glow:<which>` is dark until its number says otherwise, and dim with a tired battery. `charge`, `oil` and `hand` on the board, `head`, `tail` and `plate` outside hang on `signals.lamps` and need nobody. `clocks` goes with the headlamps, and `cabin` in the roof is on while one of the four doors is open. `brake`, `turn_l`, `turn_r`, `taxi` and `radio` are known only to whoever sits at the wheel: `view.light('brake', 1)`. The side or the corner may follow the name (`glow:head_l`, `glow:turn_rl`), and `glow:turn` on the board blinks with either side. A slot `lamp_fl … lamp_rr` whose model brings no light gets a plain round one.
- **Dress.** What its owner has put on a car is a node `wear:<whose>`, and on a door that opens `wear:<whose>:door_fl` under that door. It is there only for a car made with `{ wears: ['<whose>'] }` (`wears` in `src/content/town.ts`), and so is a `glow:` in it.
- **Door cards** and anything else that belongs to the body but lies in the pack of the cabin say what they hang on: `userData.on = 'slot:door_fl'`. They are modelled where that is while the doors are shut; the view hangs them there before it does anything else. The dirt of the street stays off them.
- **What moves by hand** (`fittings.ts`) has `axis` and `ends` in degrees, or `slides` (a direction) and `ends` in metres, in its own space and counted from where it is modelled. `needle:radio` is one of these. With `stands: { hayri: 0.72, taxi: 0.04 }` it stands somewhere else in the car of each, by what the car wears.
- **The counter** is a drum for each number: a node with `counts` (the kilometres from one of its numbers to the next: 1, 10, 100 …), `axis`, and `step`, the degrees between two numbers. Modelled, it shows 0. The one that counts least creeps; each other one moves only while the one below it goes from nine to nought.
- **A thread that grows** has `shows: 'ambient'`, `reads: [-20, 60]` for the ends of its scale, and `axis` with `ends`: the shares of its modelled length at both. Its origin is where it grows from. Another value needs a line in `SHOWS`, and a name nobody knows is an error. (`fills` is something else: the docks a thing occupies, so nothing is hung where something hangs.)
- **Number plates.** The pack `plates` has a bare sheet and thirty-three pressed letters; `plateParts(shape, '91 KL 407')` in `src/world/car/plate.ts` sets them as a press would, for `mergeStill` to make one thing of. The body brings both sheets bare, so a car gets the letters alone (all that `plateParts` gives but its first part), onto `slot:plate_front` and `slot:plate_rear`.
- **Paint.** `car.colour` is what people say ("grey, once"). `paints.ts` knows what that is in paint; a new word needs a line there, or the car comes in cream, and `tests/car-view/paints.test.ts` says so.
- **Lumps** in the craft `plaster` on a hose or clamp grow with crust and fur. A cap's ring is whatever is `rubber`.
- **Hoses, leads and cables** need nothing: their middle line is found from the mesh, and they bend between what they hang on. Close up every side of their skin is drawn as four that bulge out to where the normals say (`rounder.ts`), so twelve sides in the model are twenty-four in the hand. That needs smooth normals all round.
- **The belt** only says what it looks like cut through (`strap.ts`): its edges, their crafts, how deep it sits. Around the pulleys in `userData.pulleys` it is laid by the view, a ring every 7 mm, so how many corners the model has along the way doesn't matter, and marks at one place of it are lost. The middle of each groove is where the node of its pulley is, and the pulley turns round its own Z.
- **Fans** need blades that don't hang together with their hub, or they stay solid at any speed.
- **Coarser copies** in a pack (`lods=(…)`, see `rendering.md`) are used as they are, and chosen by the millimetres they are off. They are found through the node they belong to and need no names of their own. Whatever bends a part (a hose, the ring of a cap, crust, the blades of a fast fan) bends all its copies, so a hose that has gone soft is soft from the door as well. Where a pack has none, they are made while the car loads (`coarse.ts`).
- **Bolts** need no copies. Of a bolt that is in, only the head is drawn, with the corners it has, and six plain sides once it is a few pixels wide.

## What it costs

All parts of a model are one skinned mesh, and the parts are its bones: a part moves, is painted or is carried off without another call. Bent and painted are only the corners of the part that has changed.

**What belongs to the model is made once, what belongs to the car is small.** All cars made from the same packs share one `Pattern` (`pattern.ts`, `drafts.ts`): the vertices and triangles of every batch with all simpler copies, how much each corner of a hose belongs to which end, the splits, scale and fur that nobody can see yet, and how far a drop of oil would reach. The graphics card gets it once as well. A car has of its own where its parts are, which triangles are drawn, the four numbers of colour and the four of dirt at each corner, and the corners of what can change its shape: those parts lie in a batch of their own, called `… soft`. The first car takes seconds of the processor, the next ones a thirtieth of that and 12 MB each, and 3 more for the lists of triangles once somebody looks at them from nearby. Nobody may write into a pattern or keep an object of a car in it: things in there are called by their names. `tests/car-view/beside.test.ts` puts a wreck beside a good car, and `cost.test.ts` weighs them.

**All of it is made in steps** (`steps.ts`): whatever takes long is a generator that says `yield` whenever it has done a little, and `atOnce` or `calmly` runs it to the end. No step takes longer than a fiftieth of the first car, some 5,000 for the pattern and 15 for each car after that (`making.ts`), and `cost.test.ts` watches that, too. Between two steps anything may happen, another car included. So nothing that is only borrowed, such as a vector at the top of a file, may be expected to be the same after a `yield`.

What is drawn is chosen once for every picture, by the pass of the stage over the whole scene, when hands have moved what they hold and the camera stands where it will be. Frames that nobody sees (`unseen.ts`) and cars that are hidden do without, and the first picture after them is as fine as if somebody had looked all the time. Only that is drawn which is in view, larger than a pixel or so, and not wholly behind one of the `curtains.ts`: bulkhead and open bonnet, wings, radiator, engine. `tests/car-view/curtains.test.ts` looks for anything that is left out wrongly. If more triangles are left than `MOST` in `view.ts` allows (140,000 on *high*, 90,000 on *medium*, 55,000 on *low*), all parts get a little coarser until it fits, so a richer model costs quality and never speed. Whoever leans over the engine sees neither the street nor much of the shop, and the car may have what those leave: 200,000, 160,000 and 120,000. It is given back on the way out.

Nothing is made later: smears, puddles in the filler, lit lamps, splits, cracks, crust, fur, studs and what lies loose are in the scene from the constructor on, invisible until their number says so. So `stage.prepare()` finds every program if the view is there before it is called, and nothing stops the game when a hose bursts. A `twin` is made when asked for, of materials that are there already. `bench/car.play.mjs` counts the programs before and after.

`detail = 'far'` leaves the outside of the car, in six calls at most, and nothing under the bonnet moves.

If another part of the game paints dirt that can be wiped, set `view.soils = false`: then only what belongs to the parts themselves, such as rust, fur and a black plug, is still painted here.
