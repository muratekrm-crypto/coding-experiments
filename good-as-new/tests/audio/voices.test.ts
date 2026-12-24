import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Face } from '../../src/audio/dsp/mouth-face.ts';
import { KINDS, cadence, perform } from '../../src/audio/dsp/mouth-noises.ts';
import type { Noise } from '../../src/audio/dsp/mouth-noises.ts';
import { Player } from '../../src/audio/dsp/mouth-play.ts';
import { Pen } from '../../src/audio/dsp/mouth-score.ts';
import { MAN, MAN_LENGTH, REST, VOWELS, WOMAN, WOMAN_LENGTH } from '../../src/audio/dsp/mouth-shapes.ts';
import { consonant, vowel } from '../../src/audio/dsp/mouth-sounds.ts';
import { Mouth } from '../../src/audio/dsp/mouth.ts';
import { means, mumbled, spelled } from '../../src/audio/dsp/mumble-words.ts';
import { MOODS, mumble } from '../../src/audio/dsp/mumble.ts';
import type { Mood } from '../../src/audio/dsp/mumble.ts';
import { Noise as BeltNoise } from '../../src/audio/dsp/noise.ts';
import { AudioGraph } from '../../src/audio/graph.ts';
import { MOUTH_SHAPES, OwnMouth, Speaker, stranger } from '../../src/audio/voice.ts';
import { voices } from '../../src/content/voices.ts';
import type { VoiceId } from '../../src/content/voices.ts';
import { loudness, numbers, thirds } from '../../tools/audio/analyse.ts';
import { alike, neighbours } from '../../tools/audio/alike.ts';
import { Original } from '../../tools/audio/cars.ts';
import { RATE, apart, hear, sound } from '../../tools/audio/crowd.ts';
import { USUAL } from '../../tools/audio/scenes-voices.ts';
import { onsets, pitchTrack, resonances } from '../../tools/audio/speech.ts';
import { PUBLISHED, tube } from '../../tools/audio/vowels.ts';

const people = Object.keys(voices) as VoiceId[];
const LINES = [
  "I don't need you to be clever. I need you to be quiet.", 'Good. Now find out why.', "That's not a tick, that's a tock.", 'Can I?',
  'He says it was stolen. The boy would have given me the ring and stolen the soup.', 'Tuesday, ten past two, light wind from the south. *Cıyk.*',
  'She was STEAMING! Like a hamam! Two hundred kilos of melons, WATCHING!', 'How interesting. And what would that cost, a *valve*?',
  "The brakes are… no, they're fine. The boss says they're fine.", 'New is easy. Any fool with money can do new.',
];

const middle = (values: number[], share = 0.5): number => values.sort((a, b) => a - b)[Math.floor(values.length * share)] ?? NaN;
const heights = (x: Float32Array, from: number, to: number, high = 700, share = 0.5): number =>
  middle(pitchTrack(x, RATE, { low: 50, high }).filter(({ t, hz }) => hz > 0 && t >= from && t < to).map(({ hz }) => hz), share);

test('the tubes ring where Turkish vowels do', () => {
  for (const [who, table, length] of [['man', MAN, MAN_LENGTH], ['woman', WOMAN, WOMAN_LENGTH]] as const) {
    for (let row = 0; row < REST; row++) {
      tube(table[row]!.map((d) => d / 100), length).forEach((hz, i) => {
        const goal = PUBLISHED[who][row]![i]!;
        assert.ok(Math.abs(hz / goal - 1) < 0.05, `${who} ${VOWELS[row]} F${i + 1}: ${hz.toFixed(0)} instead of ${goal}`);
      });
    }
  }
});

test('eight vowels, heard: within a tenth of the published ones', () => {
  const throat = { ...voices.cengiz, size: MAN_LENGTH, nasal: 0, breath: 0.1 };
  const pen = new Pen();
  VOWELS.forEach((letter, i) => {
    vowel(pen, letter, 0.1 + i * 0.6, {});
    pen.moves(0.1 + i * 0.6, { voice: 1, apart: 0, air: 1 });
  });
  const x = sound(throat, pen.score(1, 0.1 + VOWELS.length * 0.6));
  VOWELS.forEach((letter, i) => {
    for (let k = 0; k < 3; k++) {
      // Prediction spends a pole or two on the slope of the whole spectrum. Those are thousands of hertz wide, and no resonance.
      const hz = middle([0.3, 0.35, 0.4, 0.45, 0.5].map((at) => resonances(x, RATE, 0.1 + i * 0.6 + at).filter(({ wide }) => wide < 1000)[k]?.hz ?? NaN));
      const goal = PUBLISHED.man[VOWELS.indexOf(letter)]![k]!;
      assert.ok(Math.abs(hz / goal - 1) < 0.1, `${letter} F${k + 1}: ${hz.toFixed(0)} instead of ${goal}`);
    }
  });
});

