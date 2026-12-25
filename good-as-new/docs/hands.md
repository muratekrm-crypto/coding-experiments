# Working with the hands

Code: `src/hands/`. Try it: `npm run dev`, then `/bench/hands.html`. `?done=2` opens the line, `?done=50` starts with a practised hand. Keys 1 and 2 (`?way=pull|turn`) choose between pulling and going round.

Six bolts, the alternator and its belt, all of them the real ones in the real bay, found by node name. Behind them are the rules of `src/sim` through its commands `bolt.turn`, `part.off`, `part.on` and `part.adjust`. This is how it works.

## A pull

Press on a bolt and pull the way the spanner should go, about the length of a thumb. Within 70° of the right direction the pull counts in full, and the other way is the other job: a tight bolt gets tighter. On an empty hole or a bolt in the tray a press brings the bolt and runs it in.

**For every bolt one way always undoes it and the opposite one does it up**, tight, snug or loose. Both are measured against the handle in the middle of its arc (`work.middle(bolt)`), never against how it happens to lie. **A pull begins where the hand is.** Before the press the handle lies in the middle of its arc, with room both ways, so the ring stays on and the hand never goes against the mouse. One that was left near an end by the last pull is set anew at the press, before anybody pulls. After a dozen pixels it is clear what is meant (`PULL.means`). A pull that was over before the ring sat is carried out all the same. Only along the handle nothing turns: there the hand slides on the shaft, and one hears it. `tests/hands/senses.test.ts` pulls all six in eight directions.

**Over an empty hole it holds as well.** Resting there, a press alone or a pull that does up brings the bolt. The first clear pull counts, and when that is one that undoes, the errand is broken off: a bolt that isn't in the hand yet stays where it lies, one that is goes back into the dish, one on its way in turns round and comes out. Then the ring ticks once on the bare hole (`empty` in the notes): nothing there. A line that undoes ticks on every empty hole it passes and goes on. A bolt taken out of the dish and carried to its hole goes in, whichever way that is. `tests/hands/empty.test.ts`.

Belt and alternator are taken with the bare hand. Resting the cursor on them is enough for the hand to put the spanner away.

## A pull that goes on

Press, pull the first bolt and, **without letting go**, draw on over its neighbours: they do what the first one did.

- **The pull says which way.** The first clear pull (3 cm) decides between out and in, never how tight the bolt is. So it also works from a bolt that is half tight or has a tired thread. Starting back over the bolt isn't a change of mind, a quarter of a second of pulling the other way is. An empty hole listens to the pull like any other; without a clear one the line brings bolts.
- **It begins where nobody pulls any more:** 10 cm out and more than 60° beside the pull, or straight on, over another bolt at least 24 cm away (12 cm for doing up). A hand that shoots past the mark when a bolt gives therefore takes nothing with it, not even `housing_bolt_1`, 20 cm from `alt_arm` and right in the way of its pull. Until then everything is the pull it always was, also when the cursor passes over a neighbour. Neighbours passed on the way count once the line has begun.
- **Out:** each one cracks and runs out, one after another. The two that the belt pulls at only get loose.
- **In:** each one is run down to 0.8, where it begins to feel hard. The last nip of each is a pull of one's own.
- **From the thirtieth of a kind** a second line over bolts that sit does that last nip as well (`LINE.nips`), each a little differently (`LINE.differs`). It feels nothing on its way: a tired thread goes in it without a warning, which a pull of one's own would have given.
- What is that far already is left alone, and the hands finish what was drawn after the button is up. The next press on a bolt takes them off the rest.
- **It opens with the third bolt of a kind.** `hands.practice` is the number of bolts done; the game sets it from what it has stored for that kind of bolt, and it counts on by itself. Before that a long pull is just a pull.

It lives in `line.ts`, its numbers in `LINE` in `feel.ts`.

### In numbers

The same scripted person, seconds and pixels of mouse for each bolt. "Practised" is the hand after fifty bolts and a person who is a third quicker. The first two lines are six bolts one by one, those after that one line over all six.

| | First time | Practised | Tightness after |
|---|---|---|---|
| one by one, out | 1.07 s, 494 px | 0.75 s | |
| one by one, in and tight | 1.59 s, 357 px | 1.17 s | 0.79 to 1.06 |
| **line, out** | 0.81 s, 259 px | 0.60 s | |
| **line, run down** | 0.61 s, 264 px | 0.46 s | 0.78 to 0.80 |
| the last nip, one by one | 1.02 s, 285 px | 0.77 s | 0.97 to 1.08 |
| line over three half tight ones, pulled out | 0.77 s, 410 px | | all out |
| the same three, pulled in | 0.59 to 0.65 s, 327 px | | 0.78 to 0.80 |

