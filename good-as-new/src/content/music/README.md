# Music

Scores are text. The band in `src/audio/music/` plays them; hear them on `bench/music.html` or with `node tools/audio/render.ts theme`.

## The theme

An engine with one dead cylinder goes *pat pat, nothing, pat*. A bar of nine has four beats too: two, two, two and a long one. So the third beat of the tune is missing, and somebody fills it with a spanner.

```
beat     1    2    3    4    |  1    2    3    4    |  1    2    3    4       |  1    2    3    4
A        d2   d2   -    f2 e |  d2   d2   -    e2 c |  b2   c2   d e  d c b   |  a2   a2   -    a3
         good as        ne-ew
         d2   d2   -    f2 e |  d2   d2   -    a'2 g|  f e  d c  b c  d c b   |  a2   a2   -    a3

B        a'4       g2   f3   |  g4        f2   en3  |  f2   g2   a'2  b'3     |  a'6            -
         c'4       b'2  a'3  |  a'4       g2   f3   |  g2   f2   en2  e3      |  d6             -

A again  d2   d2   en2  f2 e |  d2   d2   f2   e2 c |  b2   c2   d e  d c b   |  a2   a2   b2   a3
         d2   d2   en2  f3   |  f2   f2   g2   a'3  |  a' g  f e  d c  d c b  |  a2   a2   g,2  a3
```

- **The hole** makes it memorable: seven notes, a gap one wants to fill, and a slide into the second *f* like a raised eyebrow. One can clap it and it is still this tune.
- **The surprise:** the second time the line jumps to *a'* where the ear waits for *e*, and has to run all the way down again.
- **The window:** A is in the makam Karcığar, whose *e* is low and sly. B lets it rise to a plain *e* (Neva), climbs above the octave for the first time, and in its last bar the *e* sinks back.
- **The turn:** the tune stalls after "good as". Silence, a tea glass. Then the starter cranks on one string, faster and faster, and it catches.
- **The repair:** in the last chorus the gap is a note, the open *e* from the window, and the clarinet plays B on top of A. All four cylinders fire. At the very end the gap comes back once, too long, for the spanner.

## The five first ideas

`sketches.ts`, on the bench page as buttons.

| | for | against |
|---|---|---|
| **Dead cylinder** (chosen) | sung after one hearing, known by its rhythm alone, can be taken apart and repaired, belongs to this game only | the third bar is a plain scale |
| Stairs | good motion upwards | twelve notes before the first rest: for fingers, not for whistling |
| The wink | a charming fall *f e d c* | begins on its best note and has nowhere to go |
| Tea spoon | friendly, easy | sweet without a sting; could belong to any cooking show |
| Seven leagues | the leap of an octave is striking | hard to hum, and a leap in every other bar wears off |

## What it was held against

- 2,200 pieces of the SymbTr collection of Turkish makam music, among them 16,494 bars of nine. The rhythm of the first bar (two strokes, a rest, then the long beat with a pick-up) is in none of them. In the closest places 39 to 56 % of the eighths have the same pitch after transposing (A 47 %, B 56 %); for real tunes against each other that number is 47 % in the middle and 64 % for one in ten.
- The line of B, without its rhythm, is a wave of steps, and the same steps occur in a scale exercise by Rauf Yekta and in a slow vocal piece by Numan Ağa, in other metres. That is the makam, not a quotation.
- From memory, by contour and rhythm: Blue Rondo à la Turk (same beats, but all nine eighths filled, no gap), Rampi Rampi, Mavi Mavi, the Karcığar köçekçe suites, Üsküdar'a Gider İken, Misirlou, the Hababam Sınıfı and Tosun Paşa themes, Take Five, Korobeiniki. For the old song: Samanyolu, Autumn Leaves, Love Story, My Way. No match in the first two bars of any.
- What nobody could check here: the ears of somebody who grew up with these songs.

## Writing a score

```
title:  A name             makam:  karcigar, neva or nihavent
meter:  2+2+2+3            tempo:  250        eighths per minute
la:     246.9              limp:   1.45       how much longer a beat of three is
fancy:  0.3                                   ornaments of the players' own, 0 to 1
tune:   reed=-9            mix:    saz=1.2    cents off, loudness
form:   intro A A B end                       sections in the order they are played

[A] loud=mf makam=neva pace=0.9..1.1
saz   | @f d2! d2 z2 ~f2 e | %
drum  | D . t . . . T . k  | D . t . S . (tk) t k
```

One header to a line; they stand side by side here only to save space. Every bar is counted when the score is read, and the error names section, part and bar.

**Notes** (`saz reed bass organ`): letter, then `#` `&` (flat) or `n` (plain, whatever the makam says), then octave, then length in eighths. `a` is *la*, and an octave runs from `a` to `g`: after `g` comes `a'`, below `a` lies `g,`. `z` rests, `[a c e]6` is a chord.

| before | | after | |
|---|---|---|---|
| `~` | slide into it | `!` | accent, a little early |
| `^` | short note above (*çarpma*) | `.` | short |
| `*` | several of them | `+` | stroke across all courses |
| `=` | hammered on or pulled off, no stroke | `:` | tremolo |
| | | `?` | half swallowed |

`@pp` to `@ff` set the loudness from there on, `@<` swells or fades towards the next one, `%` repeats the last bar, `6{[a c e].}` writes something six times.

**Strokes** (`drum metal`): one sign for each eighth, `.` for nothing, `(tk)` two in one eighth, small letters are light, `@p;` sets the loudness. Drum: `D` düm, `T` tek, `K` ka, `S` slap, `F` fingernail, `R` roll. Metal: `I` small spanner, `O` big one, `Y` tray, `S` spoons, `G` tea glass, `N` finger snap.

## Playing it

```ts
const music = new Music(sound);
music.play(TUNES.title, { seed: visit, spots: seats(eye, ahead) });     // returns when what is due

const speaker = sound.voice('radio', { spots: { radio: shelf } });
const radio = new RadioSet({ seed: day, send: (params) => speaker.set(params) });
radio.catchUp();              // once, after sound.unlock()
radio.tick(dt);               // every frame
radio.tune(0.27);  radio.turn(0.6);  radio.hush(true);     // dial, knob, the rod is on the metal
```

A new station or piece is a line in `stations.ts`.

## How the players know what to do

- **The limp.** Measured players make the long beat 1.33 to 1.5 times the short one, differently in every bar (Bonini-Baraldi, Bigand and Pozzo, and Clayton's reply, both in *Empirical Musicology Review* 10). `music/clock.ts` does the same.
- **The bağlama.** Two or three strings to a course, never quite in tune with each other, so every overtone beats at its own pace; two stages of dying, because the string swings in two directions and the bridge takes one of them faster (Erkut and Välimäki on the tanbur, ICASSP 2000); body tones between 116 and 266 Hz and above (Yücel, *Yegah* VIII/3, 2025).
- **The darbuka.** *Düm* is the air in the shell near 80 Hz, as in the djembe (Rossing); *tek* and *ka* leave it asleep.