test('everybody has an s: a broad hiss around six kilohertz, and nothing below', () => {
  for (const who of people) {
    const pen = new Pen();
    vowel(pen, 'a', 0, {});
    pen.moves(0, { voice: 1, apart: 0.02, air: 1 }, 0.03);
    consonant(pen, 's', 0.3, 'a', { slow: 6 });
    const x = sound(voices[who], pen.score(1, 1)).slice(0.36 * RATE, 0.55 * RATE);
    const bands = thirds(x, RATE);
    const at = (hz: number): number => bands.find((band) => band.hz === hz)!.db;
    const peak = bands.reduce((most, band) => (band.db > most.db ? band : most));
    assert.ok(peak.hz >= 5000 && peak.hz <= 8000, `${who} hisses at ${peak.hz} Hz`);
    assert.ok(peak.db > at(1000) + 9, `${who}: only ${(peak.db - at(1000)).toFixed(1)} dB above the middle`);
    // A whistle would stand alone.
    assert.ok(peak.db < Math.max(at(4000), at(10000)) + 18, `${who} whistles`);
  }
});

test('the same line is the same mumble, but not from everybody', () => {
  const words = (line: string, who: VoiceId): string => mumbled(line, voices[who]).flatMap((phrase) => phrase.words.map(spelled)).join(' ');
  for (const line of LINES) {
    assert.equal(words(line, 'hayri'), words(line, 'hayri'));
    assert.notEqual(words(line, 'hayri'), words(line, 'fikret'));
    assert.deepEqual(mumble(line, voices.hayri, 1).score.moves, mumble(line, voices.hayri, 1).score.moves);
  }
  const his = new Set(LINES.flatMap((line) => mumbled(line, voices.salih)).flatMap((phrase) => phrase.words.map(spelled)));
  assert.ok(his.size <= 10, `${his.size} words are too many for Salih`);
});

test('it sounds like Turkish, and no word of it is one', () => {
  let open = 0;
  let all = 0;
  let broken = 0;
  let within = 0;
  for (const who of people) {
    for (const line of LINES) {
      for (const { syllables } of mumbled(line, voices[who]).flatMap((phrase) => phrase.words)) {
        const word = spelled({ syllables, weight: 'plain' });
        assert.ok(!means(word), `${who} said "${word}"`);
        assert.doesNotMatch(word, /[bcçdfgğhjklmnprsştvyz]{3}|[aeıioöuü]{2}/, word);
        syllables.forEach(({ vowel: letter, coda }, i) => {
          all++;
          if (coda === null) open++;
          if (i === 0) return;
          within++;
          if ('eiöü'.includes(letter) !== 'eiöü'.includes(syllables[i - 1]!.vowel)) broken++;
        });
      }
    }
  }
  // Six syllables in ten are open in Turkish text, and one harmony in ten or so is broken by loans and -yor.
  assert.ok(open / all > 0.5 && open / all < 0.75, `${((100 * open) / all).toFixed(0)} % open`);
  assert.ok(broken / within < 0.12, `${((100 * broken) / within).toFixed(0)} % without harmony`);
});

test('a question goes up before its end, a statement goes down', () => {
  for (const who of ['cengiz', 'melek', 'hayri', 'gulizar'] as const) {
    /** How high the last two syllables go, and how low the very end lies, against everything before. */
    const end = (mark: string): { top: number; last: number } => {
      const { score, beats } = mumble(`The brakes are perfectly fine${mark}`, voices[who], 1, { habit: 'none' });
      const x = sound(voices[who], score);
      const from = beats.at(-2)!.at;
      const top = 3 * voices[who].pitch;
      const before = heights(x, 0, from, top);
      const { at, seconds } = beats.at(-1)!;
      return { top: heights(x, from, score.seconds, top, 0.93) / before, last: heights(x, at + 0.6 * seconds, at + seconds, top) / before };
    };
    const [asked, told] = [end('?'), end('.')];
    assert.ok(asked.top > 1.15, `${who} asks up to ${asked.top.toFixed(2)}`);
    assert.ok(told.last < 0.92, `${who} ends at ${told.last.toFixed(2)}`);
    assert.ok(asked.last > 1.2 * told.last, `${who}: ${asked.last.toFixed(2)} asked, ${told.last.toFixed(2)} told`);
  }
});

