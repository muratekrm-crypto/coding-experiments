/** Music on the air: a day of it, on a loudspeaker that only pretends, and how the till and the five notes go with a song. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ctx } from '../../src/app';
import { createMusic, moments, partOf, type Aired } from '../../src/audio/music';
import { createMelody } from '../../src/audio/notes';
import type { Track } from '../../src/audio/radio';
import { createSongClock } from '../../src/audio/song';
import type { PlaySong } from '../../src/audio/speaker';
import { pickSting, stingKinds, untilBeat, type StingFile } from '../../src/audio/stings';
import { rangeOf } from '../../src/audio/takes';
import { street } from '../../src/audio/map/street';
import { PIANO } from '../../src/audio/upstairs';
import { allSongs } from '../../src/data/songs';
import { HOUR } from '../../src/shared/calendar';
import { createRng, range } from '../../src/shared/rng';
import { createSim } from '../../src/sim/kernel';
import { getPreset } from '../../src/test/presets';
import { systems } from '../../src/sim/systems/index';
import beforeOpeningAgainTune from '../../art/music/sheets/before-opening-again.tune.json';
import beforeOpeningTune from '../../art/music/sheets/before-opening.tune.json';
import bossaTune from '../../art/music/sheets/low-tide-bossa.tune.json';
import cashUpTune from '../../art/music/sheets/cash-up.tune.json';
import crateTune from '../../art/music/sheets/the-crate-on-saturday.tune.json';
import dotsWayTune from '../../art/music/sheets/small-change-dots-way.tune.json';
import titleTune from '../../art/music/sheets/small-change.tune.json';
import beforeOpeningAgain from '../../public/audio/music/before-opening-again.json';
import beforeOpening from '../../public/audio/music/before-opening.json';
import bossa from '../../public/audio/music/low-tide-bossa.json';
import cashUp from '../../public/audio/music/cash-up.json';
import crate from '../../public/audio/music/the-crate-on-saturday.json';
import dotsWay from '../../public/audio/music/small-change-dots-way.json';
import title from '../../public/audio/music/small-change.json';
import stingList from '../../public/audio/music/stings.json';

const files: Record<string, Track & { swing: number; chords: { name: string }[] }> = {
  'small-change': title, 'low-tide-bossa': bossa, 'cash-up': cashUp, 'small-change-dots-way': dotsWay, 'before-opening': beforeOpening, 'before-opening-again': beforeOpeningAgain, 'the-crate-on-saturday': crate,
};
const tunes: Record<string, { beat: number; notes: { t: number; end: number; p: number }[] }> = {
  'small-change': titleTune, 'low-tide-bossa': bossaTune, 'cash-up': cashUpTune, 'small-change-dots-way': dotsWayTune, 'before-opening': beforeOpeningTune, 'before-opening-again': beforeOpeningAgainTune, 'the-crate-on-saturday': crateTune,
};
const ids = allSongs.map(({ id }) => id);
const trackOf = (id: string) => files[id]!;
const stingFiles = stingList.stings as StingFile[];

describe('the till and the songs', () => {
  const [low, high] = rangeOf('scan');

  it.each(ids)('%s: over no chord does the scanner find a note that rubs against the tune', (id) => {
    const { beat, notes } = tunes[id]!;
    const { chords, duration } = trackOf(id);
    expect(notes.length).toBeGreaterThan(70);
    expect(chords.at(-1)!.end).toBeCloseTo(duration, 1);
    for (const { t, end, name, tones, scale, root } of chords) {
      expect(new Set(tones).size, `${name} at ${t}`).toBeGreaterThanOrEqual(2);
      expect(root).toBeGreaterThanOrEqual(0);
      const held = notes.filter((note) => Math.min(end, note.end) - Math.max(t, note.t) > beat / 2);
      const rubs = [...tones, ...scale].filter((tone) => held.some(({ p }) => [1, 11].includes((((tone - p) % 12) + 12) % 12)));
      expect(rubs, `${name} at ${t}`).toEqual([]);
    }
  });

  // Once the lead-in was counted twice, and the till kept clear of notes that had not come yet.
  it.each(ids)('%s: the tune that the till knows lies on the beats of the recording', (id) => {
    const { beats, swing } = trackOf(id);
    const eighths = beats.slice(1).flatMap((next, i) => [beats[i]!, beats[i]! + swing * (next - beats[i]!)]);
    const late = tunes[id]!.notes.map(({ t }) => Math.min(...eighths.map((beat) => Math.abs(t - beat)))).toSorted((a, b) => a - b);
    expect(late[late.length >> 1]).toBeLessThan(0.05);
  });

  it.each(ids)('%s: a basket is a melody that stays within the scanner, however few notes a chord leaves', (id) => {
    const { chords, duration } = trackOf(id);
    const rng = createRng(1, id);
    const melody = createMelody(rng);
    let before = 0;
    let same = 0;
    let count = 0;
    for (let time = chords[0]!.t; time < duration; time += range(rng, 0.3, 0.9)) {
      const chord = chords.findLast(({ t }) => t <= time)!;
      const note = melody.next(chord, [low, high], time);
      expect(note).toBeGreaterThanOrEqual(low);
      expect(note).toBeLessThanOrEqual(high);
      expect([...chord.tones, ...chord.scale]).toContain(note % 12);
      if (note === before) same++;
      before = note;
      count++;
    }
    expect(same / count).toBeLessThan(0.1);
  });
});

describe('the five notes', () => {
  it('are there in every kind and key', () => {
    for (const kind of stingKinds) expect(stingFiles.filter((file) => file.kind === kind)).toHaveLength(7);
  });

  it('come in the key of the house without a song, and otherwise in one that suits the chords', () => {
    for (const kind of stingKinds) expect(pickSting(stingFiles, kind, null, 0)?.key).toBe('F');
    for (const id of ids) {
      const track = trackOf(id);
      let [home, rubs] = [0, 0];
      const first = track.chords[0]!.t;
      let steps = 0;
      for (let time = first; time < track.duration - 3; time += 0.5, steps++) {
        const { tones } = pickSting(stingFiles, 'stamp', track, time)!;
        const chord = track.chords.findLast(({ t }) => t <= time)!;
        home += tones.filter((tone) => [...chord.tones, ...chord.scale].includes(tone)).length / 5;
        rubs += tones.filter((tone) => !chord.tones.includes(tone) && chord.tones.some((other) => [1, 11].includes((tone - other + 12) % 12))).length / 5;
      }
      expect(home / steps, id).toBeGreaterThan(0.6);
      expect(rubs / steps, id).toBeLessThan(0.4);
    }
  });

  it('wait for the beat if it is near', () => {
    const { beats } = trackOf('low-tide-bossa');
    expect(untilBeat({ beats }, beats[10]! - 0.2)).toBeCloseTo(0.2);
    expect(untilBeat({ beats }, beats[10]! + 0.01)).toBe(beats[11]! - beats[10]! < 0.36 ? beats[11]! - beats[10]! - 0.01 : 0);
    expect(untilBeat({ beats }, 10_000)).toBe(0);
  });
});

/* ------------------------------------------------------------------ on the air */

