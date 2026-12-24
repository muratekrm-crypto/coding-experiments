// What a press of Interact does where the player stands, and placement mode.
// Interact opens the Supply Locker, the Time Clock, the order tickets (at the
// ticket rail), the house rules (at the chalkboard) or Lost & Found (at the
// shelf) at the Pass, takes the zipline at one of its anchors, picks up an
// uncovered find within reach (from the Glazier's seat too), opens the
// map to ride the tubes at an inlet, picks up a placed inlet, post or colony
// under the reticle (moving is free: everything is refunded), or takes out a
// free one to put down. While placing, the tool rests; Use sets the thing down
// where the ghost stands, Interact puts it away. From the Glazier's seat
// nothing is picked up or put down (the hand tools are put away); the map
// still moves things. Once the protected sprinkle is the only one left,
// Interact rides the tube home from wherever the player stands, and at the
// Pass it rings the service bell (on a clean donut that ends the shift; the
// bell is not offered before the end, where it would only take the reach of
// the ticket rail beside it, D168). From then until the ending has played no
// free one is offered to put down: first nothing is left for it to work on,
// then the show is on; on the clean donut it is offered again. At the jukebox it
// puts on the next record (Off, or a mood; src/content/music.ts). This reads
// the simulation and returns commands; the rules decide.

import { PASS_PROPS, passProp } from '../content/pass.ts';
import { PLACE_TUNING } from '../content/place.ts';
import { TOOL_RIDE } from '../content/tools.ts';
import { atCatalog, atPass } from '../sim/catalog.ts';
import { atBell } from '../sim/endgame.ts';
import { findInReach } from '../sim/finds.ts';
import { wrapPi } from '../sim/dmath.ts';
import { EYE_HEIGHT, R_MAJOR, R_TUBE, castAim, surfDist } from '../sim/geom.ts';
import { inletInReach } from '../sim/inlets.ts';
import { boardingInlet, travelling, zipAnchorInReach } from '../sim/travel.ts';
import { FLY_TUNING } from '../content/crew.ts';
import { freeToPlace, spotRefusal, type PlaceKind } from '../sim/place.ts';
import type { RefuseReason, Sim } from '../sim/state.ts';
import type { Command } from '../sim/step.ts';

/** How close to a placed inlet or colony the reticle must land to pick it up, metres. */
export const PICK_RADIUS = 0.9;

export type Target =
  | { t: 'catalog' }
  | { t: 'clock' }
  | { t: 'tickets' }
  | { t: 'perks' }
  | { t: 'finds' }
  | { t: 'plaques' }
  | { t: 'jukebox' }
  | { t: 'zip' }
  | { t: 'find'; find: number }
  | { t: 'tube'; from: number }
  | { t: 'bell' }
  | { t: 'home' }
  | { t: 'pickup'; kind: PlaceKind; index: number }
  | { t: 'place'; kind: PlaceKind; free: number }
  | null;

/** What can be put down, in the order Interact offers a free one. */
const PLACE_ORDER: readonly PlaceKind[] = ['inlet', 'post', 'colony', 'flag'];

/** The radius a thing being placed covers: an inlet's pour range, a post's circle, a colony's ant range. */
export function placeRadius(sim: Sim, kind: PlaceKind): number {
  if (kind === 'inlet') return PLACE_TUNING.inletRange;
  if (kind === 'post') return sim.d.postRadius;
  if (kind === 'flag') return FLY_TUNING.flagRange;
  return sim.d.antRange;
}

export interface Ghost {
  on: boolean;
  ok: boolean;
  u: number;
  v: number;
  why: RefuseReason | 'far' | null;
  /** Radius of what it covers: an inlet's pour range, a colony's ant range. */
  radius: number;
}

type PropId = (typeof PASS_PROPS)[number]['id'];

/** Distance from the player's feet to a prop of the Pass. */
function propDist(sim: Sim, id: PropId): number {
  const p = sim.s.p;
  const prop = passProp(id);
  // Props stand in metres around the centre of the pad, as the rules place the chute.
  return surfDist(p.u, p.v, prop.x / R_MAJOR, prop.y / R_TUBE);
}

