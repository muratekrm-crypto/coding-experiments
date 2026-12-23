/** What the voices are like, heard by small measures of our own. The large ones are in art/sound/voices/measure.py: see measure.test.mjs. */
import { describe, expect, it, test } from 'vitest';
import { baseIds, bases, type Voice } from '../../src/audio/voice/bases';
import { hold } from '../../src/audio/voice/held';
import { loudest } from '../../src/audio/voice/loudness';
import { readText, shorten } from '../../src/audio/voice/syllables';
import { VOICE_RATE } from '../../src/audio/voice/synth';
import { barOf } from '../../src/audio/voice/tune';
import tunes from '../../src/audio/voice/tunes.json';
import { levelAt, SPOKEN, utterSound, utterText } from '../../src/audio/voice/utter';
import { small, voiceOf } from '../../src/audio/voice/who';
import { soundNames } from '../../src/audio/voice/wordless';
import { feelings, remarks, type Feeling, type TextKey } from '../../src/data/text/remarks';
import { products } from '../../src/data/index';
import { fill, LONGEST } from '../../src/ui/remarks/words';
import { readTunes } from '../../art/sound/voices/tunes.mjs';

const peak = (samples: Float32Array) => samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
const seconds = ({ samples }: { samples: Float32Array }) => samples.length / VOICE_RATE;

/** Hz of what repeats itself around this moment, or 0. */
function pitchAt(samples: Float32Array, time: number): number {
  const from = Math.round(time * VOICE_RATE);
  const size = Math.round(0.03 * VOICE_RATE);
  const alike = (lag: number) => {
    let [both, one, other] = [0, 1e-9, 1e-9];
    for (let i = from; i < from + size; i++) {
      const [a, b] = [samples[i] ?? 0, samples[i + lag] ?? 0];
      both += a * b;
      one += a * a;
      other += b * b;
    }
    return both / Math.sqrt(one * other);
  };
  const lags = Array.from({ length: Math.round(VOICE_RATE / 65) - 45 }, (_, i) => i + 45);
  const values = lags.map(alike);
  const most = Math.max(...values);
  if (most < 0.6) return 0;
  const first = values.findIndex((value, i) => value > most * 0.92 && value >= (values[i - 1] ?? 0) && value >= (values[i + 1] ?? 0));
  return first < 0 ? 0 : VOICE_RATE / (lags[first] as number);
}
const middle = (list: number[]) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] as number;
const sung = (text: string, voice: Voice, feeling: Feeling) => {
  const { samples, beats } = utterText(text, voice, feeling, 1);
  return beats.map((beat) => pitchAt(samples, beat + 0.03)).filter((hz) => hz > 0);
};

describe('every remark in every voice', () => {
  const spoken = Object.entries(remarks).flatMap(([key, all], k) => all.map((line, i) => {
    const text = products.all.map(({ id }) => fill(line.says, { product: id, price: 140 })).filter((each): each is string => each !== null && each.length <= LONGEST).toSorted((a, b) => b.length - a.length)[0] as string;
    const base = baseIds[(i + k) % baseIds.length] as (typeof baseIds)[number];
    return { text, base, ...utterText(text, bases[base], line.feeling ?? (text.endsWith('?') ? 'asks' : feelings[key as TextKey]), i) };
  }));

  it('takes 0.2 to 1.6 seconds', () => {
    for (const each of spoken) {
      expect(seconds(each), each.text).toBeGreaterThan(0.2);
      expect(seconds(each), each.text).toBeLessThanOrEqual(1.6);
    }
  });
  it('is as loud as a voice should be, without a click at either end', () => {
    for (const { samples, text } of spoken) {
      const lufs = loudest(samples);
      expect(lufs, text).toBeGreaterThan(SPOKEN - 5);
      expect(lufs, text).toBeLessThan(SPOKEN + 0.5);
      expect(peak(samples), text).toBeLessThan(10 ** (-2 / 20));
      expect(Math.abs(samples[0] as number) + Math.abs(samples.at(-1) as number), text).toBeLessThan(0.001);
    }
  });
  it('can be heard within 60 ms', () => {
    for (const { samples, text } of spoken) {
      const least = peak(samples) * 0.04;
      expect(samples.findIndex((x) => Math.abs(x) > least) / VOICE_RATE, text).toBeLessThan(0.06);
    }
  });
  it('opens the mouth and closes it', () => {
    for (const each of spoken) {
      expect(Math.max(...each.level), each.text).toBeGreaterThan(0.3);
      expect(levelAt(each, seconds(each))).toBe(0);
      expect(levelAt(each, -1)).toBe(0);
    }
  });
});

test('the eight voices lie apart: in pitch, or else in the size of the throat', () => {
  const pitches = Object.fromEntries(baseIds.map((id) => [id, middle([0.15, 0.2, 0.25, 0.3].map((time) => pitchAt(hold('u', bases[id], 1).samples, time)))]));
  for (const id of baseIds) expect(Math.abs((pitches[id] as number) / bases[id].pitch - 1), id).toBeLessThan(0.05);
  baseIds.forEach((a, i) => {
    for (const b of baseIds.slice(i + 1)) {
      const semitones = Math.abs(12 * Math.log2(bases[a].pitch / bases[b].pitch));
      expect(semitones > 1.9 && (semitones > 3.5 || Math.abs(bases[a].size - bases[b].size) > 0.25), `${a} ${b}`).toBe(true);
    }
  });
});

