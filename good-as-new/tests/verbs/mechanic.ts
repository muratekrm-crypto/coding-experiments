/** Somebody at the car who has nothing but a mouse and three places to stand, and who goes by what the hands show them. */
import { Ray } from 'three';
import type { BoltId, SlotId } from '../../src/sim/index.ts';
import type { Lab } from './lab.ts';

const STANDS = ['bay_front', 'bay_left', 'bay_right'];
/** Turns from which on a bolt holds, and those it is not to be turned any further. */
const HOLDS = 0.85;
const TOO_FAR = 1.3;
/** What holds the alternator, and with it the belt. */
const [ARM, PIVOT] = ['alt_arm', 'alt_pivot'];

export function mechanic(l: Lab, at = STANDS[0]!) {
  const { rules, work, verbs, browser, player } = l;
  /** What has come off, in that order. */
  const order: SlotId[] = [];

  const stand = (where: string): void => {
    if (at === where) return;
    at = where;
    player.goTo(where);
    l.step(1.6);
  };
  const seen = (name: string): boolean => {
    const point = verbs.point(name);
    const spot = point === null ? null : player.pointer.screen(point);
    return spot !== null && spot.x > 5 && spot.y > 5 && spot.x < 1275 && spot.y < 715;
  };
  const rests = (most: number) => l.until(() => !work.busy, most);
  /** From where one stands, and else from somewhere else. */
  const anywhere = (name: string, act: () => boolean): boolean => [...new Set([at, ...STANDS])].some((where) => {
    stand(where);
    return seen(name) && act();
  });
  const ray = (name: string): Ray => {
    const { eye } = player.rig;
    return new Ray(eye.clone(), verbs.point(name)!.sub(eye).normalize());
  };
  /** A ring goes to it: it is neither out of reach nor out of sight, and nothing that was put down lies over it. */
  const gets = (id: BoltId): boolean => !verbs.hides(l.bolt(id)) && verbs.ways.under(ray(id))?.spot.id === id;
  /** A hand goes to it, and not a spanner to something on it. */
  const takes = (slot: SlotId): boolean => {
    const { slot: on, lies, gap } = verbs.under(ray(slot));
    return on === slot && !lies && gap === null && verbs.ways.under(ray(slot)) === null;
  };

  const undo = (id: BoltId): boolean => anywhere(id, () => {
    for (let i = 0; i < 3 && gets(id) && rules.holds(id); i++) {
      l.go(id);
      browser.down();
      l.frame();
      l.go(`${id}+0.15`, 0.45);
      l.until(() => !rules.holds(id), 1.2);
      browser.up();
      rests(2);
    }
    return !rules.holds(id);
  });

  /** Until it gives, and no further: it stays where it is. */
  const slacken = (id: BoltId): boolean => anywhere(id, () => {
    if (!gets(id)) return false;
    l.go(id);
    browser.down();
    l.frame();
    const { x, y } = l.seen(verbs.point(`${id}+0.15`)!);
    l.moveTo(browser.x + (x - browser.x) * 0.5, browser.y + (y - browser.y) * 0.5, 0.25);
    l.until(() => l.turn(id) < 0.6, 1);
    browser.up();
    rests(2);
    return l.turn(id) < 0.6 && l.bolt(id).where === 'hole';
  });

  const tighten = (id: BoltId): boolean => anywhere(id, () => {
    for (let i = 0; i < 4 && gets(id) && l.turn(id) < HOLDS; i++) {
      l.go(id);
      browser.down();
      l.until(() => l.bolt(id).where === 'hole', 3);
      l.go(`${id}-0.07`, 0.3);
      l.step(0.2);
      browser.up();
      rests(2);
    }
    return l.turn(id) >= HOLDS && l.turn(id) < TOO_FAR;
  });

  /** To and fro, as one does with something that sits. What holds it is what a finger shows then. */
  const pull = (slot: SlotId): boolean => anywhere(slot, () => {
    if (!takes(slot)) return false;
    l.go(slot);
    l.step(0.1);
    const { x, y } = browser;
    browser.down();
    l.frame();
    for (let i = 0; i < 9 && l.fitted(slot); i++) l.moveTo(x + (i % 2 === 0 ? 80 : -80), y - 50, 0.22);
    browser.up();
    rests(5);
    if (!l.fitted(slot)) return true;
    const stops = rules.stops(slot);
    const held = stops?.why === 'bolted' ? stops.stops.filter((id) => undo(id)) : [];
    return held.length > 0 && pull(slot);
  });

  const off = (slot: SlotId): boolean => {
    if (!l.fitted(slot)) return true;
    for (let i = 0; i < 6; i++) {
      const stops = rules.stops(slot);
      if (stops === null) break;
      if (stops.why === 'behind') {
        if (!stops.stops.every((one) => off(one))) return false;
      } else if (stops.stops.some((id) => !undo(id))) break;
    }
    // A cap has its thread on itself and is off as soon as that is out.
    if (l.fitted(slot) && !pull(slot)) return false;
    order.push(slot);
    return true;
  };

  /** A click on the new one, if there is one, or on the old one if that is in sight, and else on the place where it is missing. */
  const on = (slot: SlotId): boolean => {
    const own = Object.keys(rules.spec.bolts).filter((id) => rules.is(id) === slot);
    if (own.length > 0) return own.every(tighten);
    const brings = () => [l.parts.copies.fresh(slot) === null ? slot : `new:${slot}`, `home:${slot}`].some((name) => anywhere(name, () => {
      l.go(name);
      l.step(0.05);
      const { slot: on, lies, gap } = verbs.under(player.pointer.ray());
      if (name.startsWith('home:') ? gap !== slot : !lies || on !== slot) return false;
      browser.down();
      l.step(0.05);
      browser.up();
      rests(5);
      return l.fitted(slot);
    }));
    // A new alternator comes with its arm right out, and no belt goes over that.
    const goes = brings() || (rules.stops(slot)?.why === 'bolted' && rules.stops(slot)!.stops.every(slacken) && brings());
    return goes && rules.boltsOf(slot).filter((id) => rules.spec.bolts[id]!.slot === slot || rules.spec.bolts[id]!.holds.every((one) => l.fitted(one))).every((id) => l.turn(id) >= HOLDS || tighten(id));
  };

  /** Both nuts slack, a bar behind the alternator, and out with it until the finger on the belt says that will do. */
  const tension = (give = 10): boolean => {
    if (![ARM, PIVOT].every((id) => (l.bolt(id).where === 'hole' || tighten(id)) && slacken(id))) return false;
    stand(STANDS[0]!);
    l.go('alternator');
    l.step(0.3);
    const { x, y } = browser;
    browser.down();
    l.frame();
    // Friction has a little of it back as soon as the bar comes out.
    for (let far = 0; far < 160 && rules.give() > give - 0.3; far += 3) l.moveTo(x + far, y, 0.12);
    browser.up();
    rests(3);
    return [ARM, PIVOT].every(tighten);
  };

  return { order, stand, tension, undo, tighten, pull, off, on };
}