interface Playing extends PlaySong {
  url: string;
  time: number;
}

/** A shop, a loudspeaker of paper, and a clock that one can turn. */
async function openShop({ preset = 'slice', lengthOf = (id: string) => trackOf(id).duration, refuse = (url: string): unknown => (url ? null : url) } = {}) {
  const sim = createSim({ seed: 1, ...getPreset(preset).game }, { systems });
  let playing: Playing | null = null;
  let stands = false;
  let wall = 0;
  const heard: { url: string; from: number }[] = [];
  const levels: number[] = [];
  const stops: number[] = [];
  const places: unknown[] = [];
  const captions: string[] = [];
  const errors: string[] = [];
  const idOf = (url: string) => /([\w-]+)\.mp3$/.exec(url)![1]!;
  const speaker = {
    mixer: null,
    async play(url: string, options: PlaySong = {}) {
      const error = refuse(url);
      const mine = { ...options, url, time: options.from ?? 0 };
      playing = mine;
      await Promise.resolve();
      if (error) {
        playing = null;
        if (error !== 'not allowed') options.onFail?.(error);
        return false;
      }
      heard.push({ url, from: options.from ?? 0 });
      return playing === mine;
    },
    prepare() {},
    stop(fade = 1.5) {
      if (playing) stops.push(fade);
      playing = null;
    },
    level: (gain: number) => void levels.push(gain),
    get time() {
      return playing?.time ?? null;
    },
  };
  const song = createSongClock();
  let arrives = () => {};
  const audio = {
    speaker: speaker as typeof speaker | null, state: 'running', song, onSpeaker: (listener: () => void) => void (arrives = listener), radioAt: (spot: unknown) => void places.push(spot), veiled: () => {},
    tell: ({ text }: { text: string }) => void captions.push(text),
  };
  const ctx = { sim, audio, log: { error: (_: string, error: unknown) => void errors.push(String(error)) }, test: {} } as unknown as Ctx;
  const module = createMusic();
  vi.spyOn(performance, 'now').mockImplementation(() => wall);
  await module.init!(ctx);
  const settle = async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  };
  await settle();

  /** Seconds of the shop and of the song. */
  async function pass(seconds: number, isOver = () => false) {
    for (let i = 0; i < seconds * 10 && !isOver(); i++) {
      wall += 100;
      sim.tick();
      for (const event of sim.drain()) module.event!(ctx, event);
      if (playing && !stands) {
        const now: Playing = playing;
        now.time += 0.1;
        if (now.time >= (now.url.includes('stings') ? 2.4 : lengthOf(idOf(now.url)))) {
          playing = null;
          now.onEnd?.();
        }
      }
      song.frame(wall / 1000);
      module.frame!(ctx, 0.1, 0);
      await settle();
    }
  }
  return {
    ctx, sim, audio, pass, heard, levels, stops, places, captions, errors, song,
    music: () => ctx.test!.music(),
    log: (...what: Aired['what'][]) => ctx.test!.music().log.filter((entry) => what.length === 0 || what.includes(entry.what)),
    stand: (on = true) => void (stands = on),
    reset: () => module.reset!(ctx),
    /** The first click. */
    click() {
      [audio.speaker, audio.state] = [speaker, 'running'];
      arrives();
    },
    event: (event: object) => module.event!(ctx, event as never),
  };
}

