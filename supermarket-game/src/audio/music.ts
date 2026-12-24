/**
 * Puts music on the air: the title song on the title page, Dot's piano upstairs in the morning, Ternsea FM on the counter
 * for the rest of the day, and the five notes of the title for small moments. What comes next is decided in radio.ts and
 * upstairs.ts, what there is in src/data/songs.ts.
 *
 * The station goes on while nobody listens: whoever switches the radio on again is in the middle of a song. Dot plays
 * whether the radio is on or not, and never against it.
 */
import type { Ctx, Module } from '../app';
import { stations, songOf, type DayPart, type Moment, type Song } from '../data/songs';
import { clockText, HOUR, seasonOf, weekdayOf } from '../shared/calendar';
import { createRng, pick, range } from '../shared/rng';
import type { EventOf, EventType, SimEvent, WorldState } from '../sim/types';
import { decibels, volumeCurve } from './mixer';
import type { Audio } from './module';
import { createProgramme, fits, phraseEnd, placeIn, radioSpot, SIGNAL, type Track } from './radio';
import type { Spot } from './space';
import { USUAL_VOLUME } from '../sim/systems/radio';
import { createStings, type StingFile, type StingKind, type Stings, type Told } from './stings';
import { createRecital, lastNote, phraseBegin, PIANO } from './upstairs';

/** Pages that have music of their own, whatever the clock in the shop says. */
export type Page = 'title' | 'night';

export interface Music {
  /** The page that is open, or null for the shop. */
  page(page: Page | null): void;
  /** The five notes, for something that is worth them. `caption` for those who cannot hear it. */
  sting(kind: StingKind, caption?: string): void;
  /** Out of turn: a wish, a festival. null ends it. Afterwards the programme goes on. */
  play(id: string | null): void;
  /**
   * For a scene: false, and Dot takes her hands off the keys at once, in the middle of a bar, or does not begin. true, and
   * she goes on with the phrase she was in. It lasts until somebody says otherwise or another game begins.
   */
  upstairs(on: boolean): void;
  /** She plays just now. Then nobody walks about up there. */
  readonly atPiano: boolean;
  /** Seconds from the beginning of the song, or below 0 from its end. False if none is on the air. */
  jump(seconds: number): boolean;
  /** How much of the sea one hears because of the music, 0 to 1: src/audio/map/radio.ts. */
  readonly sea: number;
  /** How far the sea and the street step back while Dot plays, 0 to 1: src/audio/map/street.ts. */
  readonly aside: number;
  readonly now: MusicNow;
}

export interface MusicNow {
  part: DayPart;
  /** What is on the air, heard or not. null between two songs. */
  song: string | null;
  title: string | null;
  /** It comes out of a loudspeaker. */
  audible: boolean;
  /** Seconds into the song and its length; between two songs those until the next one, or null if none is coming. */
  time: number | null;
  duration: number | null;
  section: string | null;
  bar: number | null;
  chord: string | null;
  /** The next one, between two songs. */
  next: string | null;
}

/** What has happened on the air. */
export interface Aired {
  /** Seconds since the page was opened. */
  time: number;
  /** In the shop. */
  day: number;
  clock: string;
  part: DayPart;
  what: 'part' | 'start' | 'join' | 'leave' | 'end' | 'off' | 'signal' | 'sting' | 'sea' | 'failed';
  /** The song or the sting. */
  id: string;
  /** Seconds into the song. */
  at: number;
  section: string;
}

declare module '../app' {
  interface Ctx {
    music: Music;
  }
}

declare module '../test/api' {
  interface TestApi {
    music(): MusicNow & { log: Aired[] };
    musicJump(seconds: number): boolean;
    musicPage(page: Page | null): void;
    musicPlay(id: string | null): void;
    sting(kind: StingKind): void;
  }
}

/**
 * Which moments the five notes are for. 'stamp': a stamp in the book. 'pairing': two things belong together that did not
 * before. 'lamp': a light goes on for good. 'chapter': a new page of the story. A new feature adds one line for its event.
 */
export const moments: { [K in EventType]?: (event: EventOf<K>, ctx: Ctx) => { kind: StingKind; caption: string } | null } = {
  'line.opened': () => ({ kind: 'pairing', caption: 'Five notes: a new supplier' }),
  'room.bought': () => ({ kind: 'lamp', caption: 'Five notes: the shop has grown' }),
};

const CAPTIONS: Readonly<Record<StingKind, string>> = { stamp: 'Five notes: a stamp', pairing: 'Five notes: these two belong together', lamp: 'Five notes: a light goes on', chapter: 'Five notes: a new chapter' };

