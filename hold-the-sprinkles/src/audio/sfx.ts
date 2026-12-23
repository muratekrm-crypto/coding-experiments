// Which sound plays for which event, following the feedback table in the brief.
// One sound per event only for hand plucks; everything faster is a texture
// whose level and rate follow a rate (the brush, scraper, vac and deck by
// sprinkles a second, the swarm and the crew by what they take, the candy by
// pops a second, finished tiles by tiles a second), and events that can come
// in bursts are merged (a busbot's beeps, a colony's moves, plaques). Pouring
// is a rattle whose level follows the pour rate, tally ticks that speed up,
// and one register ring at the end, scaled to the amount. The bus, the small
// wander in pitch and time, and whether a sound carries information (the
// podcast preset keeps only those) come from the table in cues.ts; an event
// says otherwise where the same sound means something else.

import { TOOL_RIDE, TOOL_VAC } from '../content/tools.ts';
import { TRAVEL } from '../content/travel.ts';
import { DU, DV, GU_MASK, GU_SHIFT, V_MAX, surfDist, tileCenterU, tileCenterV } from '../sim/geom.ts';
import { BTN_USE, SRC_ANTS, SRC_BOTS, SRC_BRUSH, SRC_FLIES, SRC_FLIES_PARKED, SRC_POSTS, SRC_RIDE, SRC_SCRAPER, SRC_VAC, type Sim, type SimEvent } from '../sim/state.ts';
import type { FlyPose } from '../render/moments.ts';
import type { AudioEngine, LoopHandle } from './engine.ts';
import { CANDY_POPS, PENTATONIC, type SoundName } from './synth.ts';

/** Within this many seconds of the last pluck the tick climbs a step; after a longer pause it starts again. */
export const CLIMB_WINDOW = 0.6;

/** Purchases closer together than this many seconds climb in pitch. */
export const BUY_CLIMB_WINDOW = 3;
/** Plaques that go up within this many seconds of each other are heard as one. */
export const PLAQUE_GAP = 0.6;
/** Above this many tiles a second the rising figures merge into one shimmer. */
export const SHIMMER_ABOVE = 4;
/** Above this many candy pops a second the single pops merge into one crackle whose rate and level follow them. */
export const CRACKLE_ABOVE = 12;
/** Single pops played in one display frame at most; more in a frame are carried by the crackle. */
export const POPS_PER_FRAME = 2;
/**
 * Seconds a pour (or an unload) that began and ended between two display frames is still heard for: with instant
 * deposit the whole pouch goes down in one tick (D39), and its rattle would stop as it started, with no tally at
 * all. Its rattle runs on this long instead, the tally ticks racing up over it as the counter rolls to the run's
 * total (counters.ts: 99.9% of the way in this time), and the register closes it then.
 */
export const RUN_HEARD = 0.6;

/** A candy pop this far from the player (metres along the surface) is quieter: full up close, a fifth at the farthest. */
export function popGain(metres: number): number {
  return Math.min(1, Math.max(0.2, 1.15 - metres / 40));
}

/** A drip this far from the player (metres along the glaze) is quieter: full within a few metres, two fifths at the farthest it lands. */
export function dripGain(metres: number): number {
  return Math.min(1, Math.max(0.4, 1.1 - metres / 50));
}

/** A colony packing up this far away (metres): full beside it, gone beyond about twenty (ants are quiet). */
export function colonyGain(metres: number): number {
  const x = Math.max(0, 1 - metres / 20);
  return 0.7 * x * x;
}

/** The housefly's buzz this far away (metres): full beside it, gone beyond about twelve (it is a fly). */
export function buzzGain(metres: number): number {
  const x = Math.max(0, 1 - metres / 12);
  return x * x;
}

/** How loud and how fast something that runs sounds now. */
export interface Level {
  gain: number;
  rate: number;
}
const level = (): Level => ({ gain: 0, rate: 1 });
function set(out: Level, gain: number, rate: number): Level {
  out.gain = gain;
  out.rate = rate;
  return out;
}
/** The level being worked out in frame(): one at a time, each read before the next is made. */
const _level = level();

/** The crackle's level and playback rate for a chain popping this many pieces a second (0 gain below the threshold). */
export function crackleLevel(perSec: number, out: Level = level()): Level {
  if (perSec <= CRACKLE_ABOVE) return set(out, 0, 1);
  const over = Math.log2(perSec / CRACKLE_ABOVE);
  return set(out, Math.min(0.85, 0.4 + 0.16 * over), 1 + Math.min(0.4, 0.12 * over));
}

