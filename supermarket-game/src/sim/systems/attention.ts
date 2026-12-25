/**
 * What shoppers see. Twice a second each of them looks round; what is in sight gets points until it is noticed. The
 * factors are in src/data/attention.ts, how they are worked out is in src/sim/look.
 */
import { appetite as appetiteRules, doorway, eyes as rules, points } from '../../data/attention';
import { products } from '../../data/index';
import { kinds } from '../../data/kinds';
import type { ProductId } from '../../data/types';
import * as exact from '../../shared/exact';
import { clearFactor } from '../look/kin';
import { lightAt } from '../look/light';
import { BEFORE_IT, closerLook, lookRound, type Eyes } from '../look/look';
import type { Shelf } from '../look/shelves';
import { appetitesOf, liftOf, type Company } from '../mind/appetite';
import { notice } from '../mind/buy';
import { nearestDoor } from '../mind/doors';
import { sidesBeside } from '../mind/sides';
import { needFor, type Doing, type Shopper } from '../state/shoppers';
import { cellOf } from '../state/looks';
import type { Body } from '../state/people';
import { startThought, type Glimpse } from '../mind/thought';
import type { SimContext, SimSystem } from '../types';
import { count } from './stats';

/** What people do while they have eyes for the goods. */
const LOOKING: ReadonlySet<Doing> = new Set(['thinks', 'goes', 'compares', 'reaches', 'weighs', 'returns', 'searches', 'scans', 'asks', 'listens', 'wonders']);
/** Those of them in which a new thought finds room. */
const FREE: ReadonlySet<Doing> = new Set(['thinks', 'goes', 'searches', 'scans', 'wonders']);
/** Slower than this in m/s is standing. */
const STANDS = 0.15;

const nowhere: ReadonlySet<number> = new Set();

const hundredths = (value: number) => Math.round(value * 100) / 100;

function lookOf(c: SimContext, shopper: Shopper, body: Body): Map<ProductId, Glimpse> {
  const kind = kinds.get(shopper.kind);
  const { own, child, keen, looksFor, drawn, drawing } = appetitesOf(c, shopper);
  const { record } = shopper;
  const glimpses = new Map<ProductId, Glimpse>();
  /** The best view of each product counts. This runs for everything in sight, so nothing is made that is not kept. */
  const add = (product: ProductId, shelf: Shelf, gain: number, appetite: number, isChild: boolean, sought: boolean, because: number | null) => {
    const known = glimpses.get(product);
    if (!known) glimpses.set(product, { product, shelf, gain, appetite, child: isChild, sought, because });
    else if (gain > known.gain) {
      known.shelf = shelf;
      known.gain = gain;
      known.appetite = appetite;
      known.child = isChild;
      known.sought = sought;
      known.because = because;
    }
  };
  /** Where goods stand that something else goes with, and those others: how tempting they are depends on what is in sight. */
  const inSight = new Map<number, Shelf[]>();
  const inCompany: { company: Company; product: ProductId; shelf: Shelf; gain: number; appetite: number; isChild: boolean }[] = [];
  const searches = shopper.doing === 'searches' || shopper.doing === 'scans';
  /** Whoever stops to look for something looks along the whole shelf and those beside it, as if they stood before every part of it. */
  const along = shopper.doing === 'scans' ? sidesBeside(c, shopper.round.at(-1) ?? -1) : nowhere;
  let order = 0;
  let faces = 0;
  /** What was asked last: slots beside each other mostly hold the same goods. */
  let [side, wanted, clear] = [-1, -1, 1];
  const look = (eyes: Eyes, appetites: Float64Array, isChild: boolean) => {
    lookRound(c, body, eyes, (shelf, face, draw, near, light) => {
      if (!face) return;
      const { product, group } = face;
      if (!isChild) {
        order += face.order;
        faces++;
      }
      if (drawing[group]) {
        const known = inSight.get(group);
        if (known) known.push(shelf);
        else inSight.set(group, [shelf]);
      }
      let appetite = appetites[group] ?? appetiteRules.least;
      if (looksFor[group]) {
        if (shelf.side !== side || group !== wanted) [side, wanted, clear] = [shelf.side, group, clearFactor(c, shelf.side, group)];
        appetite *= clear;
      }
      const isSought = looksFor[group] === 1 && along.has(shelf.side);
      const gain = (isSought ? (draw / near) * Math.max(near, BEFORE_IT) * closerLook(face.facings, light) : draw) * appetite * (keen[group] ?? 1);
      const company = drawn[group];
      if (company) inCompany.push({ company, product, shelf, gain, appetite, isChild });
      else add(product, shelf, gain, appetite, isChild, isSought, null);
    }, searches);
  };
  look({ y: body.eye, best: body.eye - kind.looksDown }, own, false);
  if (kind.child && child) look({ y: kind.child.eye, best: kind.child.eye - kind.child.looksDown }, child, true);
  for (const { company, product, shelf, gain, appetite, isChild } of inCompany) {
    const { factor, because } = liftOf(company, shelf, inSight);
    add(product, shelf, gain * factor, Math.min(appetiteRules.most, appetite * factor), isChild, false, because);
  }
  if (faces > 0) {
    record.looks++;
    record.order = hundredths(record.order + order / faces);
    record.light = hundredths(record.light + lightAt(c, body));
  }
  return glimpses;
}