"First time" is a beginner for bolts one by one, and somebody with two bolts done for a line, because that's when it opens.

A line saves a fifth of the time and half of the mouse on the way out. On the way in it saves no time, 1.63 s against 1.59, because the last nip needs the hand to come back to every bolt; what it gives there is bolts that sit first and are tightened after that, as one does it with a real part.

### Going round

`ways.way = 'turn'`: press and go round the bolt; the ring lifts and sets down again by itself where there's no more room. It's for setting something **to a place** (1.16: the distributor by its body, the idle screw), and for nothing else. For undoing bolts it is slower than a pull (1.23 s, 678 px) and one doesn't feel the crack come. It has no line. Going round counts from 7 % of the picture's height away from the bolt (`ROUND` in `ways.ts`).

## Two hands, and a picture that stays free

One looks past one's own arms at the thing one is working on, so they get as little of the picture as possible. `src/bench/cover.ts` draws them into a small picture and counts; `tests/hands/arms.test.ts` holds them to it.

| Six bolts out and in again | Before | Now |
|---|---|---|
| hands and sleeves, on average | 15.9 % | 7.4 % |
| nineteen of twenty frames are under | 30 % | 10.7 % |
| frames over 15 % | 49 % | none |
| the worst frame | 33 % | 12.5 % |
| in front of the belt | 29 % | 0.6 % of the frames, in passing |
| in front of the next bolt | | 2 % of the frames, in passing |

With a finger on the belt or a hand on the alternator it is 7.3 % on average and 9.4 % at most.

- **The nearer hand does it.** A bolt has a grip for the right hand, the left one, or both (`grips` in `bay.ts`). In this bay each has just one: `radiator_bolt_2` and `shield_screw_1` belong to the left hand, the other four to the right. Where a bolt has both, the hand that's working goes on, so a line doesn't change hands twice. Jobs without a tool are always the right hand's.
- **A line that crosses the middle** changes hands once. As soon as the line has touched a bolt of the other side, that hand comes in from its own edge, with its own spanner of the right size, and waits two fingers above it. When the first hand's last bolt is out, the second one is on its bolt two frames later (one hand alone takes 16 to the next), and the first goes back to its edge.
- **The shoulder leans** (`lean`) so that the arm takes the shortest way out at the side, level with the wrist or below it.
- **An arm comes in from below or through the lower two thirds of its side**, and an elbow one sees isn't above both that and its hand. From higher up it would be somebody else's. `leaves` in `reach.ts` makes that dearer than everything else together, so whoever looks for a way to do something keeps to it by themselves, or leaves it to the other hand. On the way from one thing to the next `limb.ts` sees to it (`#hang`): the elbow hangs down as far as it takes, whatever `lean` and `elbow` a verb has asked for.
- **A fist is at the far end of a spanner**, right before the free ring: there the force is, and one sees the ring on its bolt. Of 77 bolts of the car, from all three sides, 75 show at least half of it when a pull begins.
- **The sleeve gets slimmer the nearer it comes to the eye.** Nobody notices, everybody sees more.
- **A way passes over what is in between.** Before it sets out, a hand tries its way against the triangles of the bay and bows it up or aside as little as it takes, but never close to the eye (`#findRoom` in `limb.ts`).
- **A hand with nothing to do** stays where it was for a moment, then rests low at its own edge.
- The left arm does its sums in a mirror (`limb.ts`) and has a hand of its own, with a watch and the pale mark of a ring.

- **They belong to the eye** (`presence.ts`). On the way in nothing is seen of them until 60 % of it, then both come up from below, each at its own edge, whatever they did last. On the way out they sink within the first fifth, before anybody could see where a sleeve ends. Whatever they still held is back where it belongs.

## Something heavy in the hand

The fingers go round a part: each closes until it touches (`ROUND` in `part.ts`), the thumb on the near side, the others on the far one, and nothing is lifted before they are there. Its weight pulls the hand down two centimetres, turns the part a little in the grip and tips its heavy end forward. It is laid down on its ear, rolls over by a finger's width inside the hand, lies still, and only then do the fingers open.

## The hands themselves