/**
 * The Glazier's engine: quieter and lower at a standstill, up a few semitones
 * at its top speed. `speed` over `top`, both in metres a second.
 */
export function engineLevel(speed: number, top: number, idleSecs = 0, out: Level = level()): Level {
  const x = Math.min(1, Math.abs(speed) / Math.max(0.1, top));
  // left standing, it settles to a murmur after a few seconds rather than droning on
  const settle = Math.max(ENGINE_IDLE_FLOOR, 1 - Math.max(0, idleSecs - ENGINE_IDLE_AFTER) / 4);
  return set(out, (0.32 + 0.3 * x) * settle, 0.82 + 0.4 * x);
}

/** Seconds the Glazier stands still before its engine settles, and the share of its idle level it settles to. */
export const ENGINE_IDLE_AFTER = 2;
export const ENGINE_IDLE_FLOOR = 0.35;

/** The zipline's pulley along the ride (0 at the tower, 1 at the far one): it gathers speed and slows at the end. */
export function zipLevel(progress: number, out: Level = level()): Level {
  const x = Math.min(1, Math.max(0, progress));
  const pace = Math.sin(Math.PI * x);
  return set(out, 0.3 + 0.35 * pace, 0.75 + 0.55 * pace);
}

/**
 * The swarm's buzz for this many sprinkles a second taken by the flies (0 gain
 * = silent). Kept low: with the flies trained it can run for hours.
 */
export function swarmLevel(perSec: number, out: Level = level()): Level {
  if (perSec < 1) return set(out, 0, 1);
  const l = Math.log10(1 + perSec);
  return set(out, Math.min(0.32, 0.1 + 0.06 * l), 0.94 + Math.min(0.12, 0.03 * l));
}

/** Sprinkles the crew take between them (ants, busbots, the fan posts, the parked swarm): their texture follows the sum. */
export const CREW_SOURCES = [SRC_ANTS, SRC_BOTS, SRC_POSTS, SRC_FLIES_PARKED] as const;

/**
 * The crew's texture for this many sprinkles a second taken by the crew (0 gain
 * = silent): far off and low, it runs for hours under everything else.
 */
export function crewLevel(perSec: number, out: Level = level()): Level {
  if (perSec < 2) return set(out, 0, 1);
  const l = Math.log10(perSec / 2);
  return set(out, Math.min(0.45, 0.12 + 0.11 * l), 0.9 + Math.min(0.25, 0.07 * l));
}

/** The room's level while the world runs (the hum of the cold case and the fan, under everything). */
export const ROOM_GAIN = 0.6;

/** Beeps of busbots that took or finished a block by themselves, and colonies' moves, closer together than this (seconds) are heard as one. */
export const BURST_MERGE = 0.5;

/** A sound that runs while something is going on, fading out when it stops. */
interface Hum {
  name: SoundName;
  loop: LoopHandle | null;
  quiet: number;
}

/** Playback rate of a purchase that is the n-th in a quick run (0 = the first). */
export function buyRate(streak: number): number {
  return 2 ** ((Math.min(streak, 10) * 0.7) / 12);
}

/** Gain and rate of a granular texture for a removal rate in sprinkles a second (0 gain = silent). */
export function textureLevel(perSec: number, out: Level = level()): Level {
  if (perSec < 0.5) return set(out, 0, 1);
  const l = Math.log10(1 + perSec);
  return set(out, Math.min(0.85, 0.16 + 0.17 * l), 0.85 + Math.min(0.5, 0.14 * l));
}

/** The pentatonic step for the next pluck. Pure, so the rule can be tested. */
export function nextStep(prev: number, sinceLast: number): number {
  if (sinceLast > CLIMB_WINDOW || prev < 0) return 0;
  return (prev + 1) % PENTATONIC.length;
}

/**
 * A rattle into an inlet with its tally ticks: the pouch's pour and the
 * Glazier's hopper each have their own, since both can run at once and either
 * can end while the other goes on.
 */
