# Sound

All sound is computed while it plays. A **voice** is a class in `src/audio/dsp/` that knows nothing about browsers. The same class runs in the audio worklet of the game and writes WAV files in Node. `src/audio/graph.ts` brings voices to the loudspeakers: buses, places in the world, a room, a limiter.

## Add a voice

1. **Write the class** in `src/audio/dsp/<name>.ts`: `constructor(sampleRate)`, `outputs`, `set(params)`, `render(out, n)` as in `Voice` (`core.ts`). `render` *adds* to its buffers. Take memory in the constructor and never while rendering, keep running state in typed arrays, take chance from `Rand`, smooth what would click (`pole`), let nonsense pass through `sane`, and return early when silent.
2. **Register it** in `src/audio/worklet/voices.ts`: one line for its parameters, one for its outputs and bus.
3. **Give it scenes** in `tools/audio/scenes.ts`, short performances that show all it can do, and tests in `tests/audio/`.

In the game:

```ts
const sound = new AudioGraph();            // may be made at any time, throws nothing, quiet until unlocked
button.onclick = () => sound.unlock();     // browsers want a click first
const engine = sound.voice('engine', { spots: { exhaust: [0.4, 0.3, 3.3], block: [0, 0.7, 0] } });
engine.set(engineParams(signals, { character: 'taxi', heat: 0.4 }, sound.latency));   // every frame
sound.listen(eye, ahead);  sound.place('cabin');  engine.stop();
```

## Test it

```
node tools/audio/render.ts                          the list of scenes
node tools/audio/render.ts idle blip --stems        WAV, picture and numbers, in shots/audio
node tools/audio/render.ts idle dead-cylinder --compare     their spectra in one picture
node tools/audio/render.ts mine.json                your own script, format in the head of the file
node tools/audio/render.ts some.wav                 any 16 bit file
node tools/audio/render.ts --cost                   share of one core
npm run build:bench                                 then open dist-bench/bench/engine.html, or npm run dev
```

| number | good is |
|---|---|
| LUFS, peak | see *Levels*. Tools show the mix *before* the limiter |
| crest | peak above average: 10 to 16 for machines, 20 and more for single blows |
| centre | average frequency, weighted by power: how bright it is. Compare it with a neighbour, not with a rule |
| dc | below 0.005 |
| clicks | 0. A few are normal for bangs and starters: look at them with `--part 2.1:0.1` |
| firing, half orders | within 2 % of rpm / 30. Half orders below -15 dB are an even engine, above -10 a limping one |
| putter / limp | see *Gait* |

`clicks()` misses small ones. For jumps of a parameter use `seams()` as `tests/audio/engine.test.ts` does: many jumps at known times, less than 3 dB.

### Gait

A spectrum shows which tones are there, not whether an engine *putters* or *limps*. `tools/audio/gait.ts` measures how far loudness swings, as a share of its average, once per push and once per cycle of two turns, in three ranges: 40 to 250 Hz, 250 to 1000 and 1000 to 5000. `render.ts` prints it for scenes held at one speed. The **hole** says how much quieter the quietest quarter of the average cycle is than the rest.

| at the open bonnet | putter | limp | hole |
|---|---|---|---|
| healthy, 750 to 900 | 0.5 or more in every range | 0.07 or less in every range | under 10 % |
| one cylinder dead, 750 to 900 | | 0.22 or more in every range | 30 % or more |
| the same from behind and from the seat | | 0.35 or more below 250 Hz | 30 % or more |
| port blowing or tappet loose, 850 | | 0.3 or more above 1000 Hz | |

Measure healthy engines for 20 seconds or more: every push differs a little, and in a short take that alone looks like a slight limp. The tests hold these numbers. If a change breaks them, mend the sound.

## Levels

A voice gives about -30 dB on average for a normal, close sound of its kind, one metre away. Then come the bus (`worklet/levels.ts`), the distance (nothing within 1 m, -5 dB at 2 m, -11 dB at 4 m) and the room.