`hands.wasm` has both: skin, sleeve, 21 bones each. `living.ts` is one of them: it breathes, its tendons and knuckles follow what it does, and it wears its `wear`: oil, soot, dust, what no soap gets out, heat, cold.

- **Grips** are written as bends of joints (`grips.ts`) and closed round the real thing until skin meets it (`closing.ts`). That takes too long for a game, so the result is kept in `rounds.ts`, by the name of the grip and the thing. After a change to a grip or a bone: `node tools/hands/rounds.ts [name…]`. `holds.ts` has what the game uses of them, each with the place in the hand where the thing is.
- **Blood** (`skin.ts`): a fist that pulls hard is pale at its knuckles, and past "tight" the rest of the hand flushes. `limb.hand.tight` goes from 0 to 2 for that.
- **Dirt** (`dirt.ts`): every note of the work leaves something on the hand that did it. After two bolts one sees it at the finger tips, after an engine nearly everywhere.
- **The cloth on the wing** (`wiping.ts`): a click on it wipes both hands in under two seconds. What was on them is on the cloth. As long as the alternator lies on it the click is for the alternator.

## Hands somewhere else

At the window the left hand turns the key and holds it against the starter, and pulls the knob of the lights. Before the car they take bottle, dish and cloth out of the way, the right one goes up to the bonnet, comes down with it and lies on it for a moment, or pushes it up from below.

`hands.elsewhere.start(act)` does that (`elsewhere.ts`). An `Act` says which hand, from which dock (`stand`) and, each step, where it should be: `arm.puts({ where, at, part, back, hold, closed, shoulder, elbow, quick })`, all of it as the world counts, but for the shoulder, which is seen from the eye so that it stays out of the picture. A hand that has arrived goes along with whatever moves (`arm.left` is what is missing). When `step` says `false` it goes back to its pocket. When its owner walks off, the act is over and the arm goes with the eye, out of the picture on the first fifth of the way (`frame(rig)`), so nobody ever sees one that hangs there alone. Whatever is done from a dock begins there too: `scene.swing(false)` first takes them to the front of the car, and only then the bonnet goes up under a hand. **Rules change when the hand is there**, never at the click: see `Switching` in `onebolt/switching.ts`, 40 lines that can be copied. Scripts still have `scene.use('key')`, at once and without a hand.

## One bolt, on paper and on the bench

Frames of 1/60 s from the crack, which is heard first: `crackLead()` before anything jumps.

| | Hand and tool | Bolt | Engine, eye | Sound |
|---|---|---|---|---|
| −24 | the ring comes down | | | |
| −14 | meets the head, half a millimetre of give | | | `spanner.fit` |
| −13 | handle bends, the hand falls behind the cursor | | leans up to 1.7 mm | `bolt.creak` climbs |
| −6 | trembles | holds on | | |
| 0 | | | | `bolt.crack`, its first tick |
| 2 | springs past straight | jumps 15° and more | swings back, flecks fly | |
| 4 | | | the eye feels it | |
| 8 | waggles once for each turn, winds back | spins up | | `bolt.spin` |
| 28 | flicks | leaves the ring | | |
| 50 | on its way to the next | falls into the tray, stays as it fell | | `bolt.tray` |

All numbers with their reasons are in `feel.ts`. Nothing is played from a recording: hand, handle, engine and eye are springs with a different pace each, and the tray has a small simulation of its own (`dish.ts`).

## How tight, without a word

| Turn | It feels like |
|---|---|
| under 0.8 | the ring moves on easily, the creak is low |
| 1 | a tiny give, the engine settles back a hair, then the handle bends and nothing moves |
| 1.1 to 1.4 | the bolt begins to move again *under* the load, the creak climbs, handle, hand and engine tremble. It takes a second at least and twice the way. **No pull goes further than 1.15 by itself, however long and hard it is:** what is beyond that takes another pull on a bolt that is tight already, and somebody who hangs on it for a second. The first strangers ruined a thread with one long pull and didn't know why |
| 1.4 | it gives, all at once. From then on it hangs crooked in its hole, stands three millimetres out, and a bright curl of metal sticks up beside it (`GONE`). One that is taken out and put back is whole again |

**All of it can be seen without sound** (`SHOWS` in `feel.ts`, all of it in `#feel` of `work.ts`): the harder it gets, the higher shoulder and elbow come over the spanner. At 1 handle and hand stand still while the mouse goes on, two or three crumbs jump off the head, the knuckles are pale and the sleeve trembles. Past 1.1 the hand flushes, the spanner moves again and all of the arm goes after it.