interface Rattle {
  loop: LoopHandle | null;
  /** Its level while the world runs (silenced while it does not). */
  gain: number;
  /** Seconds it has run, for the tally's speed. */
  time: number;
  tallyIn: number;
  /** Display frames since the run began (none: it began and ended between two frames). */
  frames: number;
  /** The register's level owed when a run that was never heard has rattled RUN_HEARD; -1 while none is owed. */
  ring: number;
}
/** No pour and no unload under way. */
const AT_REST: Readonly<Rattle> = { loop: null, gain: 0, time: 0, tallyIn: 0, frames: 0, ring: -1 };

export class Sfx {
  private readonly audio: AudioEngine;
  private step = -1;
  private lastPluck = -1e9;
  private readonly pour: Rattle = { ...AT_REST };
  private readonly unload: Rattle = { ...AT_REST };
  private nearFull = false;
  /** Seconds since the game on screen was put there, on the presentation clock. */
  private now = 0;
  private lastBuy = -1e9;
  /** When a plaque's sound last played: plaques that go up together are heard once. */
  private lastPlaque = -1e9;
  private buyStreak = 0;
  /** Presentation times of recent finished tiles (the last second). */
  private readonly tiles: number[] = [];
  private shimmer: LoopHandle | null = null;
  private shimmerQuiet = 0;
  /** Presentation times of recent candy pops (the last second), the single pops played this frame, the next variant, the crackle. */
  private readonly pops: number[] = [];
  private popsNow = 0;
  private popNext = 0;
  private crackle: LoopHandle | null = null;
  private crackleQuiet = 0;
  /** The level of the nearest pop of the last second, for the crackle. */
  private popNear = 0;
  /** Removal rates of the area tools, smoothed, and their textures. */
  private readonly tex = [
    { src: SRC_BRUSH, name: 'brush' as SoundName, last: -1, rate: 0, loop: null as LoopHandle | null, quiet: 0 },
    { src: SRC_SCRAPER, name: 'scrape' as SoundName, last: -1, rate: 0, loop: null as LoopHandle | null, quiet: 0 },
    { src: SRC_VAC, name: 'vac' as SoundName, last: -1, rate: 0, loop: null as LoopHandle | null, quiet: 0 },
    { src: SRC_RIDE, name: 'deck' as SoundName, last: -1, rate: 0, loop: null as LoopHandle | null, quiet: 0 },
  ];
  /** The vac's motor while it pulls, the Glazier's engine while it is driven, the zipline's pulley on a ride. */
  private readonly motor: Hum = { name: 'vacMotor', loop: null, quiet: 0 };
  private readonly engine: Hum = { name: 'engine', loop: null, quiet: 0 };
  private readonly pulley: Hum = { name: 'zip', loop: null, quiet: 0 };
  /** Seconds the Glazier has stood still. */
  private idle = 0;
  /** The housefly's buzz while its wings beat; where the drip on its way lands. */
  private readonly buzz: Hum = { name: 'buzz', loop: null, quiet: 0 };
  /** The buzz's level this frame (for the tests). */
  buzzLevel = 0;
  /** The trained swarm's buzz while it takes: the flies' count at the last frame, their rate smoothed, the level (for the tests). */
  private readonly swarm: Hum = { name: 'swarm', loop: null, quiet: 0 };
  private swarmLast = -1;
  private swarmRate = 0;
  swarmLevel = 0;
  private dripU = 0;
  private dripV = 0;
  /** The crew at work round the donut, and the room under everything (the ambience bus). */
  private readonly crew: Hum = { name: 'crew', loop: null, quiet: 0 };
  private crewLast = -1;
  private crewRate = 0;
  crewLevel = 0;
  private readonly room: Hum = { name: 'room', loop: null, quiet: 0 };
  /**
   * Each colony where it stood at the last display frame (a colony that moves itself is heard from there), by its
   * place in the rules' list, closed up with it when a colony is picked up.
   */
  private readonly colonyWas: { u: number; v: number }[] = [];

  constructor(audio: AudioEngine) {
    this.audio = audio;
  }

