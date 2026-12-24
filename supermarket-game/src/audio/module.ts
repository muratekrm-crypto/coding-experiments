/**
 * Everything one hears. What the simulation, the interface and the plan tell is turned into sound by the rules in map/.
 * Browsers let a page make sound only after a click or a key; until then, and where they never do, the game runs on
 * silently. How to add a sound: art/sound/README.md.
 */
import type { Ctx, Module } from '../app';
import type { RoomId } from '../data/types';
import type { SimEvent } from '../sim/types';
import { EYE_CROUCHED, EYE_STANDING } from '../sim/systems/player';
import { onCue, type UiCue } from '../ui/cues';
import { loadBank, type Bank } from './bank';
import type { Caption } from './captions';
import { createChances, type Chances } from './chances';
import type { Played } from './diary';
import { maps as allMaps } from './maps';
import { createMixer, type Mixer, type Veil, type Volumes } from './mixer';
import type { Harmony } from './notes';
import { render, type Rendered, type Scripted } from './offline';
import { createPlayer, type Own } from './player';
import type { AnyRule, Hit, Rule, SoundMap, SoundOptions } from './rules';
import { createSongClock, type SongClock, type SongPlace } from './song';
import { createHouse, type Ear, type House, type Spot } from './space';
import { createSpeaker, type Speaker } from './speaker';
import { RATE, type SoundId } from './table';
import type { Voice } from './voices';

export interface Audio {
  /** Plays one sound. `why` goes into the diary. Where a rule in map/ can say it, write a rule. */
  play(id: SoundId, options?: SoundOptions, why?: string): void;
  /** Plays samples that were made just now, on the volume of the voices. null if nothing is heard. */
  speak(samples: Float32Array, rate: number, own: Own, why: string): Pick<Voice, 'stop'> | null;
  /** The chord that sounds now; null for the key of the house. A song that plays sets it by itself: see `song`. */
  setHarmony(harmony: Harmony | null): void;
  readonly song: SongClock;
  /** Music from files. null until the first click, and for ever where nothing may be heard. */
  readonly speaker: Speaker | null;
  /** Calls once the speaker is there. Returns a function that ends the waiting. */
  onSpeaker(listener: (speaker: Speaker) => void): () => void;
  /** Where the music comes from: out of the radio, or from upstairs. null: it has no place in the room, as on the title page. */
  radioAt(spot: Spot | null, by?: 'radio' | 'upstairs'): void;
  dialogue(on: boolean): void;
  glasses(on: boolean): void;
  /** false: the game may stand still, but one does not hear it, as on the title page. */
  veiled(on: boolean): void;
  /** From here the ear is asked for each frame, instead of from the player's place ten times a second. */
  listenFrom(ear: (() => Ear) | null): void;
  /** A door to the outside opens or falls shut: openings in src/data/specs/rooms.json. */
  door(id: string, open: boolean): void;
  onCaption(listener: (caption: Caption) => void): () => void;
  /** In words, what is not played through this module, such as music. */
  tell(caption: Caption): void;
  /** 'waiting' for the first click, 'running', 'resting' while the page is hidden, 'silent' if there is no sound here. */
  readonly state: 'waiting' | 'running' | 'resting' | 'silent';
  /** The sounds are loaded and unpacked. false: they never will be. */
  readonly loaded: Promise<boolean>;
}

declare module '../app' {
  interface Ctx {
    audio: Audio;
  }
}

declare module '../test/api' {
  interface TestApi {
    /** What was played, and why; also what was not, and why not. */
    sounds(): Played[];
    /** Events of this game for which no file in src/audio/map has a sound or a reason to be silent. */
    unheard(): string[];
    soundState(): Audio['state'];
    /** Where the song is, or null if none plays. */
    song(): SongPlace | null;
    /** Plays a list of sounds through the whole chain, faster than real time and without a device. */
    renderSounds(script: readonly Scripted[], seconds: number): Promise<Rendered>;
  }
}

const VOLUMES = ['volume', 'volumeMusic', 'volumeEffects', 'volumeVoices', 'volumeAmbience'] as const;
/** Seconds between two looks at what hums. A motor that starts is heard as soon as it is seen: once per tick. */
const LOOK = 0.1;
/** Where the size of the shop is measured: a place that is ours from the first day. */
const SHOP = [4, -3] as const;
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const;