const realFetch = globalThis.fetch;
beforeEach(() => {
  globalThis.fetch = (async (path: string) => {
    const file = path.endsWith('stings.json') ? stingList : files[/([\w-]+)\.json$/.exec(path)?.[1] ?? ''];
    return { ok: file !== undefined, status: file ? 200 : 404, arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(file)).buffer };
  }) as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  vi.restoreAllMocks();
});

describe('a day on the air', () => {
  it('has the title song on the title page, Dot in the morning, the bossa by day, Cash Up in the evening, and quiet at night', async () => {
    const shop = await openShop();
    shop.ctx.music.page('title');
    await shop.pass(170);
    // Once through, some seconds of sea, and from the beginning again.
    const [first, second] = shop.log('start');
    expect([first, second]).toMatchObject([{ id: 'small-change' }, { id: 'small-change' }]);
    expect(shop.log('end')[0]).toMatchObject({ id: 'small-change', section: '' });
    expect(second!.time - shop.log('end')[0]!.time).toBeGreaterThan(5);
    expect(second!.time - shop.log('end')[0]!.time).toBeLessThan(15);
    expect(shop.places).toEqual([null]);

    shop.ctx.music.page(null);
    await shop.pass(15);
    expect(shop.log('leave')).toHaveLength(1);
    expect(shop.log('leave')[0]!.time - shop.log('part').at(-1)!.time).toBeLessThan(3);
    expect(shop.music()).toMatchObject({ part: 'morning', song: 'before-opening', audible: true });
    expect(shop.places.at(-1)).toEqual(PIANO);

    shop.sim.do({ type: 'shop.open' });
    await shop.pass(20);
    // From now on it comes from the counter.
    expect(shop.places.at(-1)).toMatchObject({ y: 1.03 });
    await shop.pass(600, () => shop.sim.state.clock.phase === 'evening');
    await shop.pass(200);
    const byPart = (part: string) => new Set(shop.log('start').filter((entry) => entry.part === part).map(({ id }) => id));
    expect(byPart('open')).toEqual(new Set(['low-tide-bossa']));
    expect([...byPart('closing'), ...byPart('evening')]).toContain('cash-up');
    expect([...byPart('closing'), ...byPart('evening')]).not.toContain('low-tide-bossa');
    expect(shop.log('start').filter(({ part }) => part === 'open').length).toBeGreaterThanOrEqual(2);

    shop.sim.do({ type: 'clock.set', time: 22.5 * HOUR });
    await shop.pass(20);
    expect(shop.music()).toMatchObject({ part: 'night', song: null });
    expect(shop.ctx.music.sea).toBeGreaterThan(0.5);
    expect(shop.errors).toEqual([]);
    expect(shop.captions).toContain('On the radio: Low Tide Bossa');
  });

  it('leaves a song on the bar line where a phrase ends', async () => {
    const shop = await openShop();
    shop.sim.do({ type: 'shop.open' });
    await shop.pass(40);
    shop.sim.do({ type: 'clock.set', phase: 'closing' });
    await shop.pass(20);
    const [leave] = shop.log('leave');
    const { sections, beats } = trackOf('low-tide-bossa');
    const near = Math.min(...[...beats, ...sections.map(({ end }) => end)].map((time) => Math.abs(leave!.at + shop.stops[0]! * 0.4 - time)));
    expect(leave!.id).toBe('low-tide-bossa');
    expect(near).toBeLessThan(0.15);
    await shop.pass(10);
    expect(shop.music().song).toBe('cash-up');
  });

  it('switched off it is silent, the till has the key of the house, and the station goes on', async () => {
    const shop = await openShop();
    shop.sim.do({ type: 'shop.open' });
    await shop.pass(30);
    expect(shop.song.now?.chord).toBeTruthy();
    const before = shop.music().time!;
    shop.sim.do({ type: 'radio.switch', on: false });
    await shop.pass(20);
    expect(shop.song.now).toBeNull();
    expect(shop.music()).toMatchObject({ song: 'low-tide-bossa', audible: false });
    shop.sim.do({ type: 'radio.switch', on: true });
    await shop.pass(1);
    expect(shop.music().audible).toBe(true);
    expect(shop.heard.at(-1)!.from).toBeGreaterThan(before + 19);
    expect(shop.heard.at(-1)!.from).toBeLessThan(before + 21);

    // The knob: louder than usual, and nothing at all.
    shop.sim.do({ type: 'radio.turn', volume: 1 });
    await shop.pass(0.5);
    expect(shop.levels.at(-1)).toBeGreaterThan(1.5);
    shop.sim.do({ type: 'radio.turn', volume: 0 });
    await shop.pass(0.5);
    expect(shop.music()).toMatchObject({ song: 'low-tide-bossa', audible: false });
    expect(shop.song.now).toBeNull();
  });

  it('goes on after a file that is broken, and says so', async () => {
    const shop = await openShop({ refuse: (url) => (url.includes('bossa') ? new Error('no music in it') : null) });
    shop.sim.do({ type: 'shop.open' });
    await shop.pass(60);
    expect(shop.errors).toEqual(['Error: Low Tide Bossa does not play: no music in it']);
    expect(shop.music()).toMatchObject({ part: 'open', song: 'cash-up', audible: true });
    // Ten minutes later it gets another chance. A long day, for this once.
    shop.sim.do({ type: 'clock.pace', pace: 1 });
    await shop.pass(1500, () => shop.errors.length > 1);
    expect(shop.errors).toHaveLength(2);
  });

  it('gives up a song that stands still, and waits for a browser that wants a click first', async () => {
    const shop = await openShop();
    shop.sim.do({ type: 'shop.open' });
    await shop.pass(20);
    shop.stand();
    await shop.pass(12);
    expect(shop.errors).toEqual(['Error: Low Tide Bossa does not play: it stands still']);

    let clicked = false;
    const shy = await openShop({ refuse: () => (clicked ? null : 'not allowed') });
    shy.sim.do({ type: 'shop.open' });
    await shy.pass(15);
    expect(shy.music().audible).toBe(false);
    clicked = true;
    await shy.pass(5);
    expect(shy.music().audible).toBe(true);
    expect(shy.errors).toEqual([]);
  });

  it('without any sound the station still knows what it would play, and the title waits', async () => {
    const shop = await openShop();
    shop.audio.speaker = null;
    shop.audio.state = 'waiting';
    shop.ctx.music.page('title');
    await shop.pass(20);
    expect(shop.log('start')).toEqual([]);
    expect(shop.places).toEqual([null]);
    shop.ctx.music.page(null);
    shop.sim.do({ type: 'shop.open' });
    await shop.pass(60);
    expect(shop.music()).toMatchObject({ song: 'low-tide-bossa', audible: false });
    expect(shop.heard).toEqual([]);
  });

  it('with the first click the title begins at its beginning, and not from the radio', async () => {
    const shop = await openShop();
    [shop.audio.speaker, shop.audio.state] = [null, 'waiting'];
    shop.ctx.music.page('title');
    await shop.pass(20);
    shop.click();
    await shop.pass(2);
    expect(shop.places).toEqual([null, null]);
    expect(shop.heard).toEqual([{ url: './audio/music/small-change.mp3', from: 0 }]);
  });

  it('goes on if the next part of the day was only a mistake', async () => {
    const shop = await openShop();
    shop.sim.do({ type: 'shop.open' });
    await shop.pass(30);
    shop.sim.do({ type: 'clock.set', phase: 'closing' });
    await shop.pass(0.5);
    shop.sim.do({ type: 'clock.set', phase: 'open' });
    await shop.pass(20);
    expect(shop.log('leave')).toEqual([]);
    expect(shop.music()).toMatchObject({ song: 'low-tide-bossa', audible: true });
  });

  it('plays a wish out of turn and returns to the programme', async () => {
    const shop = await openShop();
    shop.sim.do({ type: 'shop.open' });
    await shop.pass(20);
    shop.ctx.music.play('cash-up');
    await shop.pass(2);
    expect(shop.music()).toMatchObject({ song: 'cash-up', part: 'open' });
    expect(shop.ctx.music.jump(-2)).toBe(true);
    await shop.pass(20);
    expect(shop.music().song ?? shop.music().next).toBe('low-tide-bossa');
    expect(() => shop.ctx.music.play('moon-cheese')).toThrow('no song');
  });
});