  event(ev: SimEvent, sim: Sim): void {
    const a = this.audio;
    switch (ev.t) {
      case 'pluck': {
        if (ev.index > 0) break; // a multi-pluck is one gesture: one tick
        this.step = nextStep(this.step, this.now - this.lastPluck);
        this.lastPluck = this.now;
        a.play(`tick${this.step}` as SoundName);
        break;
      }
      case 'pouchFull':
      case 'hopperFull':
        a.play('thump');
        break;
      case 'blocked':
        a.play('dull');
        break;
      case 'gust':
        a.play('gust');
        break;
      case 'gustBounce':
        // the wall sends it back: a shorter rush, lower
        a.play('whoosh', { rate: 0.8, gain: 0.55 });
        break;
      case 'pourStart':
      case 'unloadStart': {
        const r = ev.t === 'pourStart' ? this.pour : this.unload;
        // a run still being heard out is closed first, with its register
        if (r.ring >= 0) this.closeRun(r, r.ring);
        this.openRun(r, sim);
        break;
      }
      case 'pourEnd':
      case 'unloadEnd': {
        const r = ev.t === 'pourEnd' ? this.pour : this.unload;
        const dollars = ev.mc / 100_000;
        const g = Math.min(1, 0.55 + 0.12 * Math.log10(1 + dollars * 10));
        // begun and ended between two frames (instant deposit, the whole hopper at once): never heard yet, so
        // it rattles on for RUN_HEARD and the register closes it then (rattle())
        if (r.loop && r.frames === 0) r.ring = g;
        else this.closeRun(r, g);
        break;
      }
      case 'buy': {
        this.buyStreak = this.now - this.lastBuy <= BUY_CLIMB_WINDOW ? this.buyStreak + 1 : 0;
        this.lastBuy = this.now;
        const r = buyRate(this.buyStreak);
        a.play('stamp', { rate: r });
        a.play('drawer', { rate: r, delay: 0.05, gain: 0.8 });
        break;
      }
      case 'cert':
        a.play('chord');
        if (ev.credit) a.play('stamp');
        break;
      case 'tileDone':
        this.tiles.push(this.now);
        if (this.tilesPerSec() <= SHIMMER_ABOVE && !this.shimmer) a.play('tile');
        break;
      case 'zoneDone':
        a.play('jingle');
        break;
      case 'place':
        a.play('set');
        break;
      case 'pickup':
        a.play('pickup');
        // a colony taken out of the list: the ones after it move down a place, and where each stood goes with it
        if (ev.kind === 'colony' && ev.index < this.colonyWas.length) this.colonyWas.splice(ev.index, 1);
        break;
      case 'refused':
        a.play('dull');
        break;
      case 'hop':
        a.play('hop');
        break;
      case 'land':
        a.play('land');
        break;
      case 'travelStart':
        if (ev.kind === 'tube') a.play('whoosh');
        break;
      case 'travelEnd':
        a.play('land', { rate: ev.kind === 'tube' ? 1.15 : 0.9 });
        break;
      case 'assign':
        // the player's own order is acknowledged; a busbot taking work by itself (the planner) is decoration,
        // and a run of them is one beep
        if (ev.planner) a.play('beep', { gain: 0.6, info: false, merge: BURST_MERGE });
        else a.play('beep');
        break;
      case 'botDone':
        // a busbot done: the beep a tone lower; several done together are one
        a.play('beep', { rate: 0.75, gain: 0.8, merge: BURST_MERGE });
        break;
      case 'ticketPrinted':
        a.play('printer');
        break;
      case 'ticketDone':
        a.play('bell');
        break;
      case 'find':
        a.play('sting');
        break;
      case 'pop': {
        // a piece of popping candy went: its own little crackle, until so many go that the crackle takes over
        this.pops.push(this.now);
        const p = sim.s.p;
        const g = popGain(surfDist(p.u, p.v, ((ev.cell & GU_MASK) + 0.5) * DU, -V_MAX + ((ev.cell >>> GU_SHIFT) + 0.5) * DV));
        this.popNear = Math.max(this.popNear, g);
        if (this.popsPerSec() <= CRACKLE_ABOVE && !this.crackle && this.popsNow < POPS_PER_FRAME) {
          this.popsNow++;
          a.play(`pop${this.popNext}` as SoundName, { gain: g });
          this.popNext = (this.popNext + 1) % CANDY_POPS;
        }
        break;
      }
      case 'perk':
        // chalk on the board for a rule taken, the eraser for one put back
        a.play(ev.on ? 'chalk' : 'erase');
        break;
      case 'mugLifted':
        // the giant hand lifts the mug: heard wherever the drip will land, it is that big
        this.dripU = ev.u;
        this.dripV = ev.v;
        a.play('mug', { gain: 0.8 });
        break;
      case 'drip': {
        const p = sim.s.p;
        a.play('splash', { gain: dripGain(surfDist(p.u, p.v, this.dripU, this.dripV)) });
        break;
      }
      case 'bell':
        // the service bell rung by hand, ending nothing: the player knows, it is decoration
        a.play('bell', { gain: 0.9, info: false });
        break;
      case 'ending':
        // the service bell rung on a clean donut: order up
        a.play('bell', { gain: 1 });
        break;
      case 'lastOne':
        // everything else has stopped: what the pouch and the hopper held is paid, with the register's ring
        if (ev.mc > 0) a.play('register', { gain: 0.8 });
        break;
      case 'lastCall':
        // last call: the bell at the Pass rung three times, slow and low
        a.play('bell', { rate: 0.84, gain: 0.85 });
        a.play('bell', { rate: 0.84, gain: 0.75, delay: 0.42 });
        a.play('bell', { rate: 0.84, gain: 0.7, delay: 0.84 });
        break;
      case 'lunchRush':
        // the bell at the Pass rung twice: the rush is on
        a.play('bell', { rate: 1.19, gain: 0.75 });
        a.play('bell', { rate: 1.19, gain: 0.6, delay: 0.16 });
        break;
      case 'flyShooed':
        // the tip it leaves
        a.play('register', { gain: 0.55, rate: 1.12 });
        break;
      case 'achievement':
        // a plaque goes up at the Pass, after whatever earned it has been heard
        if (this.now - this.lastPlaque > PLAQUE_GAP) a.play('plaque', { delay: 0.18 });
        this.lastPlaque = this.now;
        break;
      case 'fundOpen':
        // the catalog bought out: the spare wages go to the staff party from here on (news: information)
        a.play('horn', { delay: 0.7, gain: 0.8, info: true });
        break;
      case 'party':
        // a decoration goes up: the blower again, pitched by how many are up
        a.play('horn', { rate: 1 + 0.04 * ev.index, gain: 0.7 });
        break;
      case 'colonyMoved': {
        // the box picked up, lower and softer than the player's own pick-up; only heard near it: near where it is
        // picked up (the rules already have it at its new place, which can be far off at Last Call)
        const c = this.colonyWas[ev.index] ?? sim.s.colonies[ev.index];
        const g = c ? colonyGain(surfDist(sim.s.p.u, sim.s.p.v, c.u, c.v)) : 0;
        if (g > 0.01) a.play('pickup', { gain: g, rate: 0.8, bus: 'ambience', merge: BURST_MERGE });
        break;
      }
      case 'away':
        // the time away credited at once: what the crew took meanwhile is not being taken now
        this.crewLast = -1;
        break;
      default:
        break;
    }
  }