test('ten moods, each of them different', () => {
  const line = 'The other one costs twelve, and it will do.';
  const heard = Object.fromEntries((Object.keys(MOODS) as Mood[]).map((mood) => {
    const { score } = mumble(line, voices.nurten, 1, { mood, habit: 'none' });
    const x = sound(voices.nurten, score);
    const voiced = pitchTrack(x, RATE, { low: 60, high: 900 }).filter(({ hz }) => hz > 0);
    return [mood, { seconds: score.seconds, lufs: loudness([x], RATE), share: voiced.length / (score.seconds * 100), hz: middle(voiced.map(({ hz }) => hz)) }];
  })) as Record<Mood, { seconds: number; lufs: number; share: number; hz: number }>;
  assert.ok(heard.shouting.lufs > heard.neutral.lufs + 5);
  assert.ok(heard.shouting.hz > heard.neutral.hz * 1.25);
  assert.ok(heard.whispering.share < 0.25 * heard.neutral.share, 'a whisper has no voice');
  assert.ok(heard.whispering.lufs < heard.neutral.lufs - 6);
  assert.ok(heard.annoyed.seconds > heard.neutral.seconds * 1.05, 'complaints take longer');
  assert.ok(heard.worried.hz > heard.neutral.hz * 1.08);
  assert.ok(heard.sighing.seconds > heard.neutral.seconds + 0.8);
  assert.ok(heard.embarrassed.lufs < heard.neutral.lufs - 2);
});

test('what people are asked to do is what the car does', () => {
  for (const kind of KINDS) {
    const { rhythm, rate, loud } = new Original(kind).told;
    const asked = USUAL[kind];
    assert.equal(asked.rhythm, rhythm, kind);
    assert.ok(Math.abs(asked.rate - rate) <= 0.1 * rate, `${kind}: ${asked.rate} times a second instead of ${rate.toFixed(1)}`);
    // What happens once has already died away when it is asked.
    if (rhythm !== 'once') assert.ok(Math.abs(asked.loud - loud) < 0.1, `${kind}: as loud as ${asked.loud} instead of ${loud.toFixed(2)}`);
  }
});

test('impressions keep the beat of the car, as fast as a tongue can', () => {
  for (const who of ['zeyno', 'hayri', 'fikret', 'salih'] as const) {
    for (const kind of ['tick', 'knock', 'scrape', 'clunk', 'pop'] as const) {
      const { score, beats } = perform(USUAL[kind], voices[who], 1);
      const heard = onsets(sound(voices[who], score), RATE);
      const met = beats.filter(({ at }) => heard.some((t) => Math.abs(t - at) < 0.05)).length;
      assert.ok(met >= 0.9 * beats.length, `${who} ${kind}: ${met} of ${beats.length} beats are heard`);
    }
    // Every beat of the car, or every second, third or fourth. Nothing in between.
    for (const kind of ['tick', 'knock', 'squeal', 'scrape'] as const) {
      const { beats } = perform(USUAL[kind], voices[who], 1);
      const each = USUAL[kind].rate / ((beats.length - 1) / (beats.at(-1)!.at - beats[0]!.at));
      assert.ok(Math.round(each) >= 1 && Math.abs(each / Math.round(each) - 1) < 0.1, `${who} does every ${each.toFixed(2)}th ${kind}`);
    }
  }
  assert.equal(cadence(14.2, 7.4), 7.1);
});

test('one cylinder of four leaves a hole, once per round of a good mimic', () => {
  const { score, beats } = perform(USUAL.miss, voices.zeyno, 1);
  const x = sound(voices.zeyno, score);
  const loud = (from: number, seconds: number): number => numbers(x.subarray(Math.round(from * RATE), Math.round((from + seconds) * RATE)), RATE).rms;
  const holes = beats.filter(({ stress }) => stress === 0);
  const rate = (holes.length - 1) / (holes.at(-1)!.at - holes[0]!.at);
  assert.ok(Math.abs(rate / USUAL.miss.rate - 1) < 0.05, `${rate.toFixed(1)} holes a second`);
  for (const { at } of holes.slice(0, -1)) assert.ok(loud(at, 0.03) < loud(at - 0.09, 0.08) - 6, `no hole at ${at.toFixed(2)}`);
  // Whoever only knows that something is missing spells it out: one, two, nothing, four.
  perform(USUAL.miss, voices.hayri, 1).beats.forEach(({ stress }, i) => assert.equal(stress === 0, i % 4 === 2));
});