describe('Dot upstairs', () => {
  /** On the way from the title page into a morning. */
  async function wakeUp(day: number) {
    const shop = await openShop();
    shop.sim.do({ type: 'clock.set', day });
    shop.sim.drain();
    shop.ctx.music.page('title');
    await shop.pass(30);
    shop.ctx.music.page(null);
    return shop;
  }

  it('begins the first morning with the title tune, some seconds after the band has gone, and is announced once', async () => {
    const shop = await wakeUp(1);
    await shop.pass(12);
    const [leave] = shop.log('leave');
    const start = shop.log('start').at(-1)!;
    expect(start.id).toBe('small-change-dots-way');
    const stands = shop.log('part').at(-1)!.time;
    expect(start.time - stands).toBeGreaterThanOrEqual(6);
    expect(start.time - stands).toBeLessThanOrEqual(9.5);
    expect(start.time - leave!.time).toBeGreaterThan(3);
    expect(shop.places.at(-1)).toEqual(PIANO);
    expect(shop.song.now?.chord).toBeTruthy();
    await shop.pass(110);
    expect(shop.captions).toEqual(['Upstairs, a piano']);
    // After it she looks for the next sheet. The station has nothing to say in the morning.
    await shop.pass(75);
    expect(shop.music()).toMatchObject({ song: 'before-opening-again', audible: true });
    expect(shop.captions).toEqual(['Upstairs, a piano', 'Upstairs, a piano']);
    expect(shop.log('signal')).toEqual([]);
  });

  it('lets the sea and the street step back before her first note, slowly, and come again when she has stopped', async () => {
    const shop = await wakeUp(1);
    const seen: number[] = [];
    const watch = async (steps: number) => {
      for (let i = 0; i < steps; i++) {
        await shop.pass(0.5);
        seen.push(shop.ctx.music.aside);
      }
    };
    await watch(4);
    expect(seen.at(-1)).toBe(0);
    while (!shop.ctx.music.atPiano) await watch(1);
    expect(seen.at(-1)).toBeGreaterThan(0.75);
    await watch(40);
    expect(seen.at(-1)).toBe(1);
    const loud = (aside: number) => Object.fromEntries(street.loops!({ sim: shop.sim, music: { aside } } as never).map(({ key, db }) => [key, db!]));
    const [before, now] = [loud(0), loud(1)];
    expect([before.sea! - now.sea!, before.street! - now.street!, before.wind! - now.wind!]).toEqual([expect.closeTo(3), expect.closeTo(3), 0]);

    shop.sim.do({ type: 'shop.open' });
    await watch(40);
    expect(seen.at(-1)).toBe(0);
    for (const [i, value] of seen.entries()) expect(Math.abs(value - (seen[i - 1] ?? 0))).toBeLessThan(0.3);
  });

  it.each([[5, 'the-crate-on-saturday'], [6, 'the-crate-on-saturday'], [7, 'before-opening-again']])('on day %i she begins with %s', async (day, id) => {
    const shop = await wakeUp(day);
    await shop.pass(12);
    expect(shop.log('start').at(-1)!.id).toBe(id);
  });

  // Twenty moments, spread over her three pieces.
  it.each([[1, 7], [2, 7], [5, 6]])('on day %i ends the phrase whenever the sign is turned, and only then the radio begins', async (day, times) => {
    const shop = await openShop();
    for (let i = 0; i < times; i++) {
      shop.sim.do({ type: 'clock.set', day });
      shop.ctx.music.page('title');
      await shop.pass(3);
      shop.ctx.music.page(null);
      await shop.pass(15, () => shop.ctx.music.atPiano && shop.music().audible);
      const { song, duration } = shop.music();
      const track = trackOf(song!);
      shop.ctx.music.jump(3 + (duration! - 12) * ((i + 0.37) / times));
      await shop.pass(0.5);
      const turned = shop.log().at(-1)!.time;
      shop.sim.do({ type: 'shop.open' });
      await shop.pass(28, () => shop.music().audible && !shop.ctx.music.atPiano);

      const news = shop.log().filter(({ time }) => time >= turned);
      const open = news.find(({ what, id }) => what === 'part' && id === 'open')!;
      const leave = news.find(({ what }) => what === 'leave')!;
      const radio = news.find(({ what, part }) => what === 'start' && part === 'open')!;
      expect(leave.id).toBe(song);
      expect(leave.time - open.time).toBeLessThanOrEqual(10);
      const ends = track.phrases!.map(({ end }) => Math.abs(end - 0.28 - leave.at));
      const isAtRest = !track.phrases!.some(({ t, end }) => t <= leave.at && leave.at < end);
      expect(isAtRest || Math.min(...ends) < 0.15, `${song} at ${leave.at}`).toBe(true);
      expect(shop.stops.at(-1)).toBeLessThan(0.5);
      // Then the bell and some steps, and then the counter.
      expect(radio.id).toBe('low-tide-bossa');
      expect(radio.time - leave.time).toBeGreaterThan(2.5);
      expect(radio.time - leave.time).toBeLessThan(6);
      expect(shop.places.at(-1)).toMatchObject({ y: 1.03 });
    }
    expect(shop.errors).toEqual([]);
  });

  it('does not care whether the radio is on, and at what volume', async () => {
    const shop = await wakeUp(2);
    shop.sim.do({ type: 'radio.turn', volume: 0.1 });
    shop.sim.do({ type: 'radio.switch', on: false });
    await shop.pass(15);
    expect(shop.music()).toMatchObject({ song: 'before-opening', audible: true });
    expect(shop.levels.at(-1)).toBeCloseTo(1, 5);
    shop.sim.do({ type: 'shop.open' });
    await shop.pass(30);
    expect(shop.music()).toMatchObject({ part: 'open', song: 'low-tide-bossa', audible: false });
    expect(shop.heard.filter(({ url }) => url.includes('bossa'))).toEqual([]);
  });

  it('waits with a page that is hidden, and goes on where she was', async () => {
    const shop = await wakeUp(1);
    await shop.pass(40);
    const before = shop.music().time!;
    shop.audio.state = 'resting';
    shop.stand();
    await shop.pass(60);
    shop.stand(false);
    shop.audio.state = 'running';
    await shop.pass(2);
    expect(shop.music()).toMatchObject({ song: 'small-change-dots-way', audible: true });
    expect(shop.music().time! - before).toBeLessThan(3);
    expect(shop.captions).toEqual(['Upstairs, a piano']);
    expect(shop.errors).toEqual([]);
  });

  it('plays on when a morning is loaded into a morning, and otherwise what belongs there', async () => {
    const shop = await wakeUp(1);
    await shop.pass(40);
    shop.reset();
    await shop.pass(5);
    expect(shop.log('start').filter(({ part }) => part === 'morning')).toHaveLength(1);
    expect(shop.music()).toMatchObject({ song: 'small-change-dots-way', audible: true });
    // From there to a Saturday at noon, and by way of the title page into its morning.
    shop.sim.do({ type: 'clock.set', day: 6, phase: 'open', time: 12 * HOUR });
    shop.reset();
    await shop.pass(20);
    expect(shop.music()).toMatchObject({ part: 'open', song: 'low-tide-bossa', audible: true });
    shop.ctx.music.page('title');
    await shop.pass(10);
    shop.sim.do({ type: 'clock.set', day: 6 });
    shop.reset();
    shop.ctx.music.page(null);
    await shop.pass(14);
    expect(shop.music()).toMatchObject({ part: 'morning', song: 'the-crate-on-saturday', audible: true });
    expect(shop.errors).toEqual([]);
  });

  it('takes her hands off the keys for a scene, at once, and goes on with the phrase afterwards', async () => {
    const shop = await wakeUp(1);
    await shop.pass(45);
    const { time } = shop.music();
    expect(shop.ctx.music.atPiano).toBe(true);
    shop.ctx.music.upstairs(false);
    expect(shop.music().audible).toBe(false);
    expect(shop.ctx.music.atPiano).toBe(false);
    expect(shop.stops.at(-1)).toBeLessThan(0.2);
    await shop.pass(30);
    expect(shop.music().audible).toBe(false);
    expect(shop.song.now).toBeNull();
    shop.ctx.music.upstairs(true);
    await shop.pass(0.5);
    const again = shop.heard.at(-1)!;
    expect(again.url).toContain('small-change-dots-way');
    expect(trackOf('small-change-dots-way').phrases!.map(({ t }) => t)).toContain(again.from);
    expect(time! - again.from).toBeGreaterThanOrEqual(0);
    expect(time! - again.from).toBeLessThan(10);
    expect(shop.captions).toEqual(['Upstairs, a piano']);

    // A morning without a piano.
    const quiet = await wakeUp(2);
    quiet.ctx.music.upstairs(false);
    await quiet.pass(60);
    expect(quiet.music()).toMatchObject({ song: null, next: 'before-opening' });
    quiet.sim.do({ type: 'shop.open' });
    await quiet.pass(15);
    expect(quiet.music()).toMatchObject({ song: 'low-tide-bossa', audible: true });
  });
});