  /**
   * Another game on screen (app/game.ts setSim): what sounded in the last one stops, and nothing of it is measured
   * against this one, so that this one sounds as on a page just opened. One saved in the middle of a pour or an
   * unload rattles on with its own, and the splash of a drip on its way is heard from where it lands. The room hums
   * on: it is the same diner.
   */
  reset(sim: Sim): void {
    const s = sim.s;
    this.now = 0;
    for (const h of [this.motor, this.engine, this.pulley, this.buzz, this.swarm, this.crew, ...this.tex]) {
      h.loop?.stop();
      h.loop = null;
      h.quiet = 0;
    }
    this.shimmer?.stop();
    this.shimmer = null;
    this.shimmerQuiet = 0;
    this.crackle?.stop();
    this.crackle = null;
    this.crackleQuiet = 0;
    // no rate runs on, and the counts start from this game's: what the two differ by was taken by nobody
    for (const x of this.tex) {
      x.last = -1;
      x.rate = 0;
    }
    this.swarmLast = this.crewLast = -1;
    this.swarmRate = this.crewRate = 0;
    this.buzzLevel = this.swarmLevel = this.crewLevel = 0;
    this.tiles.length = 0;
    this.pops.length = 0;
    this.popsNow = 0;
    this.popNext = 0;
    this.popNear = 0;
    this.idle = 0;
    // the first pluck, purchase and plaque follow none, and the pouch has not been said to be nearly full
    this.step = -1;
    this.buyStreak = 0;
    this.lastPluck = this.lastBuy = this.lastPlaque = -1e9;
    this.nearFull = false;
    // a rattle stops with no register, the one still owed to a run that was never heard with it
    this.pour.loop?.stop();
    this.unload.loop?.stop();
    Object.assign(this.pour, AT_REST);
    Object.assign(this.unload, AT_REST);
    if (s.pourInlet >= 0) this.openRun(this.pour, sim);
    if (s.unloadInlet >= 0) this.openRun(this.unload, sim);
    // this game's was heard before it was saved: ended in the first tick, it closes at once with its register
    this.pour.frames = this.unload.frames = 1;
    this.noteColonies(sim);
    if (s.dripTiles.length > 0) {
      this.dripU = tileCenterU(s.dripTiles[0]);
      this.dripV = tileCenterV(s.dripTiles[0]);
    }
  }

