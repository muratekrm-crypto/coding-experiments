# Voices

Nobody in the street says a real word. They mumble, and they do the noises of their cars. All of it is made while it is heard, by one throat with twenty settings. No recordings.

Hear it: `npm run dev`, then `/bench/voices.html`.

## Using them

```ts
import { OwnMouth, Speaker, stranger } from '../audio/voice.ts';
import { voices, yours } from '../content/voices.ts';

const fikret = new Speaker(graph, voices.fikret, { at: hisMouth });
const line = fikret.say("I've had passengers push.", { mood: 'cross', din: 0.3 });
line.seconds;                       // how long the bubble stays
line.beats;                         // syllables: at, seconds, stress
fikret.noise(impression);           // straight from `tell`
fikret.noise(impression, { pedal: true });   // and presses a pedal that isn't there
fikret.habit();                     // cracks a seed
const look = fikret.update(dt);     // every frame: open, round, shape, loud, pitch, stress

const mine = new OwnMouth(graph, yours);
const mouth = mine.update({ x, y, down }, dt);
if (mine.heard) zeyno.noise(mine.heard);     // she does it back
```

- The same line from the same person in the same mood is always the same mumble. Change the line and only the changed words change.
- `din` is how loud it is around them. People raise their voices. Sabri Usta does the opposite.
- `shape` is one of ten mouths (`MOUTH_SHAPES`), `ciyk` for the squeal. `stress` rises 0.09 s before the syllable, as heads do.
- Without sound everything takes just as long.
- `stranger(seed, woman)` makes somebody new.

## Mouth and car

`node tools/audio/render.ts beside-tick beside-knock …` puts each car of the simulation in front of three people who do its noise. On the bench page "the car first" does the same.

**Rate.** A good tongue manages eight and a half beats a second. Whatever is faster is done every second, third or fourth time: a knock at idle every second, a rubbing fan every third, a rattle every fourth. Clumsy ones drop more. Beyond ten a second a noise that goes on is no longer beaten but fluttered (growl, hum) or sung on its own note, some octaves away (whine). Whoever is good at it flutters a missing cylinder as fast as it is missing. The others spell it out, one, two, nothing, four, about four times too slowly.

**Character.** `node tools/audio/alike.ts` beats everything at the same rate, measures six things and says which car each mouth is nearest to. Averaged over all twenty people:

| nearest to its own car | nearest to a neighbour, its own car second | nearest to a neighbour, its own car sixth |
|---|---|---|
| tick, knock, growl, hiss, hum, whine, clunk, pop | squeal (whine), scrape (growl), rattle (miss) | miss (rattle) |

Neighbours are the pairs in `TAKEN_FOR` of `src/sim/people/tell.ts`. Knock, clunk and pop are also very close to each other. A missing cylinder is known by its rhythm, and that is just what this table leaves out. Falsetto ends an octave or two below a belt, so a squeal stays duller than the real one. Alone, people are nearest to their own car in 57 % of all cases and to it or a neighbour in 87 %. Guessing gives 8 %.

These numbers flatter: the mouths were tuned with this very ruler, and it was made here and never checked against listeners. It finds what is clearly wrong. Whether anybody recognises anything, only ears can say.

## The player's mouth

Right is open, up is high. Hard against the left edge only teeth (above) or lips (below) are left. Shaking flutters the tongue, pressing begins with a small blow. One breath is seven and a half seconds. `heard` is set in one frame, 0.75 s after the last sound, and says which of the twelve noises that was, in what rhythm and how fast.

## What is where, in `src/audio/dsp`

| | |
|---|---|
| `mouth-folds` `mouth-tract` | the voice at its source, and the tube from there to lips and nostrils |
| `mouth-muscles` `mouth-shapes` | how tongue, lips and jaw get from one place to the next, and where they are for each vowel |
| `mouth` | the voice in the worklet that puts these together |
| `mouth-score` `mouth-sounds` | what the muscles are told, and how consonants are made |
| `mumble-words` `mumble-melody` `mumble` | a line to syllables, syllables to a tune, both to a score |
| `mouth-noises` `mouth-habits` | the twelve impressions; coughs, sniffs and tea |
| `mouth-face` `mouth-play` `mouth-guess` | what it looks like, playing it by hand, and understanding what was played |

## Changing somebody

The numbers are in `src/content/voices.ts`. Then:

```sh
node tools/audio/crowd.ts                                # how far apart everybody is
node tools/audio/vowels.ts                               # vowels against published ones
node tools/audio/alike.ts                                # which car each impression is nearest to
node tools/audio/render.ts voice-twenty voice-noises     # sound and picture into shots/audio
node --test tests/audio/voices.test.ts
```

Two people have to be at least three just noticeable differences apart, counting height of voice, length of throat, tempo, melody and roughness together. One is what listeners notice when they hear two sounds one after the other. Three is our margin for remembering a voice over a customer in between; only ears can say if it is enough. `level` makes everybody equally loud, −30 LUFS at one metre, before mood and manners.

**Words.** `mumble-words.ts` keeps a list of what would mean something, rude things first. Whoever hears a real word adds it to `KNOWN`.