test('a belt slides up every round, and so does the mouth', () => {
  const { score, beats } = perform(USUAL.squeal, voices.zeyno, 1);
  const x = sound(voices.zeyno, score);
  beats.slice(1, -2).forEach(({ at }, i) => {
    const next = beats[i + 2]!.at;
    assert.ok(heights(x, at + 0.5 * (next - at), next - 0.03, 1300) > 1.12 * heights(x, at, at + 0.03, 1300), `round ${i} doesn't slide`);
  });
  // Nobody's voice gets as high as a belt, but it gets as far up as it can, and the smile does the rest.
  const top = heights(x, 0, score.seconds, 1300);
  assert.ok(top > 2.8 * voices.zeyno.pitch, `${top.toFixed(0)} Hz isn't falsetto`);
  const car = new Original('squeal');
  const belt = new BeltNoise(RATE);
  const real = belt.outputs.map(() => new Float32Array(2 * RATE));
  for (let i = 0; i < 120; i++) {
    belt.set(car.next(1 / 60).noise);
    belt.render(real.map((out) => out.subarray(i * 800, (i + 1) * 800)), 800);
  }
  assert.ok(numbers(x, RATE).centre > 0.3 * numbers(real[0]!, RATE).centre);
});

test('whoever hears the mouth knows the car', () => {
  // Every third of them. `node tools/audio/alike.ts` asks everybody and prints the whole table.
  const some = people.filter((_, i) => i % 3 === 0);
  const { all, each } = alike(some, 1.8);
  const own = KINDS.filter((kind) => all.nearest[kind] === kind);
  assert.ok(own.length >= 7, `only ${own.join(', ')} are nearest to their own car`);
  for (const kind of KINDS) {
    const taken = all.nearest[kind];
    // A belt that squeals is taken for one that whines by real ears as well.
    assert.ok(taken === kind || neighbours(kind, taken), `${kind} is taken for ${taken}`);
  }
  // Alone, not everybody is good at it. Guessing would be right once in twelve.
  const right = each.reduce((sum, { nearest }) => sum + KINDS.filter((kind) => nearest[kind] === kind).length, 0);
  assert.ok(right > 0.5 * KINDS.length * some.length, `${right} of ${KINDS.length * some.length}`);
});

test('a foot on a pedal that is not there', () => {
  for (const kind of ['growl', 'whine', 'hum'] as const) {
    const { score } = perform({ ...USUAL[kind], rhythm: 'steady' }, voices.fikret, 1, { pedal: true, seconds: 3 });
    const x = sound(voices.fikret, score);
    const from = score.seconds - 0.5 - 3;
    // A growl is breath, and has a colour that climbs instead of a note.
    const high = (a: number, b: number): number => (kind === 'growl'
      ? numbers(x.slice(Math.round((from + a) * RATE), Math.round((from + b) * RATE)), RATE).centre : heights(x, from + a, from + b, 500, 0.75));
    const [down, up] = [high(1.4, 1.8), high(0.3, 0.8)];
    assert.ok(down > (kind === 'growl' ? 1.15 : 1.25) * up, `${kind}: from ${up.toFixed(0)} to ${down.toFixed(0)} Hz`);
  }
});

test('shy people do it small, others perform, and everybody runs out of breath', () => {
  const act = (who: VoiceId, noise: Noise) => perform(noise, voices[who], 1);
  const loud = (who: VoiceId): number => loudness([sound(voices[who], act(who, USUAL.growl).score)], RATE);
  assert.ok(loud('fikret') > loud('adem') + 6, `${loud('fikret').toFixed(1)} and ${loud('adem').toFixed(1)}`);
  assert.ok(act('fikret', USUAL.growl).score.seconds > 2 * act('adem', USUAL.growl).score.seconds);
  for (const who of people) for (const kind of KINDS) assert.ok(act(who, USUAL[kind]).score.seconds < voices[who].wind + 2.2);
});