  /** A milestone, with the ceremony the game decided: the fanfare, or for a flourish only the counter's wheels. */
  milestone(kind: 'full' | 'flourish'): void {
    this.audio.play(kind === 'full' ? 'fanfare' : 'ratchet');
  }

  /** Keep a hum going while `on`, at this level; let it fade and stop a little after. */
  private hum(h: Hum, on: boolean, gain: number, rate: number, dt: number): void {
    if (on) {
      if (!h.loop) h.loop = this.audio.loop(h.name);
      h.loop.setGain(gain);
      h.loop.setRate(rate);
      h.quiet = 0;
    } else if (h.loop) {
      h.quiet += dt;
      h.loop.setGain(0);
      if (h.quiet > 0.3) {
        h.loop.stop();
        h.loop = null;
      }
    }
  }

  /** A placement the rules would refuse: the same dull note as a blocked tool. */
  refused(): void {
    this.audio.play('dull');
  }

  /** The drop lets go of the mug (the drip clock says when): its whistle down, quieter the farther it lands. */
  dripFalls(u: number, v: number, pu: number, pv: number): void {
    this.audio.play('dripFall', { gain: dripGain(surfDist(pu, pv, u, v)) });
  }

  /** Once a display frame: the housefly buzzes while its wings beat (the fly clock), louder the nearer it is. */
  fly(pose: FlyPose, pu: number, pv: number, dt: number, live: boolean): void {
    const g = pose.on !== 0 ? pose.buzz * buzzGain(surfDist(pu, pv, pose.u, pose.v) + pose.h) : 0;
    this.buzzLevel = live && g > 0.005 ? g * 0.9 : 0;
    this.hum(this.buzz, this.buzzLevel > 0, this.buzzLevel, 0.96 + 0.08 * pose.buzz, dt);
  }

  /** A tick of the dowsing fork: a little higher the warmer it is. */
  forkTick(heat: number): void {
    this.audio.play('dowse', { rate: 0.94 + 0.16 * Math.min(1, Math.max(0, heat)) });
  }

  private tilesPerSec(): number {
    while (this.tiles.length > 0 && this.now - this.tiles[0] > 1) this.tiles.shift();
    return this.tiles.length;
  }

  private popsPerSec(): number {
    while (this.pops.length > 0 && this.now - this.pops[0] > 1) this.pops.shift();
    return this.pops.length;
  }

  /** The silence after the last pluck (app/finale.ts): everything falls quiet, then comes back. */
  hush(on: boolean): void {
    this.audio.setHush(on);
  }

  /** The silence is over: the bell at the Pass rings once by itself, a little softer than a hand on it. */
  bellCall(): void {
    this.audio.play('bell', { gain: 0.7 });
  }

  /**
   * The ending's beats (app/ending.ts): the giant hand takes the plate up off the counter
   * (the mug's own sound, lower: the plate is bigger), sets it back down (two deep knocks
   * of china), and a new ticket prints at the Pass; then the receipt prints.
   */
  ending(beat: 'lift' | 'down' | 'ticket' | 'receipt'): void {
    const a = this.audio;
    // the ending is told in these sounds as well as in pictures: kept by the podcast preset
    if (beat === 'lift') a.play('mug', { rate: 0.72, gain: 0.85, info: true });
    else if (beat === 'down') a.play('set', { rate: 0.42, gain: 1, info: true });
    else if (beat === 'ticket') a.play('printer');
    else a.play('printer', { rate: 0.9, gain: 0.8 });
  }