test('questions rise, statements fall, and delight is higher', () => {
  for (const id of ['child', 'warm', 'dry', 'deep'] as const) {
    const voice = { ...bases[id], rough: 0, trembles: 0 };
    const end = (feeling: Feeling, text: string) => {
      const { samples } = utterText(text, voice, feeling, 2);
      const times = Array.from({ length: 40 }, (_, i) => samples.length / VOICE_RATE - 0.12 - i * 0.01);
      return times.map((time) => pitchAt(samples, time)).find((hz) => hz > 0) as number;
    };
    const plain = middle(sung('They have moved the biscuits.', voice, 'says'));
    expect(end('asks', 'Have they moved the biscuits?'), id).toBeGreaterThan(plain * 1.12);
    expect(end('says', 'They have moved the biscuits.'), id).toBeLessThan(plain);
    expect(middle(sung('They have moved the biscuits.', voice, 'glad')), id).toBeGreaterThan(plain * 1.08);
    expect(middle(sung('They have moved the biscuits.', voice, 'tired')), id).toBeLessThan(plain);
  }
});

test('the same words in the same voice are the same sound, and another time not quite', () => {
  const say = (seed: number) => utterText('Where has the tea gone?', bases.warm, 'asks', seed).samples;
  expect(say(4)).toEqual(say(4));
  expect(say(4)).not.toEqual(say(5));
});

test('sentences are read as beats, and what counts carries the weight', () => {
  const [part] = readText('Where has the tea gone?');
  expect(part).toMatchObject({ asks: true });
  expect(part?.syllables.map(({ weight }) => weight)).toEqual([1, 0, 0, 1, 2]);
  expect(readText('Not on my list. In my basket.')).toHaveLength(2);
  expect(readText('...')).toEqual([]);
  const short = shorten(readText('I can find my way about this shop with both my eyes closed.'), 7);
  expect(short.reduce((sum, { syllables }) => sum + syllables.length, 0)).toBe(7);
});

test('nothing to say is no mistake', () => {
  expect(seconds(utterText('', bases.dry, 'says', 1))).toBeLessThan(0.3);
  expect(utterText('Hm', bases.dry, 'says', 1).samples.some(Number.isNaN)).toBe(false);
});

test('sounds without words are softer than words, and none has a click in it', () => {
  for (const name of soundNames) {
    for (const voice of [bases.child, bases.warm, bases.deep]) {
      const { samples } = utterSound(name, voice, 1, [{ note: 67, from: 0.1, to: 0.4 }, { note: 69, from: 0.4, to: 0.7 }]);
      expect(samples.some(Number.isNaN), name).toBe(false);
      expect(loudest(samples), name).toBeGreaterThan(-33);
      expect(loudest(samples), name).toBeLessThan(SPOKEN - 1);
      expect(peak(samples), name).toBeLessThan(0.75);
      expect(samples.length / VOICE_RATE, name).toBeLessThan(1.6);
    }
  }
});

describe('who speaks how', () => {
  const people = Array.from({ length: 400 }, (_, i) => ({ look: `${['commuter', 'pensioner', 'parent', 'schoolchild'][i % 4]}-${i / 400}`, person: null, height: i % 4 === 3 ? 1.2 : 1.55 + (i % 31) / 100 }));

  it('is the same every time, and different for everybody', () => {
    for (const one of people) expect(voiceOf(one)).toEqual(voiceOf(one));
    expect(new Set(people.map((one) => voiceOf(one).pitch.toFixed(2))).size).toBeGreaterThan(395);
  });
  it('fits the size of the body', () => {
    for (const one of people.filter(({ look }) => look.startsWith('schoolchild'))) expect(voiceOf(one).pitch, one.look).toBeGreaterThan(250);
    const mean = (list: typeof people) => list.reduce((sum, one) => sum + voiceOf(one).pitch, 0) / list.length;
    const adults = people.filter(({ look }) => look.startsWith('commuter'));
    expect(mean(adults.filter(({ height }) => height < 1.66))).toBeGreaterThan(mean(adults.filter(({ height }) => height > 1.78)) * 1.25);
    expect(small.pitch).toBeGreaterThan(bases.child.pitch);
  });
});

describe('whistling along', () => {
  it('knows the tunes as they are written now: node art/sound/voices/tunes.mjs', () => {
    expect(tunes).toEqual(readTunes());
  });
  it('waits for the next note and ends with the phrase', () => {
    for (const [id, row] of Object.entries(tunes)) {
      const notes = barOf({ id, time: (row[0] as number) - 0.5 });
      expect(notes.length, id).toBeGreaterThanOrEqual(3);
      expect(notes[0]?.from).toBeCloseTo(0.5, 1);
      expect((notes.at(-1)?.to ?? 9) - 0.5).toBeLessThanOrEqual(2.41);
      notes.forEach(({ from }, i) => i > 0 && expect(from).toBeGreaterThanOrEqual(notes[i - 1]?.to ?? 0));
    }
    expect(barOf({ id: 'low-tide-bossa', time: 0 })).toEqual([]);
    expect(barOf({ id: 'nobody-knows', time: 9 })).toEqual([]);
    expect(barOf(null)).toEqual([]);
  });
});
