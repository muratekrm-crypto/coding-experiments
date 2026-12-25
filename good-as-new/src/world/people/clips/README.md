# Clips: what people do

A clip is a small script of numbers and verbs. It says where a hand has to be and what a back does,
never where a bone is, so whoever plays it plays it with their own arms, their own weight and their
own pace. Twelve poses are a second; every time below is counted in poses.

```ts
const taps: Clip = clip(['hands', 'eyes'], function* (a, { at = 'car.wing l' }) {
  a.look(at);                                       // a look before anything else
  yield 3;                                          // three poses go by, and the first has done its work
  a.hand(a.right, a.touch(at, { grip: 'two' }), { over: 7, how: 'wind' });
  a.bend({ waist: [-8, 0, 0], chest: [-5, 0, 0] }, { over: 7 });
  yield 8;
  yield* raps(a, a.right, 2);
  a.look('you');
  yield* a.hold(9);
});
```

When a script is over, all it has asked for goes back by itself, from wherever it is. There is
nothing to put away, and a clip may be interrupted in any pose.

## The verbs

| | |
|---|---|
| `bend` `hit` `follow` `ease` | the trunk, head and shoulders: goes there and stays / a blow that dies away / anew in every pose / gives it back |
| `weight` `foot` `plant` | which leg carries him; a foot moves beside him; a foot stays somewhere in the world |
| `hand` `nudge` `curl` `grip` | a hand goes somewhere; a little more from there; fingers |
| `look` `glance` `mien` `feel` `mouth` | head and eyes; eyes alone; parts of a face; a whole face |
| `take` `put` `wear` `has` | hat, notebook, tea, key and so on (`things.ts`) |
| `walk` `face` `turn` `still` | go there, round things and people, and arrive |
| `hold` `until` | time. `a.on` turns false when somebody wants him to stop: a clip that goes on for ever asks it |
| `tell` | says to the game that the key is turned, a door is open |

Turns are degrees: plus x looks up, plus y turns to his left, plus z leans to his left. Hands are
centimetres from chest, waist, side, neck, head or knee: outwards, up, to the front (`spots.ts`), or
`{ on: point }` in the world: then back and hips help if the arm is too short.

`how` something goes: `soft`, `quick`, `flick`, `wind` (winds up first), `heavy`, `drop`, `drift`.

## What makes it look alive

- **Eyes, then head, then the rest.** `look`, `yield 3`, and only then the hand. `bend` already lets
  chest and head come after the hips; `lead: 'head'` turns it round.
- **The body first, the voice a third of a second later.** `person.do('noise', { how: kind })`, then
  `speaker.noise(…)`. The clip waits for it and takes every beat from it. Talking needs nothing at
  all: `person.speaks(speaker)` once, and head and hands go a moment ahead of the words.
- **Stillness is a movement.** `yield* a.hold(12)` before somebody lies says more than any face.
- **One thing at a time.** Two gestures at once are none.
- **Never a round number twice.** `a.between(9, 16)`, `a.pick([…])`. `a.luck` is the clip's own and is
  saved with it; `Math.random` would make a loaded game do something else.

## Whose it is

`manner.ts` holds what somebody does to everything: pace, size, how far things go too far, which
hand works. A clip is written once for a person in the middle. `SPIRITS` there says what a feeling
does to anybody's walk. A new person gets a line in `MANNERS`, or none: then it is read from the walk.

- **A habit**: a clip in `habits.ts`, and a line in `waiting.ts` that says how often, how long not
  again, where it makes sense and what gladly follows.
- **How they take their own noise**: a listener in `car.ts` (`quiet`, `chirps`, `screams`, `off`).
- **How they stand while nothing happens**: `HOMES` and `SIGHTS` in `basics.ts`.

## Places and ways

Names such as `car.wing l`, `calendar`, `you` are asked of `around.where`. `places.ts` has them for the
Keklik, measured from the model. `around.ways` (`../walk.ts`) finds ways round things; whoever puts
up something new tells it: `ways.block('door', doorSolid(x, z, yaw))`, and `null` when it is gone.

Two things look after themselves in a car. Heads stay below the roof and go under the frame of the
window (`headroom.ts`), so a clip may lean anybody anywhere. A hand on a door goes where the door goes
(`moves_door` in `car.ts`), because the door swings by itself once somebody has let go of it.

## Before it counts

```
node --test tests/moves/                                    # feet, knees, tin, saving, ten minutes of waiting
node tools/play.mjs bench/moves.play.mjs --query show=key   # strips; the shows are listed in that file
node tools/play.mjs bench/moves.play.mjs --size 200x240 --query show=all   # all of them, small
```

A new clip is in the first test as soon as it is in `index.ts`: no foot may slide, no hand go through
the car, and a game saved in the middle of it has to go on from there. What no test sees is whether
anybody knows what it is. Show the strip to somebody who hasn't read this and doesn't get a caption.

What a clip takes into a hand goes back to where it was as soon as the clip is over or somebody calls
him away; only `takes`, `receives` and `gets_out` leave it there (`KEEPS` in `../act.ts`). A new thing
is modelled in `things.ts` for the left hand and mirrored for the right one: -x is where closed
fingertips are, y goes up to the thumb. Small things belong at `PINCH`, round ones at `ROUND`.

Whoever holds a hat has one hand: `a.right` is then the other one. A clip that needs both begins with
`yield* puts_on(a)` (`hat.ts`), which does nothing for those without a hat. It comes off again by
itself when both hands are free.