  /**
   * A new shift's cold open (app/coldopen.ts), from the bank as it is: the order prints at the Pass, the
   * stamp comes down on it with a knock, the air goes by as the camera lifts, the counter's tally ticks as
   * its leading wheels turn over, and the tweezers are picked up.
   */
  coldOpen(beat: 'print' | 'stamp' | 'lift' | 'tally' | 'hand'): void {
    const a = this.audio;
    // a flourish over a skippable scene: decoration, every beat of it
    if (beat === 'print') a.play('printer', { info: false });
    else if (beat === 'stamp') {
      a.play('stamp', { rate: 0.9, info: false });
      a.play('thump', { gain: 0.5, delay: 0.01, info: false });
    } else if (beat === 'lift') a.play('whoosh', { rate: 0.55, gain: 0.45 });
    else if (beat === 'tally') a.play('tally', { gain: 0.6 });
    else a.play('pickup', { rate: 1.2, gain: 0.8 });
  }

  /**
   * Once per display frame: the pour's tally ticks, the pouch's fill warning,
   * the textures and the hums. `live` is false while the world is stopped (the
   * title, a window left with pause-on-blur): then nothing runs on.
   */
  frame(sim: Sim, dt: number, live = true): void {
    this.now += dt;
    const s = sim.s;
    this.noteColonies(sim);
    // Many tiles a second: one shimmer whose brightness follows the rate.
    const tps = this.tilesPerSec();
    if (tps > SHIMMER_ABOVE) {
      if (!this.shimmer) this.shimmer = this.audio.loop('shimmer');
      const over = Math.log2(tps / SHIMMER_ABOVE);
      this.shimmer.setGain(Math.min(0.9, 0.35 + 0.18 * over));
      this.shimmer.setRate(1 + Math.min(0.3, 0.08 * over));
      this.shimmerQuiet = 0;
    } else if (this.shimmer) {
      this.shimmerQuiet += dt;
      if (this.shimmerQuiet > 0.5) {
        this.shimmer.stop();
        this.shimmer = null;
      }
    }
    // A chain popping fast: one crackle whose rate and level follow the pops a second.
    this.popsNow = 0;
    const pps = this.popsPerSec();
    if (pps === 0) this.popNear = 0;
    const cr = crackleLevel(pps, _level);
    if (cr.gain > 0) {
      if (!this.crackle) this.crackle = this.audio.loop('crackle');
      this.crackle.setGain(live ? cr.gain * Math.max(0.2, this.popNear) : 0);
      this.crackle.setRate(cr.rate);
      this.crackleQuiet = 0;
    } else if (this.crackle) {
      this.crackleQuiet += dt;
      this.crackle.setGain(0);
      if (this.crackleQuiet > 0.4) {
        this.crackle.stop();
        this.crackle = null;
      }
    }
    // The brush and the scraper: a texture whose density follows sprinkles a second.
    // (Counted loops in here and in whatever else runs every frame: `of` makes an object for every step until the engine
    // has compiled the function, D482.)
    for (let i = 0; i < this.tex.length; i++) {
      const x = this.tex[i];
      const total = s.removedBy[x.src];
      const step = x.last < 0 ? 0 : total - x.last;
      x.last = total;
      // a loaded save or a new shift resets the counts: skip that frame
      const inst = step < 0 || step > 1e5 ? 0 : step / Math.max(dt, 1e-3);
      x.rate += (inst - x.rate) * Math.min(1, dt * 6);
      const lv = textureLevel(x.rate, _level);
      if (lv.gain > 0) {
        if (!x.loop) x.loop = this.audio.loop(x.name);
        x.loop.setGain(lv.gain);
        x.loop.setRate(lv.rate);
        x.quiet = 0;
      } else if (x.loop) {
        x.quiet += dt;
        x.loop.setGain(0);
        if (x.quiet > 0.4) {
          x.loop.stop();
          x.loop = null;
        }
      }
    }
    // The swarm that follows you: its buzz while it takes, a little louder the more it takes.
    const took = s.removedBy[SRC_FLIES];
    const st = this.swarmLast < 0 ? 0 : took - this.swarmLast;
    this.swarmLast = took;
    const sInst = st < 0 || st > 1e5 ? 0 : st / Math.max(dt, 1e-3);
    this.swarmRate += (sInst - this.swarmRate) * Math.min(1, dt * 4);
    const sw = swarmLevel(this.swarmRate, _level);
    this.swarmLevel = live ? sw.gain : 0;
    this.hum(this.swarm, this.swarmLevel > 0, this.swarmLevel, sw.rate, dt);
    // The crew round the donut: one far-off texture whose level and rate follow what they take a second.
    let crewTook = 0;
    for (let i = 0; i < CREW_SOURCES.length; i++) crewTook += s.removedBy[CREW_SOURCES[i]];
    const ct = this.crewLast < 0 ? 0 : crewTook - this.crewLast;
    this.crewLast = crewTook;
    const cInst = ct < 0 || ct > 1e6 ? 0 : ct / Math.max(dt, 1e-3);
    this.crewRate += (cInst - this.crewRate) * Math.min(1, dt * 2);
    const cw = crewLevel(this.crewRate, _level);
    this.crewLevel = live ? cw.gain : 0;
    this.hum(this.crew, this.crewLevel > 0, this.crewLevel, cw.rate, dt);
    // The room: the cold case and the fan, under everything while the world runs.
    this.hum(this.room, live, ROOM_GAIN, 1, dt);
    const p = s.p;
    const still = p.travelT === 0;
    this.hum(this.motor, live && still && p.tool === TOOL_VAC && (p.prevButtons & BTN_USE) !== 0, 0.5, 1, dt);
    this.idle = Math.abs(p.rideV) < 0.2 ? this.idle + dt : 0;
    const eng = engineLevel(p.rideV, sim.d.rideSpeed, this.idle, _level);
    this.hum(this.engine, live && still && p.tool === TOOL_RIDE, eng.gain, eng.rate, dt);
    const zip = zipLevel(1 - p.travelT / TRAVEL.zipTicks, _level);
    this.hum(this.pulley, live && p.travelT > 0 && p.travelKind === 1, zip.gain, zip.rate, dt);
    this.rattle(this.pour, live, s.pourInlet >= 0, dt);
    this.rattle(this.unload, live, s.unloadInlet >= 0, dt);
    const fill = s.pouchN / Math.max(1, sim.d.pouchCap);
    if (!this.nearFull && fill >= 0.8 && fill < 1) {
      this.nearFull = true;
      this.audio.play('fill');
    } else if (this.nearFull && fill < 0.5) {
      this.nearFull = false;
    }
  }

