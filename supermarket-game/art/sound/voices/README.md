# Voices

Nobody in the game speaks a language one could write down. What is heard is the melody of a sentence, in the voice of the person who says it, like people behind a wall. The words are on the slip of paper. There are no recordings: `src/audio/voice` is a small throat in code, and it speaks at run time, about ten milliseconds for a phrase. So every remark has its own melody and its own length, and a hundred people have a hundred voices without a file.

    node art/sound/voices/render.mjs FOLDER < wishes.json     the voices of the game in Node, as raw samples
    python art/sound/voices/measure.py --sheets .shots/voices  pitch, formants, loudness as JSON; voices.png, vowels.png, wordless.png
    python art/sound/voices/measure.py --beside FOLDER --sheets .shots/voices   real speech on a sheet of its own, measured alike
    node art/sound/voices/tunes.mjs                           after a change in art/music: what people can whistle along to

`python` is one with `art/requirements.txt` (`$SC_PYTHON`). `tests/remarks` holds the results to what is written here.

## How a voice is made

| File in `src/audio/voice` | |
|---|---|
| `glottis.ts` | the pulse of the vocal cords (Liljencrants and Fant), from pressed to slack |
| `synth.ts` | pulse, breath and hiss through the hollows of mouth and nose (after Klatt), 24,000 samples a second |
| `mouth.ts` | the hollows for each vowel, for a large, a middle and a small throat (measured by Hillenbrand and others, 1995), and the consonants |
| `syllables.ts` | reads English: how many syllables, which of them carry weight. Then it chooses others |
| `phrase.ts` | rhythm and melody. A question rises at its end, a sigh falls, delight jumps, a murmur stays flat |
| `wordless.ts` | hm, mhm, ooh, tut, sigh, chuckle, sniff, cough, whistle |
| `bases.ts`, `who.ts` | the eight voices, and which one a person has: by kind and height, moved a little for each |

What was measured in free recordings of real speech, and is kept: 10 to 20 dB more tone than noise (30 is a robot); a span of 5 to 8 semitones in a sentence; 4 to 6 syllables a second; everything above 1 kHz at least 10 dB below what is under it.

| Voice | Hz | ee | a |
|---|---|---|---|
| child | 320 | 513, 3040 | 902, 1623 |
| old_high | 287 | 455, 2659 | 835, 1471 |
| light | 247 | 458, 2840 | 921, 1607 |
| bright | 227 | 418, 2767 | 952, 1558 |
| warm | 183 | 397, 2605 | 868, 1501 |
| old_low | 148 | 399, 2501 | 841, 1413 |
| dry | 132 | 368, 2345 | 763, 1351 |
| deep | 95 | 321, 2207 | 722, 1269 |

Hz is the middle of what they speak; behind it the first two formants of a held vowel. A phrase has −22 LUFS, a murmur −26, and no peak above −7 dBFS. None is longer than 1.6 seconds: long sentences lose light syllables.

## A person with a voice of their own

A row in `KINDS` or for one person in `src/audio/voice/who.ts`, made of a base and what is different: `{ ...bases.dry, pitch: 118, airy: 0.5, tempo: 0.9 }`. `render.mjs` takes the same as `change`, so one can measure before one decides. More than two semitones or a tenth of `size` between two people who are often heard together, or they are the same person.