const FOLDER = './audio/music/';
/** Decibels of the radio in each part of the day. */
const LEVELS: Readonly<Record<DayPart, number>> = { title: 0, morning: 0, open: 0, closing: -1, evening: -2, night: -9 };
/** The five notes are made louder than the songs. As a signal between two of them they are softer. */
const SIGNAL_LEVEL = -11;
/** The radio while the five notes sound over it. */
const DUCK = -5;
/** Seconds: a song is left at the end of a phrase between these two, and takes so long to go. */
const LEAVE = { slow: { least: 1.5, most: 12, fade: 3 }, quick: { least: 0.2, most: 2.5, fade: 1.6 } } as const;
/** Dot lifts her hands a moment before the next phrase would begin, and the dampers take the rest. */
const HANDS_OFF = { before: 0.28, fade: 0.32, atOnce: 0.14 } as const;
/** A song with so few seconds left is not cut off. */
const NEARLY = 20;
/** Seconds of quiet before the first song of a part of the day: the bell on the door and the first steps come first. */
const FIRST = [2.5, 4.5] as const;
/** Seconds of sea between two rounds of the title song, and before the first. */
const SEA = { between: 9, first: 0.4 } as const;
/** Seconds in which the sea and the street step back for the piano, and come again. */
const ASIDE = 2.5;
/** Seconds of real time after which a song that does not move on counts as broken. */
const STUCK = 8;
const LOG_LENGTH = 800;

type Air =
  /** Nothing fits. `left`: seconds until somebody looks again. */
  | { kind: 'quiet'; left: number }
  | { kind: 'breath'; song: Song; left: number; signal: boolean; wished: boolean }
  | { kind: 'song'; song: Song; track: Track; time: number; leave: { at: number; fade: number } | null; wished: boolean };

type OnAir = Extract<Air, { kind: 'song' }>;