function lookAbout(c: SimContext, shopper: Shopper, body: Body): void {
  const glimpses = lookOf(c, shopper, body);
  const { seen, passed } = shopper;
  if (!shopper.arrived) {
    const door = nearestDoor(c, body);
    shopper.arrived = shopper.doing === 'scans' || shopper.doing === 'compares' || !door || exact.length(door.x - body.x, door.z - body.z) > doorway.metres;
  }
  const dazed = shopper.arrived ? 1 : doorway.factor;

  for (const product of Object.keys(seen)) {
    if (glimpses.has(product) || (seen[product] as number) >= points.notice) continue;
    const left = (seen[product] as number) * points.fade;
    if (left < points.forget) delete seen[product];
    else seen[product] = Math.round(left * 100) / 100;
  }

  const isFree = shopper.thought === null && FREE.has(shopper.doing);
  /** Whoever notices a thing while they have another one in mind keeps so many points, and thinks about it next. */
  const kept = hundredths(0.99 * points.notice);
  let strongest: Glimpse | null = null;
  let most = 0;
  let gaze: Shelf | null = null;
  let pull = 0;
  for (const glimpse of glimpses.values()) {
    const { product, shelf } = glimpse;
    const before = seen[product] ?? 0;
    if (before >= points.notice || passed.includes(product)) continue;
    const gain = glimpse.gain * dazed;
    // Eyes wander: now this one, now that.
    const wander = gain * (0.5 + (((shelf.n * 7 + Math.floor(c.state.tick / 10) * 5 + shopper.id) % 11) / 10));
    if (wander > pull) [gaze, pull] = [shelf, wander];
    const after = glimpse.sought ? Math.max(before * points.fade, Math.min(before, gain * (points.sought - 1))) + gain : before * points.fade + gain;
    // Whoever looks for something and does not see it has not looked at it.
    const isLook = glimpse.sought ? kept : points.look;
    if (before < isLook && after >= isLook) count(c, 'looks', product, shelf.place.id);
    // What they came to this shelf for comes before anything that is only nice.
    const strength = glimpse.sought ? after + points.notice : after;
    if (after >= points.notice && strength > most) [strongest, most] = [glimpse, strength];
    if (after >= points.forget) seen[product] = hundredths(Math.min(after, kept));
    else if (before > 0) delete seen[product];
  }
  shopper.gaze = shopper.thought?.slot ?? gaze?.place.id ?? null;
  if (!strongest || !isFree) return;
  const { product, shelf, child } = strongest;
  notice(c, shopper, shelf.place.id, product, needFor(shopper, products.get(product).group, product) >= 0, child);
  shopper.gaze = shelf.place.id;
  startThought(c, shopper, strongest);
}

/** Where people walk, and where they stand. */
function leaveTrace(c: SimContext, { x, z, speed }: Body): void {
  const { walked, stood } = c.state.looks.today;
  const map = speed > STANDS ? walked : stood;
  const cell = cellOf(x, z);
  map[cell] = (map[cell] ?? 0) + 1;
}

export const attention: SimSystem = {
  id: 'attention',
  part: 'attention',

  tick(c) {
    const { shoppers, bodies, tick } = c.state;
    for (const shopper of Object.values(shoppers)) {
      if ((tick + shopper.id) % rules.every !== 0) continue;
      const body = bodies[shopper.id];
      if (!body || body.role !== 'shopper') continue;
      leaveTrace(c, body);
      if (LOOKING.has(shopper.doing)) lookAbout(c, shopper, body);
      else shopper.gaze = null;
    }
  },
};