test('twenty people, and no two of them alike', () => {
  const heard = people.map((id) => ({ id, ...hear(voices[id]) }));
  for (const a of heard) {
    // Sabri can't hear himself. That is done with `din` in voice.ts and not with his level.
    assert.ok(Math.abs(a.lufs + 30) < 1.5, `${a.id} is at ${a.lufs.toFixed(1)}`);
    // Three just noticeable differences: whoever listens to both is right 98 times in 100.
    for (const b of heard) if (a !== b) assert.ok(apart(a, b) > 3, `${a.id} and ${b.id}: ${apart(a, b).toFixed(1)}`);
  }
});

test('no clicks, no hum, nothing that isn\'t a number', () => {
  const lines = people.map((who, i) => sound(voices[who], mumble(LINES[i % LINES.length]!, voices[who], 1, { habit: 'none' }).score));
  const noises = people.map((who, i) => sound(voices[who], perform(USUAL[KINDS[i % KINDS.length]!], voices[who], 1).score));
  [...lines, ...noises].forEach((x, i) => {
    const n = numbers(x, RATE);
    assert.ok(Number.isFinite(n.rms) && n.rms > -60, `${i} is silent`);
    assert.ok(n.peak < 3, `${i} peaks at ${n.peak.toFixed(1)}`);
    assert.ok(Math.abs(n.dc) < 0.002);
    if (i < people.length) assert.equal(n.clicks, 0, `${people[i]} clicks`);
    assert.ok(Math.max(...x.subarray(-256).map(Math.abs)) < 0.003, `${i} is cut off`);
  });
});

test('the same sound at any rate and in blocks of any size', () => {
  const { score } = mumble(LINES[1]!, voices.sabri, 1);
  const render = (rate: number, block: number): Float32Array => {
    const mouth = new Mouth(rate);
    mouth.set({ ...voices.sabri, score });
    const out = new Float32Array(Math.floor((score.seconds * rate) / block) * block);
    for (let i = 0; i < out.length; i += block) mouth.render([out.subarray(i, i + block)], block);
    return out;
  };
  const level = (rate: number, block: number): number => numbers(render(rate, block), rate).rms;
  assert.deepEqual(render(48000, 128).subarray(0, 40000), render(48000, 100).subarray(0, 40000));
  for (const rate of [44100, 96000]) assert.ok(Math.abs(level(rate, 128) - level(48000, 128)) < 1.5, `${rate} Hz`);
});

test('three people at once cost less than eight hundredths of a core, even a shared one', () => {
  const { score } = mumble(LINES[4]!, voices.salih, 1);
  const mouth = new Mouth(RATE);
  const out = [new Float32Array(128)];
  let best = Infinity;
  for (let k = 0; k < 8; k++) {
    mouth.set({ ...voices.salih, score: { ...score, id: k + 1 } });
    // Its own time, not the clock's: whoever else works on the machine doesn't count.
    const from = process.cpuUsage();
    for (let i = 0; i < score.seconds * RATE; i += 128) mouth.render(out, 128);
    best = Math.min(best, process.cpuUsage(from).user / 1e6 / score.seconds);
  }
  // The budget is four. Twice that here, because a shared core is a slower core.
  assert.ok(3 * best < 0.08, `${(300 * best).toFixed(1)} %`);
});

test('lips are seen shut when they are heard shut', () => {
  const seen = new Set<string>();
  for (const who of people) {
    for (const line of LINES) {
      const said = mumble(line, voices[who], 1);
      const face = new Face(said.score, voices[who].size);
      for (let t = 0; t < face.seconds; t += 1 / 60) seen.add(face.at(t).shape);
      const letters = said.phrases.flatMap((phrase) => phrase.words.flatMap((word) => word.syllables));
      said.beats.forEach((beat, i) => {
        if (!'bpm'.includes(letters[i]!.onset ?? '-') || i === 0) return;
        const poses = Array.from({ length: 12 }, (_, k) => face.at(beat.at - 0.12 + k / 80).shape);
        assert.ok(poses.some((shape) => shape === 'closed' || shape === 'pressed'), `${who}: ${line} syllable ${i}: ${poses.join(' ')}`);
      });
    }
    for (const kind of KINDS) {
      const { score } = perform(USUAL[kind], voices[who], 1);
      const face = new Face(score, voices[who].size);
      for (let t = 0; t < face.seconds; t += 1 / 60) seen.add(face.at(t).shape);
    }
  }
  assert.deepEqual(MOUTH_SHAPES.filter((shape) => !seen.has(shape)), [], 'never needed');
});