| bus | gain | in the world | behind glass from inside the car |
|---|--:|:-:|:-:|
| engine | 2.8 | ✓ | ✓ |
| hands | 1 | ✓ | |
| street | 0.7 | ✓ | ✓ |
| voices | 1.4 | ✓ | |
| music | 0.6 | ✓ | |
| interface | 0.8 | | |

An idling engine at the open bonnet is the yardstick: **-24 to -20 LUFS**. Floored it is at least 6 dB louder at 3,000 and 8 dB at 5,000, and every peak stays below -3 dB before the limiter, which is there for coincidences, not for work. The engine levels itself, because a real one gets some 25 dB louder from idle to full throttle; `range` says how much of that survives. Faults are left out of it, so a hole stays louder than none.

## Engine and belt

- **Crank:** turns from 0 to 2. At 0 cylinder 1 fires; the order is 1-3-4-2, half a turn apart. Cylinder 1 is at the belt end. Send `crank` with `latency` added, or `NaN` to let it run by itself.
- **The limp is made here.** Send the `push` of each cylinder and the crank sags after the missing one by itself, and hurries after the others: about 13 % between the longest and the shortest gap at 800, 2 % at 1,500. Whatever repeats with every cycle in the `rpm` that comes in is taken out first (`engine-even.ts`), so a simulation whose crank limps too doesn't make it limp twice. It needs about a second to learn.
- **`load`** is how full the cylinders are, 0 to 1. The pedal alone fills them too; whichever asks for more wins. Speed always comes from outside.
- **`gap` is as wide as it is now.** Iron grows when hot and closes it, but that is the simulation's business.
- **Nothing is a recording or a loop.** Valves let gas into pipes of real length, pistons knock when the pressure turns, the belt sticks and slips. Characters are tables of measures in `engine-characters.ts`; copy one and change lengths first, loudness last.
- **Squeal:** `slip` 0.2 chirps once per round of the belt, 1 screams. `wet` up to 0.6 lets it swim on two stretches of the belt and grab with a yelp behind each, so it stutters in time with the belt, 5 dB louder; 1 drowns it.
- **Metal:** rocker cover and block are castings (`engine-casting.ts`). Each cylinder strikes them at its own place and so in its own mixture of tones; cylinder 4 is duller, against the bulkhead. Tones get flatter with heat and wander a little.
- **Known gaps against a real one:** the metal rings in twenty-five tones where iron has hundreds. From 1,500 on, the limp lives below 1,000 Hz; above that, valves and chain cover it. `american` limps less sharply at the bonnet than the others.

## Hands

`foley.ts` has one function for everything hands can be heard doing. Call it in the same frame as the movement; what goes on for a while is told every frame and stops by itself.

- **Blows** (`crack`, `seat`, `tray`, `fit`, `pop`, `set`, `knock`, `drop` ...) are phrases of short knocks on bodies of a size and a material: `dsp/hit-events.ts` writes the phrase, `hit-bodies.ts` knows the materials, `hit.ts` lets them ring. Never the same twice.
- **Rubbing** (`creak`, `spin`, `wipe`, `tape`, `scrape`, `belt`, `cardboard`, `hose`) is one voice with a recipe for each, in `dsp/rub-recipes.ts`.
- **The creak is the gauge.** It rises steadily to torque 1, where it is cleanest, begins to shake at 1.1 and is torn at 1.4. An ear needs a third of a second between the two to understand the warning, so let the torque climb slowly there.
- `new Foley(sound, { heard })` tells every event, also without sound on the machine: paper sounds and tests use that.
- `bolt.crack` cracks `crackLead(tight)` seconds after its first tick (16 to 41 ms): let the bolt jump then, not before.

## Liquids, air and the shop

- **`foley.ts` asks for all of it:** `liquid`, `tea`, `air`, `shutter`, `bonnet`, `carDoor`, `door`, `drawer`, `stove`, `light`, `jack`, `chair`, `chalk`, `paper`, `step`. What flows, blows or rolls is told every frame.
- **Water is bubbles** (`dsp/liquid-bubbles.ts`): the radius decides about note and length. The air left in a vessel sings along, so its note climbs with `fill`.
- **Machines** that run by themselves (compressor, lathe, moped, car, minibus, wheel gun, tube) are tables in `dsp/air-machines.ts`.