describe('the five notes over the radio', () => {
  it('lower it for as long as they take, and are written down for those who cannot hear them', async () => {
    const shop = await openShop();
    shop.sim.do({ type: 'shop.open' });
    await shop.pass(20);
    const usual = shop.levels.at(-1)!;
    shop.event({ type: 'line.opened', tick: 0, line: 'x', cents: 0 });
    await shop.pass(0.5);
    expect(shop.levels.at(-1)! / usual).toBeCloseTo(10 ** (-5 / 20), 2);
    await shop.pass(2);
    expect(shop.levels.at(-1)).toBeCloseTo(usual, 5);
    expect(shop.log('sting').map(({ id }) => id.split('-')[0])).toEqual(['pairing']);
    expect(shop.captions).toContain('Five notes: a new supplier');
  });

  it('never sound twice at once: the larger one waits a little, the smaller one is left out', async () => {
    const shop = await openShop();
    shop.ctx.music.upstairs(false);
    await shop.pass(1);
    for (const kind of ['stamp', 'stamp', 'chapter', 'lamp'] as const) shop.ctx.music.sting(kind);
    await shop.pass(6);
    const [stamp, chapter, ...more] = shop.log('sting');
    expect([stamp!.id, chapter!.id, more]).toEqual(['stamp-F', 'chapter-F', []]);
    expect(chapter!.time - stamp!.time).toBeGreaterThanOrEqual(0.95);
    // One that comes too late is not worth it.
    shop.ctx.music.sting('lamp');
    shop.ctx.music.sting('chapter');
    await shop.pass(1);
    shop.ctx.music.sting('lamp');
    await shop.pass(8);
    expect(shop.log('sting').map(({ id }) => id)).toEqual(['stamp-F', 'chapter-F', 'lamp-F', 'chapter-F']);
  });

  it('are there for the events that have earned them', () => {
    expect(Object.keys(moments).toSorted()).toEqual(['line.opened', 'room.bought']);
  });
});

it('the clock says which part of the day it is, unless a page is open', () => {
  const at = (phase: 'morning' | 'open' | 'closing' | 'evening', hour: number) => ({ clock: { phase, time: hour * HOUR, day: 1, pace: 9, opens: 0, closes: 0 } });
  expect(partOf(at('open', 12), null)).toBe('open');
  expect(partOf(at('evening', 19.5), null)).toBe('evening');
  expect(partOf(at('evening', 22.5), null)).toBe('night');
  expect(partOf(at('open', 12), 'title')).toBe('title');
});
