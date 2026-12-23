# Music

No spoilers here; what the twelve things are for is in part B of the design. Hear everything: `node tools/demo.mjs music --serve`, then open the printed address. Measure everything: `node tools/demo.mjs music --do demo/music.steps.mjs`. Read it as a score: `node tools/music/score.mjs print run 9`.

## The piece

All music of the game is one piece: the ground of nine bars, twelve phrases that lie in it, and lines for the days over the same ground.

- **Metre and pace:** 6/8, two slow beats to the bar, dotted quarter 46 to 52. A cycle of nine bars takes 21 to 24 seconds.
- **Mode:** D with a B natural (Dorian). F natural is only in bars 1 and 4, F sharp only in bar 7. Those two bars give the colour; everything else uses notes they share.
- **Ground:** three groups of three bars. It never closes, bar 9 leans on bar 1. Only the credits have an end.

| Bar | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Bass | D | C | B | F | E | A | F♯ | G | A |
| Over it | A D F | G D E | G A D | C G A | C G D | E G C | D A E | D A B | E G D |
| Slow line | F | E | D | A | G | E | F♯ | G | E |

Every group may be followed by any other: 1–3, 4–6 and 7–9 can be put in any order. The days live on that, and the gathering uses it to reach a new phrase sooner.

## The twelve phrases

"1.2" means bar 1, third eighth (eighths count from 0). `-` is a rest, a small number the length in eighths. In its second place a phrase can be heard as well while few are there.

| Thing | Instrument | Begins | Notes | Second place | Character |
|---|---|---|---|---|---|
| nameplate | vibraphone | 1.0 | D4² E5³ D5¹ C5³ G4⁴ | 4.0 | up a ninth, then home by steps |
| camera | zither | 1.5 | D4¹ E4¹ G4¹ C5⁴ G5⁴ | 4.5 | every step wider than the last |
| fieldbook | zither, low | 3.0 | E3² E3² E3² F3⁴ | 9.0 | three times the same, then a half step more |
| mouthpiece | cornet | 3.1 | G4¹ A4¹ D5⁴ C5³ -³ E5⁴ | 8.1 | comes late, says one thing too many |
| case | vibraphone | 4.2 | E4¹ A4² G4¹ C5² B4⁴ | 1.2 | goes out twice and stays there |
| tram | tin tines | 5.0 | G5 D6 · G5 D6 · A5³ | 8.0, 2.0 | over the joints |
| whistle | small flute | 6.0 | A4¹ A5⁴ E5¹ F♯5⁴ | none | an octave of ceremony, then plain |
| punch | piano, short | 6.1 | B4 G4 C5 A4 E5² | 2.1, 5.1 | five words in one breath |
| spectacles | piano | 7.1 | E5¹ D5¹ A4¹ -³ B4⁴ | 2.1 | orders, and the important thing in passing |
| ring | vibraphone, low | 8.0 | G3² B3¹ A3³ B3¹ G3⁴ | 2.0 | the same backwards |
| handle | low reed | 9.0 | E3² - G3² - D3³ A2³ | 5.0 | begins, stops, begins again |
| hand | steel bars | 9.0 | A5² E5¹ A5² D6¹ A5⁴ | 6.0, 3.0 | goes both ways from the middle |

At home no two of them rub, so every set in every order is clean. Ten pairs of second places do, and the code keeps those apart (`fits`). What counts as a rub is in `clash` in `piece.ts`: minor seconds and ninths, tritones, major sevenths. The only exception written on purpose is the major seventh over F and over C.

## Calls

```ts
import { createMusic, asCue, type Music } from '../audio/music/index.ts';
const load = (file: string) => fetch('assets/audio/music/' + file).then(r => r.arrayBuffer());

// with the sound engine: all music is one cue
let music: Music | null = null;
audio.addMusic({ music: asCue(load, m => { music = m; m.title(); }) }); audio.music('music');
// or directly: createMusic(ctx, out, load, { seed })

music?.tick();   // from the loop, at least twice a second. It has no timer of its own
```

`tick(ahead = 1)` writes the notes of the next second. In a hidden window the loop stops: call `tick(3)` once a second there, or let it be silent.