export function createSound({ pack = './audio/sfx.wasm', maps = allMaps }: { pack?: string; maps?: readonly SoundMap[] } = {}): Module {
  const player = createPlayer(1);
  const song = createSongClock();
  const veil: Veil = { dialogue: false, glasses: false, paused: false };
  let isVeiled = true;
  const doors = new Set<string>();
  const unheard = new Set<string>();
  let chances: Chances | null = null;
  const waiting = new Set<(speaker: Speaker) => void>();

  let context: AudioContext | null = null;
  let mixer: Mixer | null = null;
  let speaker: Speaker | null = null;
  let bank: Bank | null = null;
  let state: Audio['state'] = 'waiting';
  let house: House | null = null;
  /** Doors that stand open because people walk through them. */
  let opened: ReadonlySet<string> = new Set();
  let radio: Spot | null = null;
  let listenFrom: (() => Ear) | null = null;
  let own: Harmony | null = null;
  /** Seconds of the game since the chances were last asked. */
  let played = 0;
  let [time, look, last, owned] = [0, 0, 0, ''];

  /** Runs in the click itself: some browsers accept nothing later than that. */
  function wake(ctx: Ctx): void {
    if (state === 'silent' || document.hidden) return;
    context ??= createContext();
    if (!context) {
      fail();
      return;
    }
    try {
      if (!mixer) {
        mixer = createMixer(context);
        for (const name of VOLUMES) ctx.settings.watch(name, () => mixer?.volumes(readVolumes(ctx)));
        mixer.veil(veil);
        resize(ctx);
        speaker = createSpeaker(mixer);
        const made = context;
        made.addEventListener('statechange', () => settle(made));
        for (const listener of waiting) listener(speaker);
        waiting.clear();
      }
      if (context.state !== 'running') context.resume().catch(() => undefined);
      settle(context);
    } catch (error) {
      ctx.log.error('sound.start', error);
      fail();
    }
  }

  function fail(): void {
    state = 'silent';
    player.use(null, 'blocked');
    [context, mixer, speaker] = [null, null, null];
  }

  /** Voices are played only on a clock that runs: a resting one would start them all together when it wakes. */
  function settle(now: AudioContext): void {
    const runs = now.state === 'running';
    const changed = runs !== (state === 'running');
    state = runs ? 'running' : document.hidden ? 'resting' : 'waiting';
    if (changed || runs) use();
  }

  let used = false;
  function use(): void {
    const ready = state === 'running' && mixer !== null && bank !== null;
    if (ready === used) return;
    used = ready;
    player.use(ready && mixer && bank ? { mixer, bank } : null, state === 'running' ? 'loading' : 'blocked');
  }

  function play(hits: Hit | readonly Hit[] | null, why: string): void {
    if (!hits) return;
    for (const { sound, ...options } of Array.isArray(hits) ? hits : [hits as Hit]) player.play(sound, options, why);
  }

  /** The first map that knows an event decides; several may add to it. */
  function answer<E>(ctx: Ctx, name: string, event: E, rules: readonly (Rule<E> | undefined)[]): void {
    for (const rule of rules) {
      if (!rule) continue;
      try {
        play(rule(event, ctx, player), name);
      } catch (error) {
        ctx.log.error(`sound.${name}`, error);
      }
    }
  }

  function earOf({ sim }: Ctx): Ear {
    if (listenFrom) return listenFrom();
    const { x, z, heading, crouched } = sim.state.player;
    return { x, y: crouched ? EYE_CROUCHED : EYE_STANDING, z, heading };
  }

  /** Walls fall when rooms are bought; then the shop sounds larger. */
  function resize({ sim }: Ctx): void {
    const mine = sim.state.shop.rooms;
    house = createHouse((room: RoomId) => mine[room] !== undefined);
    player.house(house, doors);
    const [x, z] = SHOP;
    mixer?.rooms.inside.resize(house.echo(x, z));
  }

  /** One hears more of the street while somebody walks through a door. */
  function lookAtDoors({ sim }: Ctx): void {
    const swung = new Set(Object.entries(sim.state.walking.doors).filter(([, door]) => door.open > 0.3).map(([id]) => id));
    for (const id of opened) if (!swung.has(id)) doors.delete(id);
    for (const id of swung) doors.add(id);
    opened = swung;
  }

  function hearRadio(ctx: Ctx): void {
    if (speaker && radio && house) speaker.hear(house.hear(earOf(ctx), radio, doors));
  }

  return {
    id: 'sound',

    init(ctx) {
      // The same in every test, but no two evenings the same: or the same ship would call at every start.
      chances = createChances(maps.flatMap((map) => map.chances ?? []), ctx.test ? 2 : Date.now() % 1e6);
      const loaded = loadBank(new URL(pack, document.baseURI).href, (error) => ctx.log.error('sound.load', error)).then(
        (ready) => {
          bank = ready;
          use();
          return true;
        },
        (error: unknown) => {
          // A browser without sound is no mistake of the game; a pack that is missing is one.
          if (typeof OfflineAudioContext === 'function') ctx.log.error('sound.load', error);
          return false;
        },
      );

      ctx.audio = {
        play: (id, options = {}, why = 'asked') => void player.play(id, options, why),
        speak: (samples, rate, options, why) => player.speak(samples, rate, options, why),
        setHarmony(harmony) {
          own = harmony;
          player.harmony = song.now?.chord ?? own;
        },
        song,
        get speaker() {
          return speaker;
        },
        onSpeaker(listener) {
          if (speaker) listener(speaker);
          else waiting.add(listener);
          return () => void waiting.delete(listener);
        },
        radioAt(spot, by = 'radio') {
          radio = spot;
          speaker?.through(spot ? by : 'straight');
          hearRadio(ctx);
        },
        dialogue(on) {
          veil.dialogue = on;
          mixer?.veil(veil);
        },
        glasses(on) {
          veil.glasses = on;
          mixer?.veil(veil);
        },
        veiled(on) {
          isVeiled = on;
          veil.paused = on && ctx.paused;
          mixer?.veil(veil);
        },
        listenFrom(ear) {
          listenFrom = ear;
        },
        door(id, open) {
          if (open) doors.add(id);
          else doors.delete(id);
        },
        onCaption: (listener) => player.captions.on(listener),
        tell: (caption) => player.captions.tell(caption, time),
        get state() {
          return state;
        },
        loaded,
      };

      onCue((cue) => answer<UiCue>(ctx, `cue ${cue.name}`, cue, maps.map((map) => map.cues?.[cue.name])));
      for (const gesture of GESTURES) window.addEventListener(gesture, () => wake(ctx), { capture: true, passive: true });
      document.addEventListener('visibilitychange', () => {
        if (!context) return;
        (document.hidden ? context.suspend() : context.resume()).catch(() => undefined);
      });
      if (ctx.test) {
        ctx.test.sounds = () => player.diary.read();
        ctx.test.unheard = () => [...unheard].toSorted();
        ctx.test.soundState = () => state;
        ctx.test.song = () => song.now;
        ctx.test.renderSounds = async (script, seconds) => {
          await loaded;
          if (!bank) throw new Error('There are no sounds');
          return render(bank, script, seconds);
        };
      }
      last = performance.now();
    },

    reset(ctx) {
      player.silence();
      unheard.clear();
      owned = '';
      for (const map of maps) map.reset?.(ctx);
    },

    event(ctx, event) {
      const rules = maps.map((map) => map.events?.[event.type] as AnyRule | undefined);
      if (rules.some(Boolean)) answer<SimEvent>(ctx, event.type, event, rules);
      else if (!maps.some((map) => map.silent?.[event.type])) unheard.add(event.type);
    },

    tick(ctx) {
      for (const map of maps) play(map.tick?.(ctx, player) ?? null, 'tick');
    },

    frame(ctx, dt) {
      const now = performance.now();
      // In tests time runs without the clock on the wall; while paused only that one runs.
      const passed = Math.max(dt, Math.min(0.5, (now - last) / 1000));
      last = now;
      time += passed;
      player.frame(time, ctx.sim.state.tick, earOf(ctx));
      song.frame(time);
      player.harmony = song.now?.chord ?? own;

      look -= passed;
      played += dt;
      if (look <= 0) {
        look = LOOK;
        const mine = Object.keys(ctx.sim.state.shop.rooms).join();
        if (mine !== owned) resize(ctx);
        owned = mine;
        player.loops(maps.flatMap((map) => map.loops?.(ctx) ?? []));
        lookAtDoors(ctx);
        hearRadio(ctx);
        if (played > 0) for (const { name, hits } of chances?.pass(ctx, played) ?? []) play(hits, `now and then: ${name}`);
        played = 0;
      }
    },

    pause(_, paused) {
      veil.paused = paused && isVeiled;
      mixer?.veil(veil);
    },
  };
}

/** null where the browser has no sound or allows none. That is no mistake of the game, so nobody is told. */
function createContext(): AudioContext | null {
  // Some devices know only their own rate.
  for (const options of [{ sampleRate: RATE }, {}]) {
    try {
      return new AudioContext({ latencyHint: 'interactive', ...options });
    } catch {
      continue;
    }
  }
  return null;
}

function readVolumes({ settings }: Ctx): Volumes {
  return Object.fromEntries(VOLUMES.map((name) => [name, settings.get(name)])) as unknown as Volumes;
}