## Around the listener

```ts
const room = new Surroundings(sound, { foley });      // rain, wind, stove, tubes, compressor, the leak in the roof
const street = new Street(sound, room, { seed: dayOfTheGame });   // the same seed is the same day
room.set({ hour, day, month, celsius, rain, snow, wind, shutter, engine: loudness, rod: listening });
sound.place(inCar ? 'cabin' : placeOf(eye));  room.tick(dt, eye);  street.tick(dt);     // every frame
if (street.praying) radio.turn(0.15);                 // radios go down
street.startle();                                     // a bonnet fell: sparrows off, dogs on
street.toot(at);                                      // two short presses on a horn: somebody drives off and is pleased
```

- **The way in** is `arrive()` in `room.ts`: between inside and outside, sound comes through whatever stands open and seems to come from there, duller the more it has to bend. A closed shutter is a drum skin.
- **Neighbours are habits** in `street-habits.ts`, generators that look at clock, calendar and sky. They share six mouths; who gets none lets it be. A new neighbour is a new generator and a line in `HABITS`.
- **A horn is a language:** neighbours toot by chance and politely; `toot()` is a customer's thank-you and the only sound out there that is meant for you. It lies 3 dB above the car it comes from (-24.5 LUFS behind a shut shutter).
- **It steps back** by some 7 dB for a running car (`engine`). While `rod` is set the compressor waits and nothing drips; the world going dull is done by `sound.cover`, which the rod calls itself. From the bonnet the street lies near -50 LUFS, 28 dB below an idling engine.

```
node tools/audio/street.ts --hour 10.2 --minutes 10 --ear door --log     the street as WAV, picture, diary and numbers
```

| number | good is |
|---|---|
| alike | how much the recording resembles itself after some time: below 0.35. A loop gives 1 |
| twins | the two most similar stretches of 4 s: below 0.95 |
| clumps | how events gather: above 1. A clock gives 0 |
| tears | 0 without rain and fire. Sparks and single drops count as well |

## Music

The band and the radio play scores written as text: [`src/content/music/README.md`](../src/content/music/README.md) is the manual for both, with the reasons behind the theme. Bench: `bench/music.html`; scenes `theme`, `theme-slow`, `title`, `old-song`, `radio-dial`.

- **`radio.catchUp()`** once after `sound.unlock()`: the stations have been on since before the first click.
- **It makes room:** `radio.hush(true)` while the rod is on the metal. While `street.praying` the volume goes down by hand, as people do it: `radio.turn(0.15)`, and back.
- **It is often silent.** Between two pieces a station says nothing for one to four minutes. Don't fill that.

## What it costs

All the voices of the shop together take 8 % of one core here while nothing runs, 20 % with an engine, 24 % for somebody who walks around it (`Realtime AudioW` in the browser's threads; it was 52 to 65 %). Three things keep it there:

- **A place is set, never glided to.** While the position of a panner or of the listener follows `setTargetAtTime` or a ramp, every sample gets a direction of its own: three times the work for *all* panners. And an exponential glide never ends. The panner blends directions by itself. Distance is a level in front of it (`far` in `graph.ts`), and levels may glide (`glide.ts`, straight lines only).
- **Whoever is silent is taken off** (`worklet/rest.ts`): after two seconds without a sound and without a word a voice loses its connection, and gets it back before the next message goes out. So don't `set` what hasn't changed on a voice that is silent: `Machine` and `Surroundings` show how. A voice that begins by itself after a longer silence is some hundredths of a second late.
- **`wide`** for whatever is as wide as rain: left and right cost a tenth of a place one can point at.

## Loading

`graph.ts` fetches the built worklet as text and starts it from a blob, so it works from any folder and inside a published page. The development server hands it over directly.