  /** Where each colony stands as of this frame: a box that moves itself is heard where it was picked up. */
  private noteColonies(sim: Sim): void {
    const at = sim.s.colonies;
    this.colonyWas.length = at.length;
    for (let i = 0; i < at.length; i++) {
      const w = this.colonyWas[i] ?? (this.colonyWas[i] = { u: 0, v: 0 });
      w.u = at[i].u;
      w.v = at[i].v;
    }
  }

  /** A pour or an unload under way: its rattle, as loud as the pour is fast. */
  private openRun(r: Rattle, sim: Sim): void {
    r.loop?.stop();
    r.loop = this.audio.loop('rattle');
    r.gain = Math.min(1, 0.45 + sim.d.pourRate / 60);
    r.loop.setGain(r.gain);
    r.time = 0;
    r.tallyIn = 0;
    r.frames = 0;
  }

  /**
   * A rattle's level, and its tally ticks while its pour or unload is still going, or a run that was never heard
   * is heard out (and the world is live).
   */
  private rattle(r: Rattle, live: boolean, going: boolean, dt: number): void {
    if (!r.loop) return;
    r.frames++;
    r.loop.setGain(live ? r.gain : 0);
    const out = r.ring >= 0;
    if ((!going && !out) || !live) return;
    r.time += dt;
    r.tallyIn -= dt;
    if (r.tallyIn <= 0) {
      this.audio.play('tally', { gain: 0.7 });
      // speeds up from about 6 to 16 ticks a second over two seconds of pouring (over RUN_HEARD, heard out)
      r.tallyIn = 0.16 - Math.min(1, r.time / (out ? RUN_HEARD : 2)) * 0.1;
    }
    if (out && r.time >= RUN_HEARD) this.closeRun(r, r.ring);
  }

  /** A run's end: its rattle stops and the register rings, `gain` scaled to the amount. */
  private closeRun(r: Rattle, gain: number): void {
    r.loop?.stop();
    r.loop = null;
    r.ring = -1;
    this.audio.play('register', { gain });
  }
}