/** `programme: false`: only what is asked for, and somebody else decides where it is heard. For stages. */
export function createMusic({ programme: hasProgramme = true }: { programme?: boolean } = {}): Module {
  const rng = createRng(3, 'music');
  const programmes = new Map(stations.map((station) => [station.id, createProgramme(station.songs, rng)]));
  const recital = createRecital(rng);
  const tracks = new Map<string, Track>();
  const loading = new Set<string>();
  const log: Aired[] = [];
  const isTitle = (song: Song) => song.parts.includes('title');
  const isDots = (song: Song) => song.from === 'upstairs';

  let page: Page | null = null;
  let part: DayPart | null = null;
  /** When this part of the day began. */
  let since = 0;
  /** Dot may play; and the song she has already been announced with. */
  let mayPlay = true;
  let announced: Air | null = null;
  let air: Air = { kind: 'quiet', left: 0 };
  let stings: Stings | null = null;
  /** Seconds that music has been on the air, and when the clock on the wall was looked at last. */
  let [clock, last] = [0, 0];

  /** The song of `air` comes out of the loudspeaker; or it has been asked to. */
  let isHeard = false;
  let isStarting = false;
  let hasEnded = false;
  let failure: unknown = null;
  /** Not to be asked again before this moment. */
  let patience = 0;
  let isSignalling = false;
  let moved = { time: -1, still: 0 };

  let [level, duckedUntil, lookAt, pathFrom, sea, aside] = [NaN, 0, 0, 0, 0, 0];
  let spot: Spot | 'title' | null = null;

  const programmeOf = (ctx: Ctx) => programmes.get(ctx.sim.state.radio.station) ?? [...programmes.values()][0];

  function note(ctx: Ctx, what: Aired['what'], id = '', at = 0): void {
    const { day, time } = ctx.sim.state.clock;
    const section = air.kind === 'song' ? (placeIn(air.track, at)?.section ?? '') : '';
    log.push({ time: round(clock), day, clock: clockText(time), part: part ?? 'morning', what, id, at: round(at), section });
    if (log.length > LOG_LENGTH) log.splice(0, log.length - LOG_LENGTH);
  }

  /* ---------------------------------------------------------------- what comes next */

  function want(ctx: Ctx, { id }: Song): void {
    if (tracks.has(id) || loading.has(id)) return;
    loading.add(id);
    fetchJson(`${id}.json`)
      .then((track) => tracks.set(id, track as Track))
      .catch((error: unknown) => {
        if (air.kind === 'breath' && air.song.id === id) fail(ctx, air.song, error);
        else ctx.log.error('music.song', error);
      })
      .finally(() => loading.delete(id));
  }

  /** `soon`: seconds until the first song of a new part of the day. */
  function plan(ctx: Ctx, soon?: number): void {
    if (part === 'title') {
      const title = stations.flatMap(({ songs }) => songs).find(isTitle);
      air = title ? { kind: 'breath', song: title, left: soon ?? SEA.between, signal: false, wished: false } : { kind: 'quiet', left: Infinity };
    } else if (part === 'morning' && hasProgramme) {
      const isFirst = soon !== undefined;
      const next = recital.next(ctx.sim.state.clock.day, clock, isFirst);
      // The title may still be fading while the eyes open.
      if (next) air = { kind: 'breath', song: next.song, left: isFirst ? Math.max(soon, since + next.wait - clock) : next.wait, signal: false, wished: false };
      else air = { kind: 'quiet', left: 60 };
    } else {
      const next = hasProgramme ? programmeOf(ctx)?.next(momentOf(ctx.sim.state, part ?? 'morning'), clock) : null;
      if (next) air = { kind: 'breath', song: next.song, left: soon ?? next.wait, signal: soon === undefined && next.signal, wished: false };
      else air = { kind: 'quiet', left: 5 };
    }
    if (air.kind !== 'breath') return;
    want(ctx, air.song);
    if (part === 'title') note(ctx, 'sea', '', 0);
    ctx.audio.speaker?.prepare(`${FOLDER}${air.song.id}.mp3`);
  }

  /** The next part of the day. What fits it as well goes on. */
  function turn(ctx: Ctx, next: DayPart): void {
    const isQuick = part === 'title' || next === 'title';
    const isFirst = part === null;
    [part, since] = [next, clock];
    note(ctx, 'part', next);
    if (next === 'title') recital.forget();
    if (air.kind !== 'song') {
      if (air.kind === 'breath' && air.wished) return;
      plan(ctx, next === 'title' ? SEA.first : isFirst && next !== 'morning' ? undefined : range(rng, ...FIRST));
      return;
    }
    if (air.wished || (next !== 'title' && fits(air.song, momentOf(ctx.sim.state, next)))) {
      air.leave = null;
      return;
    }
    if (isDots(air.song) && !isQuick) {
      air.leave = isHeard ? { at: lastNote(air.track, air.time) - HANDS_OFF.before, fade: HANDS_OFF.fade } : { at: air.time, fade: 0 };
      return;
    }
    const { least, most, fade } = isQuick ? LEAVE.quick : LEAVE.slow;
    if (!isQuick && air.track.duration - air.time < NEARLY) return;
    air.leave = { at: isHeard ? phraseEnd(air.track, air.time + least, air.time + most) - fade * 0.4 : air.time, fade: isHeard ? fade : 0 };
  }

  function over(ctx: Ctx, { song }: OnAir): void {
    if (isDots(song)) recital.played(song, clock);
    else programmeOf(ctx)?.aired(song.id, clock);
    hush(ctx);
  }

  /** Nothing of ours is in the loudspeaker any more. */
  function hush(ctx: Ctx, fade?: number): void {
    if (fade !== undefined) ctx.audio.speaker?.stop(fade);
    if (isHeard || isStarting) ctx.audio.song.follow(null);
    [isHeard, isStarting, hasEnded, failure, isSignalling] = [false, false, false, null, false];
  }

  function fail(ctx: Ctx, song: Song, error: unknown): void {
    ctx.log.error('music.song', new Error(`${song.title} does not play: ${reasonOf(error)}`));
    note(ctx, 'failed', song.id, air.kind === 'song' ? air.time : 0);
    tracks.delete(song.id);
    if (isDots(song)) recital.broken(song);
    else programmeOf(ctx)?.broken(song.id, clock);
    hush(ctx, 0.3);
    // The title page has only this one: it is tried again after a while. The radio takes the next.
    plan(ctx, part === 'title' ? 30 : range(rng, ...FIRST));
  }

  /* ---------------------------------------------------------------- on the air */

  const canSound = ({ speaker, state }: Audio) => speaker !== null && state === 'running';
  const isUpstairs = () => air.kind !== 'quiet' && isDots(air.song);
  const isAudible = ({ audio, sim }: Ctx) => canSound(audio) && (!hasProgramme || part === 'title' || (isUpstairs() ? mayPlay : sim.state.radio.on && sim.state.radio.volume > 0));

  function breathe(ctx: Ctx, breath: Extract<Air, { kind: 'breath' }>, passed: number): void {
    // The title song waits for the first click: nobody shall miss its beginning.
    if (part === 'title' && !isAudible(ctx)) return;
    if (isDots(breath.song) && !mayPlay) return;
    breath.left -= passed;
    if (breath.signal && breath.left <= SIGNAL) {
      breath.signal = false;
      signal(ctx);
    }
    const track = tracks.get(breath.song.id);
    if (breath.left > 0 || !track) {
      if (!track) want(ctx, breath.song);
      return;
    }
    air = { kind: 'song', song: breath.song, track, time: 0, leave: null, wished: breath.wished };
    if (!isAudible(ctx)) note(ctx, 'start', air.song.id);
  }

  function goOn(ctx: Ctx, on: OnAir, passed: number): void {
    const { speaker } = ctx.audio;
    if (failure !== null) return fail(ctx, on.song, failure);
    if (speaker && isAudible(ctx)) {
      if (isHeard) {
        on.time = speaker.time ?? on.time;
        watch(on, passed);
      } else if (!isStarting && clock >= patience) start(ctx, on);
    } else {
      if (isHeard || isStarting) {
        note(ctx, 'off', on.song.id, on.time);
        hush(ctx, 0.12);
      }
      // The station goes on without us. So does Dot, unless she has stopped herself.
      if (part !== 'title' && (mayPlay || !isDots(on.song))) on.time += passed;
      hasEnded = on.time >= on.track.duration;
    }
    if (hasEnded) {
      note(ctx, 'end', on.song.id, on.track.duration);
      over(ctx, on);
      plan(ctx);
    } else if (on.leave && on.time >= on.leave.at) {
      const { fade } = on.leave;
      note(ctx, 'leave', on.song.id, on.time);
      over(ctx, on);
      speaker?.stop(fade);
      pathFrom = clock + fade * 1.1;
      plan(ctx, fade * 1.1 + (part === 'title' ? SEA.first : range(rng, ...FIRST)));
    }
  }

  /** From its beginning, or from where the station is by now. */
  function start(ctx: Ctx, on: OnAir): void {
    const { speaker, song } = ctx.audio;
    if (!speaker) return;
    const from = on.time > 0.5 ? on.time : 0;
    const isBack = isDots(on.song) && from === phraseBegin(on.track, from);
    setPath(ctx);
    [isStarting, isSignalling, hasEnded] = [true, false, false];
    setLevel(ctx, 0.02);
    song.follow(null);
    note(ctx, from > 0 ? 'join' : 'start', on.song.id, from);
    const isMine = () => air === on && isStarting;
    void speaker
      .play(`${FOLDER}${on.song.id}.mp3`, {
        from,
        fade: from === 0 ? 0.1 : isBack ? 0.05 : 0.6,
        onEnd: () => void (hasEnded = air === on),
        onFail: (error) => void (failure = air === on ? (error ?? 'the file is broken') : failure),
      })
      .then((plays) => {
        if (!isMine()) return;
        isStarting = false;
        if (!plays) {
          patience = clock + 2;
          return;
        }
        isHeard = true;
        moved = { time: -1, still: 0 };
        song.follow(on.track, () => speaker.time);
        if (part === 'title' || announced === on || (from > 0 && !isDots(on.song))) return;
        announced = on;
        ctx.audio.tell({ text: isDots(on.song) ? 'Upstairs, a piano' : `On the radio: ${on.song.title}`, weight: 0, pan: 0, distance: 0, seconds: 4 });
      });
  }

  /**
   * A song that stands still although it should not: a file that breaks off, a network that is gone. Only the time counts in
   * which the page itself went on: on a computer that is busy with something else for ten seconds, nothing moves.
   */
  function watch(on: OnAir, passed: number): void {
    if (on.time !== moved.time) moved = { time: on.time, still: 0 };
    else if ((moved.still += passed) > STUCK) failure = 'it stands still';
  }

  function signal(ctx: Ctx): void {
    const { speaker } = ctx.audio;
    note(ctx, 'signal');
    if (!speaker || !isAudible(ctx)) return;
    isSignalling = true;
    setLevel(ctx, 0.02);
    void speaker.play(`${FOLDER}stings/${pick(rng, ['lamp', 'stamp'])}-F.mp3`, { fade: 0.1, onEnd: () => void (isSignalling = false) });
  }

  function setLevel(ctx: Ctx, seconds: number): void {
    const knob = part === 'title' || !hasProgramme || isUpstairs() ? 1 : volumeCurve(ctx.sim.state.radio.volume) / volumeCurve(USUAL_VOLUME);
    const isDucked = clock < duckedUntil;
    const next = knob * decibels(LEVELS[part ?? 'open'] + (isSignalling ? SIGNAL_LEVEL : 0) + (isDucked ? DUCK : 0));
    if (Math.abs(next - level) < 1e-4 || !ctx.audio.speaker) return;
    level = next;
    ctx.audio.speaker.level(next, seconds);
  }

  /** The radio stands where it stands, and so does the piano; on the title page there is neither. While a song goes, it goes from where it was. */
  function setPath(ctx: Ctx): void {
    const isLeaving = air.kind === 'song' && air.leave !== null;
    if (!hasProgramme || isLeaving || clock < pathFrom) return;
    if (part === 'title') {
      if (spot !== 'title') ctx.audio.radioAt(null);
      spot = 'title';
      return;
    }
    if (isUpstairs()) {
      if (spot !== PIANO) ctx.audio.radioAt(PIANO, 'upstairs');
      spot = PIANO;
      return;
    }
    const next = radioSpot(ctx.sim.state);
    if (spot && spot !== 'title' && Math.hypot(next.x - spot.x, next.y - spot.y, next.z - spot.z) < 0.01) return;
    spot = next;
    ctx.audio.radioAt(next);
  }

  /** On the title page the sea comes with the coda, stays between two rounds and goes when the band begins. */
  function seaNow(): number {
    if (part === 'night') return 0.7;
    if (part !== 'title') return 0;
    if (air.kind !== 'song') return 1;
    const coda = air.track.sections.at(-1);
    const rising = coda ? (air.time - coda.t) / Math.max(1, air.track.duration - coda.t) : 0;
    return Math.max(0, Math.min(1, Math.max(1 - air.time / 6, rising)));
  }

  /** One listens before the first note, and for the whole piece. Slowly, so that nobody notices it as a hand on a knob. */
  function step(seconds: number): void {
    const listens = isUpstairs() && mayPlay && (air.kind === 'song' || (air.kind === 'breath' && air.left < ASIDE));
    aside = Math.max(0, Math.min(1, aside + (listens ? seconds : -seconds) / ASIDE));
  }

  function told(ctx: Ctx, given: Told | null, caption?: string): void {
    if (!given) return;
    duckedUntil = clock + given.wait + given.duration - 0.3;
    note(ctx, 'sting', `${given.kind}-${given.key}`, air.kind === 'song' ? air.time + given.wait : 0);
    ctx.audio.tell({ text: caption ?? CAPTIONS[given.kind], weight: 1, pan: 0, distance: 0, seconds: given.duration });
  }

  const under = () => (air.kind === 'song' && isHeard ? air.track : null);

  function sting(ctx: Ctx, kind: StingKind, caption?: string): void {
    told(ctx, stings?.play(kind, clock, under(), ctx.audio.song.now) ?? null, caption);
  }

  function play(ctx: Ctx, id: string | null): void {
    const song = id === null ? null : songOf(id);
    if (song === undefined) throw new Error(`There is no song ${id}`);
    if (air.kind === 'song') {
      note(ctx, 'leave', air.song.id, air.time);
      over(ctx, air);
    }
    ctx.audio.speaker?.stop(0.8);
    if (!song) {
      plan(ctx);
      return;
    }
    air = { kind: 'breath', song, left: 0, signal: false, wished: true };
    want(ctx, song);
  }

  function upstairs(ctx: Ctx, on: boolean): void {
    if (on === mayPlay) return;
    mayPlay = on;
    if (on || air.kind !== 'song' || !isDots(air.song)) return;
    note(ctx, 'off', air.song.id, air.time);
    if (isHeard || isStarting) hush(ctx, HANDS_OFF.atOnce);
    air.time = phraseBegin(air.track, air.time);
  }

  function jump(seconds: number): boolean {
    if (air.kind !== 'song') return false;
    air.time = Math.max(0, Math.min(air.track.duration, seconds < 0 ? air.track.duration + seconds : seconds));
    // The next frame begins it anew, from there.
    [isHeard, isStarting, patience] = [false, false, 0];
    return true;
  }

  function now(ctx: Ctx): MusicNow {
    const on = air.kind === 'song' ? air : null;
    const place = on && placeIn(on.track, on.time);
    const chord = on?.track.chords.findLast(({ t }) => t <= on.time);
    return {
      part: part ?? 'morning',
      song: on?.song.id ?? null,
      title: on?.song.title ?? null,
      audible: isHeard && isAudible(ctx),
      time: on ? round(on.time) : air.kind === 'breath' ? round(air.left) : null,
      duration: on?.track.duration ?? null,
      section: place?.section ?? null,
      bar: place?.bar ?? null,
      chord: (chord as { name?: string } | undefined)?.name ?? null,
      next: air.kind === 'breath' ? air.song.id : null,
    };
  }

  return {
    id: 'music',

    init(ctx) {
      ctx.music = {
        page(next) {
          page = next;
          ctx.audio.veiled(next !== 'title');
        },
        sting: (kind, caption) => sting(ctx, kind, caption),
        play: (id) => play(ctx, id),
        jump,
        upstairs: (on) => upstairs(ctx, on),
        get atPiano() {
          return air.kind === 'song' && isDots(air.song) && mayPlay;
        },
        get sea() {
          return sea;
        },
        get aside() {
          return aside;
        },
        get now() {
          return now(ctx);
        },
      };
      fetchJson('stings.json').then(
        (list) => {
          stings = createStings((list as { stings: StingFile[] }).stings, fetchSound, () => ctx.audio.speaker?.mixer ?? null, (error) => ctx.log.error('music.sting', error));
        },
        (error: unknown) => ctx.log.error('music.sting', error),
      );
      // What was said before the first click nobody has heard.
      ctx.audio.onSpeaker(() => {
        [level, spot, lookAt] = [NaN, null, 0];
      });
      last = performance.now();
      if (!ctx.test) return;
      ctx.test.music = () => ({ ...now(ctx), log: [...log] });
      ctx.test.musicJump = jump;
      ctx.test.musicPage = (next) => ctx.music.page(next);
      ctx.test.musicPlay = (id) => play(ctx, id);
      ctx.test.sting = (kind) => sting(ctx, kind);
    },

    reset() {
      stings?.clear();
      mayPlay = true;
    },

    event(ctx, event) {
      const moment = (moments[event.type] as ((event: SimEvent, ctx: Ctx) => { kind: StingKind; caption: string } | null) | undefined)?.(event, ctx);
      if (moment) sting(ctx, moment.kind, moment.caption);
    },

    frame(ctx, dt) {
      const wall = performance.now();
      // As in module.ts: in tests time runs without the clock on the wall; while paused only that one runs.
      const passed = Math.max(dt, Math.min(0.5, (wall - last) / 1000));
      last = wall;
      // A hidden page rests with everything on it, and goes on where it was.
      if (ctx.audio.state === 'resting') return;
      clock += passed;

      const next = partOf(ctx.sim.state, page);
      if (next !== part) turn(ctx, next);
      if (clock >= lookAt) {
        lookAt = clock + 0.4;
        setPath(ctx);
      }
      if (isSignalling && !isAudible(ctx)) hush(ctx, 0.12);
      if (air.kind === 'song') goOn(ctx, air, passed);
      else if (air.kind === 'breath') breathe(ctx, air, passed);
      else if ((air.left -= passed) <= 0) plan(ctx);

      told(ctx, stings?.frame(clock, under(), ctx.audio.song.now) ?? null);
      setLevel(ctx, clock < duckedUntil ? 0.1 : 0.7);
      sea = seaNow();
      step(passed);
    },
  };
}

const round = (value: number) => Math.round(value * 100) / 100;

const reasonOf = (error: unknown) => (error as { message?: string } | null)?.message || String(error);

async function fetchSound(file: string): Promise<ArrayBuffer> {
  const answer = await fetch(FOLDER + file);
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  return answer.arrayBuffer();
}

async function fetchJson(file: string): Promise<unknown> {
  return JSON.parse(new TextDecoder().decode(await fetchSound(file))) as unknown;
}

/** From ten at night until five the shop is asleep. */
const [NIGHT, DAWN] = [22, 5];

export function partOf({ clock }: Pick<WorldState, 'clock'>, page: Page | null): DayPart {
  if (page) return page;
  const hour = clock.time / HOUR;
  return clock.phase === 'evening' && (hour >= NIGHT || hour < DAWN) ? 'night' : clock.phase;
}

export function momentOf(state: Pick<WorldState, 'clock'> & { weather?: { kind?: string } }, part: DayPart): Moment {
  const { day, time } = state.clock;
  return { part, season: seasonOf(day), weekday: weekdayOf(day), hour: time / HOUR, weather: state.weather?.kind ?? null };
}