/** The props at the Pass that open a screen (or, at the jukebox, change the music), and what Interact does at each. */
const PROP_TARGETS: readonly [PropId, Target][] = [
  ['locker', { t: 'catalog' }],
  ['clock', { t: 'clock' }],
  ['rail', { t: 'tickets' }],
  ['board', { t: 'perks' }],
  ['shelf', { t: 'finds' }],
  ['plaques', { t: 'plaques' }],
  ['jukebox', { t: 'jukebox' }],
];

/** How far beside the line of sight, on the ground, the middle of a prop may stand and still be looked at, metres. */
const LOOKED_AT = 0.5;

/** Whether the player's eyes are on a prop of the Pass: ahead of them, and near the line of sight. */
function looksAt(sim: Sim, id: PropId, yaw: number): boolean {
  const prop = passProp(id);
  const x = prop.x - wrapPi(sim.s.p.u) * R_MAJOR;
  const y = prop.y - sim.s.p.v * R_TUBE;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return x * c + y * s > 0 && Math.abs(y * c - x * s) <= LOOKED_AT;
}

const _hit = new Float64Array(2);

export class Interact {
  placing: PlaceKind | null = null;
  /**
   * The tick at which a pickup was queued with the press that started this
   * placing, or -1. The pickup is applied at the next tick; until a tick has
   * run, its permit is not free yet, and that must not end the placing (on a
   * fast display most frames run no tick).
   */
  private pickupAt = -1;
  readonly ghost: Ghost = { on: false, ok: false, u: 0, v: 0, why: null, radius: 0 };
  target: Target = null;
  /**
   * Whether `target` is a prop of the Pass that the player looks at. Interact does the same either way (the nearest
   * prop answers, wherever the eyes are); the prompt line asks, while a tutorial ticket has a line of its own to say.
   */
  looked = false;
  private prop: PropId | null = null;
  /** Where the reticle meets the frosting within placing reach (or ok = false). */
  private readonly aim = { ok: false, u: 0, v: 0 };

  /**
   * Every display frame, after the tick: where the reticle is and what Interact would do. `staging`: the ending is
   * being played (app/ending.ts).
   */
  update(sim: Sim, aimYaw: number, aimPitch: number, staging = false): void {
    const p = sim.s.p;
    const d = castAim(p.u, p.v, EYE_HEIGHT + p.hop, aimYaw, aimPitch, PLACE_TUNING.reach + 4, _hit);
    this.aim.ok = d >= 0;
    this.aim.u = _hit[0];
    this.aim.v = _hit[1];
    const g = this.ghost;
    if (this.placing) {
      // nothing is set down from the Glazier's seat or on the way somewhere, nor without a free permit
      const waiting = this.pickupAt >= 0 && sim.s.tick <= this.pickupAt;
      if ((!waiting && freeToPlace(sim, this.placing) <= 0) || p.tool === TOOL_RIDE || travelling(sim)) this.placing = null;
    }
    if (this.placing) {
      g.on = this.aim.ok;
      g.u = this.aim.u;
      g.v = this.aim.v;
      g.radius = placeRadius(sim, this.placing);
      if (!this.aim.ok) {
        g.ok = false;
        g.why = 'far';
      } else if (surfDist(p.u, p.v, g.u, g.v) > PLACE_TUNING.reach) {
        g.ok = false;
        g.why = 'far';
      } else {
        g.why = spotRefusal(sim, this.placing, g.u, g.v);
        g.ok = g.why === null;
      }
      this.target = null;
      this.looked = false;
      return;
    }
    g.on = false;
    this.prop = null;
    this.target = this.findTarget(sim, staging);
    this.looked = this.prop !== null && looksAt(sim, this.prop, aimYaw);
  }