test('without a loudspeaker everything goes on as if there were one', () => {
  const speaker = new Speaker(new AudioGraph(), voices.zeyno);
  const line = speaker.say(LINES[2]!, { mood: 'cross' });
  let open = 0;
  let stress = 0;
  for (let t = 0; t < line.seconds; t += 1 / 60) {
    const look = speaker.update(1 / 60);
    open = Math.max(open, look.open);
    stress = Math.max(stress, look.stress);
  }
  assert.ok(open > 0.4 && stress > 0.7, `open ${open.toFixed(2)}, stress ${stress.toFixed(2)}`);
  for (let i = 0; i < 40; i++) speaker.update(1 / 60);
  assert.equal(speaker.now, null);
  assert.equal(speaker.update(1 / 60).shape, 'closed');
  speaker.noise({ kind: 'miss', rhythm: 'gap', rate: 6.7, loud: 0.5, sure: 0.9 });
  speaker.hush();
  assert.equal(speaker.now, null);
  assert.notDeepEqual(stranger(1, true), stranger(2, true));
});

test('the mouth by hand: at once, as high as the hand, and until the air runs out', () => {
  const player = new Player(voices.zeyno);
  const mouth = new Mouth(RATE);
  mouth.set(voices.zeyno);
  const play = (seconds: number, touch: (t: number) => { x: number; y: number; down: boolean }): Float32Array => {
    const frames = Math.round(seconds * 60);
    const out = new Float32Array(frames * 800);
    for (let i = 0; i < frames; i++) {
      mouth.set(player.step(touch(i / 60), 1 / 60));
      mouth.render([out.subarray(i * 800, (i + 1) * 800)], 800);
    }
    return out;
  };
  const rms = (x: Float32Array): number => numbers(x, RATE).rms;
  const tap = play(0.4, (t) => ({ x: 0.5, y: 0.4, down: t < 0.06 }));
  assert.ok(rms(tap.subarray(0, 0.02 * RATE)) > -45, 'it answers within a frame');
  assert.ok(rms(tap.subarray(0.25 * RATE)) < -60, 'and is over when the finger is');
  const low = play(0.8, () => ({ x: 0.6, y: 0.2, down: true }));
  const high = play(0.8, () => ({ x: 0.3, y: 0.9, down: true }));
  assert.ok(heights(high, 0.3, 0.8, 1300) > 3 * heights(low, 0.3, 0.8, 1300));
  play(1.5, () => ({ x: 0.5, y: 0.5, down: false }));
  const long = play(10, () => ({ x: 0.7, y: 0.5, down: true }));
  assert.ok(rms(long.subarray(9 * RATE)) < rms(long.subarray(RATE, 2 * RATE)) - 9);
  assert.ok(player.air < 0.05);
});

test('whoever listens knows what was meant', () => {
  const heard = (path: (t: number) => { x: number; y: number; down: boolean }, seconds = 3): string => {
    const mine = new OwnMouth(new AudioGraph(), voices.zeyno);
    let kept = '';
    for (let t = 0; t < seconds + 1; t += 1 / 60) {
      mine.update(t < seconds ? path(t) : { ...path(seconds), down: false }, 1 / 60);
      if (mine.heard) kept += `${mine.heard.kind} ${mine.heard.rhythm} ${mine.heard.rate.toFixed(0)}`;
    }
    return kept;
  };
  const taps = (x: number, y: number, rate: number, held = 0.06) => (t: number) => ({ x, y, down: (t * rate) % 1 < held * rate });
  assert.equal(heard(taps(0.5, 0.75, 4)), 'tick even 4');
  assert.equal(heard(taps(0.6, 0.4, 3)), 'knock even 3');
  assert.equal(heard(taps(0.2, 0.2, 2)), 'pop even 2');
  assert.equal(heard(taps(0.35, 0.8, 2, 0.3)), 'squeal even 2');
  assert.equal(heard((t) => ({ ...taps(0.5, 0.3, 5)(t), down: taps(0.5, 0.3, 5)(t).down && Math.floor(t * 5) % 4 !== 2 }), 4), 'miss gap 1');
  assert.equal(heard(() => ({ x: 0.03, y: 0.8, down: true })), 'hiss steady 0');
  assert.equal(heard(() => ({ x: 0.3, y: 0.2, down: true })), 'hum steady 0');
  assert.equal(heard((t) => ({ x: 0.5 + 0.22 * Math.sin(t * 28), y: 0.4, down: true })), 'growl even 4');
  assert.equal(heard(() => ({ x: 0.8, y: 0.5, down: true }), 0.1), 'clunk once 0');
});