A **seized** bolt creeps before it cracks, and a pull that was broken off counts. A **tired thread** never gets hard: the bend stops growing while the ring goes on. That's the warning.

## Putting it into the game

`src/bench/hands.ts` is the whole of it in one file, with light, sound and cursor. What a scene has to do:

```ts
const [bay, body, hands, things] = await Promise.all(['keklik_bay', 'keklik_body', 'hands', 'hand_first'].map((name) => loadModel(`${base}assets/packs/${name}.wasm`)));
const machine = new CarMachine(game, 'aylin');                  // the car in your own game, already dispatched
const player = new Player({ /* … */ docks: [DOCK], aim });      // DOCK from hands.ts is the place to lean in
const both = new Hands({ stage, packs: { bay, body, hands, things }, player, foley, machine });   // `things` has the spanner
both.practice = 0;                                             // bolts of this kind done so far, from your save
loop.on('input', (dt) => { player.frame(dt); both.frame(dt); });   // in this order: the hand answers in the same frame
loop.on('sim', (dt) => both.step(dt));                         // 1/60 s
```

| The player | What happens |
|---|---|
| presses on the belt and holds | a finger pushes it as far as `press` in the rules says, across the view and towards the engine, with the hand on the far side, so that nothing hides the bend. Meanwhile the eye leans in by a third (`rig.lens`). `machine.give()` has the same in mm; 8 to 13 is right. At 1280×720, 25 mm are 35 pixels, 12 are 17 and 4 are 6 |
| looks at it | without a finger a slack one hangs, one that is right is straight; a tight one trembles for a moment when it is let go |
| undoes `alt_arm` and `alt_pivot` | they stay in while the belt pulls at them, and loose is enough to lever. A second pull runs one out to its last threads (`TURN.hangs`): it stands off, hangs a little crooked and still holds. Only a third takes it off, so nobody loses a nut because they wanted it a bit looser |
| drags the alternator to the right, or left | levers it out, or lets it in, and an engine that runs meanwhile sounds like it (`car.lean`, up to 20 times a second). From a slack belt to a right one is about 50 pixels, in small steps |
| leans on it while a bolt still holds it | it turns by a hair about that bolt: held by the lower one its top moves, held by the upper one its foot, by both hardly anything. Every bolt that holds creaks from its own place, its head gives with every jerk, and flakes of rust jump off it towards the eye, most of all from the seized one. After six tenths of a second the hand slips off, and takes hold again for a new pull (`HELD` in `feel.ts`) |
| lets go of it after that | the hand goes on by itself to whatever still holds it, the upper bolt first, and feels each head over with one finger: it gives, creaks and sheds a few crumbs (`finding.ts`, `FINDS`). That is how somebody who has undone one of two learns of the other. Any press comes first. Beside a belt that runs the finger only points: set `belting.runs`. **For a bolt that hides behind something the head goes after the finger**, shoulders and all, until one sees what the hand has found, and stays there for as long as somebody works at it (`craning.ts`). `CRANES` in `feel.ts` has the way for each such bolt; try one with `tests/hands/craning.test.ts`, which counts how much of its head is seen. The bolt keeps its place in the picture while the eye moves, and with *cuts instead of moves* the eye stays |
| puts a bolt back in | it is run in to where the alternator still moves, and stays there however far that press pulls. A pull of its own makes it fast |
| does both up | the belt stays as it was set |
| takes a bolt out altogether | the alternator falls back, and stays there |
| presses on the cloth | hands are wiped on it, `hands.wipes(ray)` says whether that is what a press would do |
| presses on anything else | nothing, unless the scene says so in `onAct`: `hands.touch(hands.under(ray))` taps it with a finger, and it sounds like what it is |

`tests/hands/job.test.ts` does exactly this job in a game with `belt_slack`: 35 mm before, 10.6 after.