| Call | What happens |
|---|---|
| `mood({ day, hour, weather, empty, sunday })` | The days. `day` 1 to 12; `weather` is searched for "rain" and "fog"; `empty`: nobody comes. First stretch after 3 to 7 s, 20 to 57 s long, then 66 to 172 s of nothing. Call it whenever something changes: what sounds is finished first, no silence gets shorter than a minute unless a new day begins |
| `title()` | Ground and one phrase, three ways to play it, half a minute to a minute between them |
| `phrase(id)` | One phrase alone, very soft, at once. A day that is playing makes room and comes back a minute or two later |
| `gather(ids, silently?)` | All ids that are together so far, or only the new one. The new phrase comes in at the next place where it fits (on average after 2 bars, at most 9, that is 1 to 22 s) and a little louder the first time. After about two cycles the piece comes to rest, and returns after 45 to 85 s. `silently` for a loaded save |
| `run()` | The whole piece without a pause. Coming from `gather` it goes on without a seam. Eight dressings in three minutes, 3 to 4 dB louder at the end than at the beginning, then on for as long as needed |
| `cut()` | Everything is gone in 6 ms, echo too. `toMiddle()` gives the seconds to the next middle of a bar |
| `credits()` | 2 min 50 s with a real ending |
| `fade(s)`, `quiet()` | Fade everything; or begin nothing new and let it ring out |
| `now` | `{ programme, playing, bar, label }` for tests |

Ids: `spectacles case fieldbook tram camera punch ring mouthpiece handle whistle hand nameplate`.

**Never use it as a signal.** Nothing here may tell a player that something is right. `phrase` belongs to touching a thing for the first time, whatever it is good for.

If a file is missing the other instruments go on, with one warning.

## To add a stretch

1. Write three bars into `LINES` in `src/audio/music/days.ts`, in the list of their group: `'A4:2 F4:1 E4:3 | -:2 G4:1 E4:3 | D4:5 -:1'`. Name, octave, length in eighths; `-` rests; a comma instead of the colon plays it short; `!` stronger, `p` softer. 18 eighths, only notes of the harmony (`scale` in `GROUND`).
2. If a list gets longer than eight, change `linesOf` (it counts in eights).
3. `node tools/music/score.mjs`: it complains about wrong lengths, foreign notes, rubs, and lines that give away one of the twelve phrases.

Another mood: a new entry in `KINDS` (pace, who leads, who accompanies, which groups, how much is left out) and a line in `kindOf`. The two players of each day are in `DAYS`.

## Files

| File | What |
|---|---|
| `notation.ts` | text to notes, seeded chance |
| `piece.ts` | ground, phrases, ways to accompany, what rubs |
| `days.ts` | lines, moods, the twelve days |
| `form.ts` | what comes after what: title, days, gathering, the whole, credits |
| `band.ts` | seats and levels of the players, echo of the room, one note |
| `index.ts` | the calls; turns bars into hands that are not a clock |
| `notes.json` | where each note lies in the sheets (built) |

## Instruments

66 single notes in ten mono sheets, 2.1 MB, 46 MB when decoded. Rebuild: `node tools/music/fetch.mjs <empty folder>`, then `node tools/music/build.mjs <folder>`. It also writes the section "Music" of `docs/credits.md`. All but the tin tines are made from public domain recordings of real instruments and changed by arithmetic: the piano is felted, the vibraphone darkened, the zither is a harpsichord with a second string, no quill and a thumb.

Attack, decay and the stretched partials stay as in the recordings; what was changed is brightness (darker by a fifth to a half) and the noise between the partials (3 to 18 dB less).

## Levels, measured

| | LUFS |
|---|---|
| Stretches of the days | −31 to −26, on average −28 |
| A phrase alone | −35 to −31 |
| Gathering | −30 with a few, −25 with twelve |
| Whole piece | −26 to −22 |
| Title, credits | −25 |

Highest peak −6 dB. The table `LEVEL` in `index.ts` moves whole programmes, `trim` in `piece.ts` one phrase, `SEATS` in `band.ts` one player.