  private findTarget(sim: Sim, staging: boolean): Target {
    const s = sim.s;
    const p = s.p;
    if (travelling(sim)) return null;
    // Pouring comes first: standing at an inlet with something to pour, Interact pours.
    if (s.pouchN > 0 && inletInReach(sim) >= 0) return null;
    // The props at the Pass with something to open: the nearest within reach
    // (the reaches of the locker, the clock and the rail overlap).
    let prop: Target = null;
    let near = Infinity;
    for (let i = 0; i < PROP_TARGETS.length; i++) {
      const id = PROP_TARGETS[i][0];
      if (id === 'locker' && !atCatalog(sim)) continue;
      // House rules are taken and put back at the Pass only: the chalkboard's reach runs past the
      // Pass behind it, and there it offers nothing rather than a screen of refusals.
      if (id === 'board' && !atPass(sim)) continue;
      const d = propDist(sim, id);
      if (d <= passProp(id).range + 0.4 && d < near) {
        near = d;
        prop = PROP_TARGETS[i][1];
        this.prop = id;
      }
    }
    // the service bell from the end on, within the rules' own reach of it: the nearest prop goes first,
    // but with the donut clean and the order not yet up, ringing it is all there is to do, so the bell
    // does (the Supply Locker beside it is nearer from some of the places a player rings it from)
    const orderUp = s.remaining === 0 && s.endTick < 0;
    if (s.lastOne >= 0 && atBell(sim) && (orderUp || propDist(sim, 'bell') < near)) {
      prop = { t: 'bell' };
      this.prop = 'bell';
    }
    if (prop) return prop;
    if (sim.d.zipline >= 1 && zipAnchorInReach(sim) >= 0) return { t: 'zip' };
    // an uncovered find within reach, the nearest: picked up by hand, or reached down for from the seat
    const find = findInReach(sim);
    if (find >= 0) return { t: 'find', find };
    // the protected sprinkle is the only one left: the free ride home comes before anything else
    if (s.lastOne >= 0 && s.endTick < 0 && !atPass(sim)) return { t: 'home' };
    // at an inlet with the tube pass, Interact opens the map to choose where to go
    const from = sim.d.tubePass >= 1 && s.inlets.length > 1 ? boardingInlet(sim) : -1;
    // the hand tools are put away on the Glazier: nothing is picked up or put down from the seat
    if (p.tool === TOOL_RIDE) return from >= 0 ? { t: 'tube', from } : null;
    // what the reticle is on comes before the tube: aiming at an inlet picks it up
    if (this.aim.ok && surfDist(p.u, p.v, this.aim.u, this.aim.v) <= PLACE_TUNING.reach) {
      let kind: PlaceKind | null = null;
      let index = 0;
      let bestD = PICK_RADIUS;
      for (let i = 0; i < s.inlets.length; i++) {
        const inl = s.inlets[i];
        if (inl.kind !== 1 && inl.kind !== 2) continue;
        const dd = surfDist(this.aim.u, this.aim.v, inl.u, inl.v);
        if (dd < bestD) {
          bestD = dd;
          kind = inl.kind === 1 ? 'inlet' : 'post';
          index = i;
        }
      }
      for (let i = 0; i < s.colonies.length; i++) {
        const dd = surfDist(this.aim.u, this.aim.v, s.colonies[i].u, s.colonies[i].v);
        if (dd < bestD) {
          bestD = dd;
          kind = 'colony';
          index = i;
        }
      }
      if (s.flag !== null && surfDist(this.aim.u, this.aim.v, s.flag.u, s.flag.v) < bestD) {
        kind = 'flag';
        index = 0;
      }
      if (kind) return { t: 'pickup', kind, index };
    }
    if (from >= 0) return { t: 'tube', from };
    // from the last one until the bell nothing is left for anything put down to work on: Interact
    // offers no free one then (the pluck and the bell lead), nor while the ending plays (the prompt
    // hung under the giant hand, job M7-19), and offers them again on the clean donut
    if ((s.lastOne >= 0 && s.endTick < 0) || staging) return null;
    for (const kind of PLACE_ORDER) {
      const free = freeToPlace(sim, kind);
      if (free > 0) return { t: 'place', kind, free };
    }
    return null;
  }

  /**
   * Take out a free inlet, post or colony to put down. `pickupAt` is the current tick when a pickup of
   * the same kind was just queued: until that tick has run, what was picked up stays in hand.
   */
  start(kind: PlaceKind, pickupAt = -1): void {
    this.placing = kind;
    this.pickupAt = pickupAt;
  }

  cancel(): void {
    this.placing = null;
    this.ghost.on = false;
  }

  /** Use while placing: the command that sets it down, or null when the spot is refused. */
  confirm(): Command | null {
    if (!this.placing || !this.ghost.on || !this.ghost.ok) return null;
    return { t: 'place', kind: this.placing, u: this.ghost.u, v: this.ghost.v };
  }
}