- **`Hands` brings its own bay and body** and puts them into the stage. Don't draw those two packs a second time.
- **`CarMachine` calls `game.drain()`** whenever it turns something, so what it heard is in `machine.said`. Drain your own news before `hands.step`, or read them there.
- **Bolts are read from the game once**, when `Hands` is made. The belt and the alternator are read all the time, so another `car.break` on the same car is seen at once. If the game itself moves a bolt, set `bolt.thread.turn` of that one in `hands.work.bolts`.
- **Dish and cloth lie as somebody has put them down**, and nobody does that twice alike: `hands.bay.lay({ cloth: { x, z, turn, towel }, dish: { turn } })` for every car and every visit, before it is seen. What was wiped into the old cloth is gone with it. `frontOf(nth, again)` in `onebolt/car.ts` rolls it, with the bottle; the number on the tin plate under the bonnet (`numberParts` in `src/world/car/plate.ts`, node `type_plate_number` in the pack of the bay) belongs to the car and never changes.
- **For scripts:** `hands.point('alt_arm')` is a place in the world for `hit`; `alt_arm+0.15` is fifteen centimetres further the way that undoes it, as the player sees it: that is what counts of a pull, however slanted the handle's way lies. `hands.work.notes` says what happened and when. `bench/hands.play.mjs` has the whole choreography to copy from.
- `src/hands/model.ts` is a loader for skinned packs of its own, from before `src/world/render/model.ts` could do the same. One of the two can go.

Where to change things:

- `machine.ts` is the only place that knows the rules. It sends commands and asks what is possible; `Hands` never decides that a part may come off.
- `bay.ts` has the table of bolts: size, what it shakes, and for each hand the arc in which the handle has room. **A new bolt needs a line there.** Arcs and shoulders were searched with `tests/hands/clearance.ts`, which counts how many edges of hand, sleeve and spanner are inside metal.
- `work.ts` runs one bolt after another from orders or from a pull and says which hand does it; `limb.ts` is one arm with its own spanners and gets it there; `ways.ts` is nothing but gestures, and `line.ts` knows when a pull has become a line.
- **The finger on the belt**, for whoever draws a hand to it: `belting.where` is where its tip is, `belting.way` the way it pushes, `belting.depth` how far it has the rubber out of its line, in metres, all of it in the world. `belting.tests` is true while it is on it.
- **`belting.calm = true`** keeps the eye from leaning in, for players who want a calm picture. Then the belt shows 1.5 times what the rules say, and on the screen it is the same (`BELT.shows`, `BELT.lens`).
- `belting.ts` and `part.ts` are jobs for a bare hand (`job.ts`). A new kind of part is a new job.
- `hands.practice` makes the hand quicker, never the bolt: ways get shorter by up to 42 %, load, crack and flight stay.

## How a verb hooks in

Everything above is one bench with six bolts of its own. On the real car the same hands work on what `CarView` shows: `src/hands/verbs/`. Try it: `/bench/verbs.html` (`?at=bay_left`, `?cause=belt_slack`, `?done=5`, `?run`).

```ts
const rules = new CarRules(game, 'aylin', hear);                 // the only door to the simulation; hear(event) gets its news
const hands = new Verbs({ stage, view, models, packs: { hands, things, tools }, player, foley, rules });
equip(hands);                                                     // every verb there is: verbs/all.ts
player.docks = hands.docks;                                       // bay_front, bay_left, bay_right
loop.on('input', (dt) => { player.frame(dt); hands.frame(dt); }); // in this order, all of them
loop.on('sim', (dt) => { hands.step(dt); game.tick(STEP); });
loop.on('view', (dt) => { view.update(car, signals(run), dt); hands.show(); });
```

**A verb is an object with a `grab`** (`verb.ts`), and `knock.ts` is the smallest one, to copy from. Put yours into `equip`. At every press the hands look what the pointer is on and ask the verbs, the newest first, until one doesn't say `null`:

```ts
class Tap implements Verb {
  readonly id = 'tap';
  grab({ slot, at }: Under): Doing | null {
    if (slot !== 'battery') return null;                          // not mine: the next one is asked
    this.#work.start(new Tapping(this.#work, at));                // the hand sets out in this very frame
    return { pull: { spec: { axis }, move: ({ along }) => …, end: () => … }, click: { spec: {} } };
  }
}
```

- **What a verb gets, and when.** `frame(dt)` once a picture, after the player has moved and before the bolts are looked for. `step(dt)` 60 times a second, before the hands move. `show()`, without a `dt`, right after the car has moved by itself (`view.update`): only what is put onto the car there is seen.
- Of `packs`, `hands` are the arms, `things` is `hand_first` with its spanner, and `tools` is `tools`, the roll of the shop: driver and bar come out of it. What your verb needs besides is loaded by whoever makes the verb.
- `Under` says what is there: `slot` (the part, null for body, dish and cloth), `at`, `out` (away from the surface), `stuff` (for the sound), `far`, `lies` (it's off the car), `gap` (a part that lies on the cloth and belongs just there). It is the nearest thing an eye sees, and what has come off is in nobody's way (`metal.ts`). An empty place counts as long as one sees it: not behind something else, and what lies more than 4 cm behind the place is meant instead of it. Where two things are missing in one place, the one that sits deeper comes first, the rotor before its cap.
- **Feeling comes before doing.** A verb with `feels = true` only asks how something is (a palm on it, a thumb, two fingers at a pulley). It gets a press first, and as soon as somebody pulls further than 4.5 cm it is told `cancel`, and the same press goes on with the verb that takes the part off: nobody has to choose a mode. One that needs a long way itself, such as turning a pulley, says so with `stays(report)`. Where something lies or is missing it's the other way round.
- What `grab` gives back is one entry for each gesture the press may still become, with the `spec` that gesture takes (docs/controls.md). The one that can only be itself wins, `click` is what's left. **Say what you take, do it at once**: a press without an answer in the same frame is a bug, and `tests/verbs/ground.test.ts` presses everywhere to find it.
- **The hand itself is a `Job`** (`job.ts`): `step(dt, into)` says where wrist and fingers want to be, `leave()` lets go. `work.start(job)` ends whatever it did before. `Touch`, `Part` and `Wiping` are jobs. `side` says which hand. What the other one does meanwhile the same job says in `other(dt, into)`: the finger on the belt while the bar pulls (`lever.ts`). `work.then(job)` is what the hand does of its own accord afterwards, and there is room for one.
- `hover` is where the hand waits (a `Hint`). **It must be the same whether something is wrong there or not**, and it must be there wherever `grab` takes a press: a hand that only comes where it helps tells where the fault is.
- **A thing in the hand** (a spray can, a driver, the jug) is a verb with `tool: 'spray'`. `hands.take('spray')` puts it in the hand, `null` or Q (`putDown`) puts it away. As long as it's there, all presses belong to the verbs with this `tool`, bolts too.
- Rules are changed by `rules` alone: `act(command)` gives `null` when it was done or `{ why, stops }` when something is in the way; `stops(slot)` asks without trying. Nothing is stored in a verb that a save would miss: `recall()` is called after every load and for every other car, and has to be able to begin from the car alone. So read `verbs.view`, `verbs.models`, `rules.spec` and the place of the car there or when you need them, never in the constructor: there may be no car yet. `leaves()` is called before the car goes: give back what you took out of it, and forget it.
- What moves on the car while a hand has it is taken with `view.take(name)` and given back with `view.put(name)`; for pushing something that stays where it is there is `view.rock`. Do it in `show()`, which comes right after the car has moved by itself. `moved()` says that dish and cloth lie on another side now.
- `point(name)` gives scripts a place of your own. All others have names already: every bolt (`alt_arm`, `alt_arm+0.15`), every slot (`battery`, where one sees it), `dish`, `cloth`.

### Another car

One pair of hands does for the whole game. Make it once, and tell it which car is in the bay:

```ts
const hands = new Verbs({ …, view: null, rules: new CarRules(game, '', hear) });   // nobody is there yet
hands.on(view, 'aylin');             // once the car stands: any CarView, any place, any CarState
player.docks = hands.docks;          // they stand where this car stands
hands.on(null);                      // before it rolls out, and before `car.leave`
```

- **What somebody was in the middle of they put down first**, as Q does: a part in the hand has come off, a bolt that was on its way out is out, the bar has let go. That still goes to the old car, so both have to be in the books when `on` is called. If a save has been opened (`rules.game` is another one), nothing goes anywhere.
- **Nothing of it is known of the next one**: what was found by feeling, how far a head leaned, which spanner lay ready, what lay on the cloth. The old car has everything back that belongs in it, and may be shown to the next owner. What the hands have learnt (`work.kinds`), the dirt on them and what they do elsewhere (`hands.elsewhere`) go on.
- **On `null` nothing answers** and nothing is drawn, dish and cloth neither: they lay on the car. `hands.bench.dish` and `hands.bench.cloth` are two meshes like any other. Show them, or put them on the trolley, as you like; the next car has them where they belong. The trolley is yours: `hands.surface('trolley')` is the middle of its top, and stays where it was.
- Whoever leans in at the old place when another car comes to it has the hands back at once. If it stands more than 25 cm away, they have to leave (`player.leave()`) and lean in there.
- Cars of another kind are `hands.on(view, id, models)`.
- **It costs** 5 ms, and about 15 on a machine that has three times as much to do as it can. What takes long, the cloth that falls over the wings, is done once for a kind of car, when the hands are made: up to half a second. For another kind do it while it loads, with `hands.bench.know(models)`. How a hand gets a spanner on each bolt is found out as before, 2 ms a frame while somebody walks up to it.

`tests/verbs/cars.test.ts` has twenty cars in two bodies, and somebody in the middle of something each time one goes.

**Tests:** `tests/verbs/lab.ts` is the whole thing without a browser, in the same order as above: `const l = await lab({ game: arrived('belt_slack'), at: 'bay_left' })`, then `l.go('alternator')`, `l.browser.down()`, `l.step(0.5)`, `l.sounds`, `l.events`, `l.reload()`.

**The ground does these by itself**, for every verb: hands come up when somebody leans in and sink when they leave; they, dish and cloth go along to another side of the car (`places.ts`, `stand.ts`: `asSeen` turns a direction that was measured in front of the car); smudges, breath, shaking and flecks; the bolts.

**Bolts** come out of the car's own table. `bench.ts` makes a spot of each one, `grip.ts` finds out how a hand gets a spanner on it: it tries handles all round, leans and elbows against the triangles of the car, and takes the one with a straight wrist, an arm from its own side and nothing in metal; where only bad ones are left it takes a tube. It is asked again when something near has come off or somebody stands elsewhere, a few milliseconds a frame before anybody wants it. A bolt no hand gets at from here (`verbs.reaches`) isn't offered. One that hides is none either until a finger has been on it (`verbs.finds`, `finding.ts`): then one knows where it is (after a load, too, if it lies in the dish or its part is off), and the head leans over for it by itself (`peeking.ts` finds out how far, for every bolt there is). Where it ends up nearly right above, it nods and doesn't turn, or the picture would swing round the bolt (`steadied` in `craning.ts`); and a pull is measured as one saw things at the press, so a head that goes over meanwhile never counts as pulling (`#across` in `ways.ts`).

A bolt is meant within 5 % of the picture's height, within 3.4 % if it sits on a part one could take hold of, and within 2 % beside a part it has nothing to do with (`CROWDED` in `ways.ts`). A line takes only what is of the same kind and holds the same part, so nobody loses a nut of the intake while they undo the cover. Neighbours that stand within a hand's breadth are reached on the way back: pull, and go over them.

Once in a hundred a bolt misses the dish (`slipping.ts`). It hops from one thing to the next, each hop is heard where it is, and where a hand gets at it, it is picked up there. From everywhere else the next one comes out of the tin. For a save it lies in the dish.

**Parts** (`pull.ts`). Everything that has a slot, is no bolt itself and isn't fixed for good is a `Thing`: `shapes.ts` finds out how big it is, how it is held and how it lies, `hold.ts` how fingers close round it. Press and pull: it rocks as long as it sticks, gives with a pop and is in the hand. What still holds it is shown by a finger, what is in front of it is knocked against. Let go and it is laid on the cloth, in the order in which things came, or on the trolley or beside it when it's too big (`tray.ts`). A click on it, or on the place where it's missing, puts it back; whoever keeps the button down gets everything back, the last one first, until a decision is theirs. Things of one kind fit in each other's place. A part that is its own bolt (a plug, a cap) comes out of the dish instead: where another hole of its kind is empty too, the hand holds it over the one the pointer is at until somebody lets go (`swapping.ts`), so plugs 3 and 4 change places as leads do.

`equip()` gives back these `Parts`, for whoever owns the shop around it: `parts.bring(slot, grade)` puts a new one beside the old one on the cloth, and the one that is put in is `part.fit` or `part.on` for the rules. If there is no room for both, the old one goes to the trolley; a new cap or plug lies in the dish. It isn't in a save as long as nobody has fitted it: whoever keeps the boxes brings it again after a load; `parts.gone(slot)` when an owner or the box has the old one; `parts.remind()` before the bonnet comes down: if something still lies there, a finger taps on it, and it says `true`.

### Senses

What fingers feel, an ear hears and a bottle shows is one thing more (`senses.ts`), made once after `equip`:

```ts
await sparing;                                                      // src/world/fx/sparse.ts
const senses = new Senses({ verbs: hands, stage, tools, shelf, graph });  // tools: the hands' Model of the pack `tools`; shelf: what Models.load('tools') gives
senses.hear(signals);                                               // every frame, with the engine's own voice: the rod listens to it
```

It adds its verbs by itself:

| | |
|---|---|
| `touch.ts` | A bare hand on what is where it belongs. A belt gives, a wheel runs on in its bearing, a hose is soft or tight, a thin pipe is pinched, a clamp twists on its pole, a sheet of tin is held still. Everything else gets a flat hand, and hot is hot (`hurt.ts`) |
| `listen.ts` | The rod: the head comes down to its handle, the shop goes away, and along a housing it is another noise every few centimetres |
| `pour.ts`, `spray.ts` | Water, coolant, oil and petrol are tipped, soapy water and cleaner are pointed and squeezed. Soap shows where air goes |
| `tune.ts`, `start.ts` | The distributor by its body once its clamp is loose, the choke by its cable, the accelerator between two fingers. The dashboard is in `seat.ts` |
| `seat.ts` | `Sitting`: key, lights and horn, for a left hand that comes over the sill of the driver's window. The shop has it by `window.ts` (`docs/app.md`). A click starts the engine and lets go when it has caught, a button that is kept down holds the starter for as long as that, a click on an engine that runs turns it off. The rules hear of it when the hand is there, and a key that nobody holds is brought back by its spring, whether somebody has walked off or a save was opened |
| `feel/tea.ts` | A glass of tea on whichever side one leans in: it shows what the engine does to all it hangs in |

- **No word says what a hand has found.** It is in how the finger moves, and in what one hears. `feel/ask.ts` only gives numbers that a skin could have got hold of, and none of them knows a cause.
- **Where things stand** is in `homes` of each of them, once for every place one leans in at; without one there it stays in front. A wing has room for one bottle at most, at the end of the picture and away from where an arm comes in: the water on the left, for the leads. On the right the stay of the bonnet takes that room. The rod lies on the right one only. In the shop nobody takes a bottle through the sheet over it (`shop/hands.ts`). `tests/verbs/feel/homes.test.ts` says what stands in what, or on a hem.
- **Which act tells which cause from its nearest double**: `tests/verbs/feel/acts.ts`. The tests do them without a picture, `tools/plays/feel.mjs` does them on `/bench/feel.html` (`?only=…`), `node tools/hands/splits.ts` prints the numbers. Three causes have none from the bonnet: `hanger_broken`, `boot_roller`, `tool_left`.
- `tools/plays/shop/senses.mjs` has rod, paper and tea together in the shop.

### What answers

Every action is heard, and something else moves with it. A new verb needs a line of its own here.

| Action | Heard | And besides |
|---|---|---|
| Knuckle on anything | A knock by what it is made of | A little dust falls off it |
| Ring onto a head | The spanner fits | Rust crumbles off a seized one |
| Pull that holds | Creaking, higher the harder | The handle bends, the arm trembles, crumbs fall |
| It gives | A crack | The view gets a blow, the engine nods, rust falls |
| Out, into the dish | The thread, then the tray, by its size | It spins and rolls until it lies |
| Past the dish | A knock at every hop, where it hits | It hops through the engine, and sometimes a hand gets at it |
| Tight, too tight | It seats, it groans, it strips | Crumbs, and a head that hangs askew from then on |
| Part to and fro | It sticks, a hose squeaks | The engine goes along on its mounts, dirt falls out |
| Part comes off | A pop | The engine swings back, the view gets a blow by its weight, dirt falls |
| Part laid down | Cloth, bench or floor, by what it is made of | It rolls until it rests |
| Part goes on | It seats | The engine takes the knock |
| Something in the way, or the wrong part | Both things knock | What is in the way rocks, the hand flies back and tries once more |
| Bar behind the alternator | Steel on aluminium, the belt creaks | The belt goes tight under the finger, and friction gives a little of it back |

## Tests

`node --test tests/hands/*.test.ts` does the whole bench without a browser: real packs, real rules, a made-up mouse; `tests/verbs/*.test.ts` does the same on the whole car. In the browser:

- `node tools/play.mjs bench/hands.play.mjs --query way=pull` does every job and says seconds and pixels per bolt
- `node tools/play.mjs bench/hands-strips.play.mjs --query way=pull` makes pictures 1/30 s apart, with what is seen and heard in each; `"way=pull&show=line"` a line over four, out and in
