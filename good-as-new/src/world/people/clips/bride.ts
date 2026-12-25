/**
 * What nobody does but a bride, and what her father does in the back seat.
 *
 * She has worn this dress since half past nine and has not yet got used to being as wide as a table. It
 * has to be picked up before every step that matters, and it comes in after her. Everything else about her
 * is as quick as it is behind the counter at the bus station.
 *
 * He came to be stern. It lasts until he looks at her.
 */
import { Vector3 } from 'three';
import { ahead, ease, yawOf } from '../puppet-moves.ts';
import { ALL, clip } from './actor.ts';
import type { Clip, Script } from './actor.ts';
import { other, to } from './basics.ts';
import { climbs_in, climbs_out, ledge, opens, pulls_in, shuts } from './car.ts';
import { SIDES, drops, gathers, holding } from './dress.ts';
import type { Spot } from './spots.ts';

/** Until somebody says it's enough. Her feet can go wherever they like meanwhile: `goes` is another layer. */
const holds_dress: Clip = clip(['hands'], (a) => holding(a, (function* () {
  yield* gathers(a);
  while (a.on) {
    // Two kilos of it. Now and then she needs a better hold.
    yield* a.until(() => false, a.between(26, 60));
    if (!a.on) break;
    const side = a.pick(SIDES);
    a.nudge(side, [2, 6, 1, 0, 0, 0], { over: 2.5, how: 'quick' });
    a.hit({ shoulders: side === 'r' ? [2, 0, 0] : [0, 2, 0], chest: [2, 0, 0] });
    yield 3;
    a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 5 });
  }
  yield* drops(a);
})()));

/** `at` is the middle of the puddle. Up to it, everything up, a look, one long step on her toes, and down with it. */
const steps_over: Clip = clip(ALL, (a, { at = 'ahead', much = 0.5 }) => holding(a, (function* () {
  const puddle = a.where(at).setY(0);
  const { moves } = a.puppet;
  const way = puddle.clone().sub(moves.root).setY(0).normalize();
  const yaw = yawOf(way);
  a.look(() => puddle);
  yield* a.walk(puddle.clone().addScaledVector(way, -(much / 2 + 0.24)), yaw);
  a.mouth('pressed');
  a.mien({ brows: [0.5, 0.7], under: [0.2, 0.2] }, { over: 4 });
  yield* gathers(a, SIDES, 8);
  // As one leans over a counter to see how long the queue is.
  a.bend({ waist: [-10, 0, 3], chest: [-6, 0, 3], neck: [-5, 0, 0], head: [-6, 0, 4] }, { over: 6 });
  yield 8;
  a.bend({ waist: [3, 0, 0], chest: [5, 0, 0], neck: [0, 0, 0], head: [-3, 0, 0], shoulders: [4, 4, 0], heels: [16, 16] }, { over: 4 });
  a.mien({ lids: [0.2, 0.2], brows: [1, 1] }, { over: 3 });
  yield 5;
  a.bend({ waist: [-7, 0, 0], heels: [0, 0] }, { over: 6 });
  a.strides({ step: 2, lift: 26, poses: 11, sway: 0.5 });
  yield* a.walk(puddle.clone().addScaledVector(way, much / 2 + 0.24), yaw);
  a.strides(null);
  a.hit({ shift: [0, -4, 0], waist: [-6, 0, 0], head: [-5, 0, 0] }, { long: 1.4 });
  yield 4;
  a.bend({ shift: [0, 0, 0], waist: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] }, { over: 6 });
  yield 3;
  a.mouth('smile');
  a.look('you');
  yield* drops(a);
  a.mouth(null);
  yield 4;
})()));

// ---- Money

/** Where the aunts have pinned it: from her waist, to her right, and up. The last one sits on her heart. */
const PINNED: Readonly<Record<number, readonly [right: number, up: number]>> = { 1: [5.6, 20.5], 2: [-6.4, 21.5], 3: [-5.4, 9.6], 4: [6.8, 9], 5: [11.5, -13.5], 6: [-8, -15] };

/**
 * One note, or `times` of them. She doesn't look at anybody while she does it. The pin goes between her lips,
 * the note is pulled straight, twice, and counted: she says it, and then she says it again.
 */
const unpins: Clip = clip(['hands', 'face', 'eyes'], function* (a, { times = 1 }) {
  const { puppet } = a;
  const [works, keeps] = [a.right, a.left];
  a.mien({ brows: [0.2, 0.3], lids: [-0.2, -0.2] }, { over: 5 });
  for (let n = 0; n < times && a.on; n++) {
    const last = [6, 5, 4, 3, 2, 1].find((i) => puppet.wears(`note_${i}`));
    if (last === undefined) break;
    const [right, up] = PINNED[last] as readonly [number, number];
    const spot = (off: number): Spot => ({ from: 'waist', at: [to(works) * right, up, 3 + off], fingers: [-0.75, up > 0 ? 0.45 : -0.45, -0.2], palm: [0, 0, -1], elbow: [0.9, -0.8, 0.3], grip: 'pinch' });
    a.look(`hand ${works}`);
    a.hand(works, spot(2), { over: 7 });
    a.bend({ neck: [-9, 0, 0], head: [-12, up > 0 ? 0 : -3, 0], chest: [-3, 0, 0] }, { over: 7 });
    yield 7;
    a.hand(works, spot(0.6), { over: 2 });
    // The pin has two holes to come out of.
    for (const by of [2.2, -1.4]) {
      a.nudge(works, [by, 0.8, 0, 0, 0, by * 4], { over: 2 });
      yield 2.5;
    }
    a.nudge(works, [0, 0, 0, 0, 0, 0], { over: 2 });
    puppet.swap(`note_${last}`, `holes_${last}`);
    a.tell('note', last);
    if (a.has('notes') !== keeps) a.take('notes', works);
    a.hit({ chest: [2, 0, 0], head: [2, 0, 0] });
    a.hand(works, { from: 'chest', at: [7, 0, 24], fingers: [-0.5, 0.5, 0.7], palm: [-0.4, 0.1, -0.9], elbow: [0.8, -0.9, -0.1], grip: 'pinch' }, { over: 5, how: 'wind' });
    a.hand(keeps, { from: 'chest', at: [4, -4, 23], fingers: [-0.5, 0.35, 0.8], palm: [-0.3, 0.7, -0.6], elbow: [0.8, -0.9, -0.1], grip: 'pinch' }, { over: 6 });
    a.bend({ neck: [-3, 0, 0], head: [-6, 0, n % 2 === 0 ? 4 : -3], chest: [0, 0, 0] }, { over: 5 });
    yield 6;
    // Snap, snap.
    for (let i = 0; i < 2; i++) {
      a.nudge(works, [3.2, 0, 0, 0, 0, 0], { over: 1.2, how: 'quick' });
      a.nudge(keeps, [3.2, 0, 0, 0, 0, 0], { over: 1.2, how: 'quick' });
      yield 1.5;
      a.nudge(works, [0, 0, 0, 0, 0, 0], { over: 1.2 });
      a.nudge(keeps, [0, 0, 0, 0, 0, 0], { over: 1.2 });
      yield 1.5;
    }
    a.take('notes', keeps);
    a.hand(keeps, 'book', { over: 5 });
    a.hand(works, { from: 'chest', at: [0, -10, 21], fingers: [-0.6, -0.3, 0.7], palm: [0, -1, 0], elbow: [0.9, -0.5, -0.2], grip: 'point' }, { over: 5 });
    yield 5;
    for (const shape of ['open', 'closed', 'wide', 'closed'] as const) {
      a.mouth(shape);
      if (shape !== 'closed') a.hit({ [`hand_${works}`]: [0, -2.5, 0, 0, 0, 0], head: [-3, 0, 0] });
      yield 2.5;
    }
    a.mouth(null);
    yield 2;
  }
  a.look('you');
  a.bend({ neck: [0, 0, 0], head: [0, 0, 0] }, { over: 6 });
  a.hand(works, null, { over: 7 });
  a.hand(keeps, 'offer', { over: 8 });
  yield 16;
});

// ---- Laughing

/**
 * It begins in her nose. She presses it back twice, and then it goes off, with all of her, until the comb has had
 * enough. `how: 'off'`: the veil doesn't stay on her head this time.
 */
const laughs: Clip = clip(ALL, function* (a, { how }) {
  const veil = a.puppet.wears('veil') ? a.puppet.drapes.get('veil') : undefined;
  const began = veil?.slips ?? 0;
  const slips = (share: number): void => {
    if (veil !== undefined) veil.slips = Math.max(veil.slips, began + (1 - began) * share);
  };
  a.look('you');
  a.mouth('pressed');
  a.mien({ cheeks: [0.7, 0.7], under: [0.6, 0.6], lids: [0.2, 0.2], brows: [0.6, 0.8] }, { over: 3 });
  yield 5;
  for (let i = 0; i < 2; i++) {
    a.hit({ shoulders: [2.5, 2.5, 0], head: [-5, 0, 0], chest: [-3, 0, 0] });
    yield 4;
  }
  a.hand(a.left, 'mouth', { over: 4 });
  a.look('floor');
  yield 5;
  a.hit({ shoulders: [3, 3, 0], chest: [-5, 0, 0] });
  yield 3;
  // There it goes.
  a.feel('amused', 2);
  a.mouth('wide');
  a.mien({ lids: [-1.05, -1.05], cheeks: [1.3, 1.3], under: [1, 1], brows: [0.9, 0.9] }, { over: 2 });
  a.hand(a.left, { from: 'waist', at: [4, 3, 2], fingers: [-0.95, -0.1, 0.1], palm: [0, 0, -1], elbow: [1, -0.5, -0.3], grip: 'flat' }, { over: 5 });
  a.hand(a.right, { from: 'chest', at: [30, 4, 22], fingers: [0.4, 0.6, 0.6], palm: [-0.1, 0.4, 0.9], elbow: [0.6, -1, -0.3], grip: 'open' }, { over: 4, how: 'wind' });
  a.bend({ waist: [9, 0, 0], chest: [12, 0, 0], neck: [10, 0, 0], head: [20, 0, 6], shoulders: [1.5, 1.5, -1] }, { over: 4, lead: 'head' });
  yield 4;
  const beats = (n: number, from: number, till: number): Script => (function* () {
    for (let i = 0; i < n; i++) {
      a.hit({ chest: [-4.5, 0, 0], shoulders: [2.4, 2.4, 0], head: [i % 2 === 0 ? -8 : 5, 0, i % 2 === 0 ? 3 : -3] }, { long: 0.9 });
      a.mouth(i % 2 === 0 ? 'wide' : 'ciyk');
      slips(from + ((till - from) * (i + 1)) / n);
      yield 2;
    }
  })();
  yield* beats(6, 0, 0.25);
  // And down with it, a hand on a knee: she can't breathe.
  a.bend({ waist: [-22, 0, 0], chest: [-20, 0, 0], neck: [-6, 0, 0], head: [-10, 0, -4], hips: [-10, 0, 0], shift: [0, -5, -5] }, { over: 5 });
  a.hand(a.right, 'knee', { over: 6 });
  yield* beats(7, 0.25, 0.85);
  a.bend({ waist: [6, 0, 2], chest: [8, 0, 0], neck: [6, 0, 0], head: [14, 0, -6], hips: [0, 0, 0], shift: [0, 0, 0] }, { over: 5 });
  a.hand(a.right, null, { over: 6 });
  yield* beats(5, 0.85, 1);
  a.mouth('half');
  a.mien({ lids: [0.3, 0.3], brows: [1, 1] }, { over: 3 });
  if (veil !== undefined) {
    // Something has gone from the back of her head. Both hands go to look for it.
    a.bend({ waist: [0, 0, 0], chest: [2, 0, 0], neck: [-2, 0, 0], head: [-6, 0, 3] }, { over: 5 });
    for (const side of SIDES) a.hand(side, { from: 'head', at: [7, 9, -15], fingers: [-0.7, 0.4, -0.5], palm: [-0.4, -0.3, 0.8], elbow: [1, 0.35, 0.25], grip: 'soft' }, { over: 6, at: side === 'r' ? 0 : 1 });
    yield 8;
    if (how === 'off') {
      a.puppet.swap('veil');
      a.take('veil', a.right);
      // It isn't put back into her hair when she has stopped laughing.
      a.fetched.delete('veil');
      a.tell('veil', 0);
      a.hand(a.left, null, { over: 7 });
      a.hand(a.right, 'lifted', { over: 6 });
      a.look('veil');
      a.mouth('small');
      yield 10;
      a.hit({ shoulders: [3, 3, 0], head: [-5, 0, 0] });
      a.mouth('wide');
      yield 5;
      a.hand(a.right, 'side', { over: 8 });
    } else {
      // It goes back to nearly where it was.
      for (let i = 1; i <= 4; i++) {
        veil.slips = 1 - 0.65 * ease(i / 4);
        a.hit({ head: [-2.5, 0, 0] });
        yield 1.5;
      }
      for (const side of SIDES) a.hand(side, null, { over: 8, at: side === 'r' ? 0 : 1.5 });
    }
  } else a.calm(8);
  a.look('you');
  a.mouth('smile');
  a.mien({ lids: [-0.1, -0.1], cheeks: [0.8, 0.8], brows: [0.3, 0.3] }, { over: 6 });
  a.hit({ shoulders: [1.6, 1.6, 0], chest: [-2, 0, 0] });
  yield 10;
  a.mouth(null);
});

// ---- The glove

/**
 * She has shaken your hand. The arm is still out there when she notices it, and it comes back slowly, as if it were
 * somebody else's. She holds it up beside her, clear of ribbon and money, and whoever stands before her sees its back:
 * that is where four fingers are. Over, back again. She tries it with a thumb, once. Then she keeps it.
 */
const looks_at_glove: Clip = clip(ALL, function* (a, { side = 'r', how }) {
  const spare = other(side);
  const black = how !== 'clean';
  a.hand(side, { from: 'chest', at: [6, -9, 30], fingers: [-0.15, 0.25, 1], palm: [-1, 0.1, 0], elbow: [0.5, -1, -0.3], grip: 'open' }, { over: 5 });
  yield 5;
  a.look(`hand ${side}`);
  yield 4;
  const near = (palm: readonly [number, number, number]): Spot => ({ from: 'chest', at: [15, 3, 24], fingers: [-0.2, 0.95, 0.15], palm, elbow: [0.8, -1, -0.1], grip: 'open' });
  const [back, front] = [near([-0.45, 0.05, -1]), near([-0.2, 0.1, 1])];
  a.hand(side, back, { over: 8 });
  a.bend({ neck: [-4, 0, 0], head: [-8, 0, 5], chest: [-2, 0, 0] }, { over: 8 });
  a.mien(black ? { brows: [0.8, 0.95], lids: [0.35, 0.35] } : { brows: [0.6, 0.7] }, { over: 5 });
  a.mouth('small');
  yield 14;
  a.hand(side, front, { over: 7 });
  yield 9;
  a.hand(side, back, { over: 7 });
  yield 6;
  if (black) {
    a.mouth('half');
    // From below, at the palm: it lies between her and the print, and nothing lies between that and the street.
    a.hand(spare, { from: 'chest', at: [-9, -3, 19], fingers: [-0.8, 0.55, 0.2], palm: [-0.3, 0.2, 1], elbow: [0.9, -0.8, 0], grip: 'thumb' }, { over: 6 });
    yield 7;
    for (let i = 0; i < 3; i++) {
      a.nudge(spare, [0, 2.4, 0, 0, 0, 0], { over: 1.5 });
      yield 1.8;
      a.nudge(spare, [0, -1.4, 0, 0, 0, 0], { over: 1.5 });
      yield 1.8;
    }
    a.nudge(spare, [0, 0, 0, 0, 0, 0], { over: 2 });
    // It stays. All five fingers of it.
    a.hand(spare, null, { over: 8 });
    a.mien({ brows: [0.4, 0.4], lids: [0, 0] }, { over: 6 });
    yield 9;
    a.grip(side, 'hold', { over: 7 });
    a.hand(side, { from: 'chest', at: [1, -2, 7], fingers: [-0.8, 0.6, 0], palm: [0, 0, -1], elbow: [0.9, -0.9, 0.2], grip: 'hold' }, { over: 9, at: 4 });
    a.look('you');
    a.mouth('smile');
    a.mien({ cheeks: [0.7, 0.8], under: [0.5, 0.5], knit: [-0.6, -0.6] }, { over: 8 });
    a.bend({ neck: [0, 0, 0], head: [-3, 0, 6], chest: [0, 0, 0] }, { over: 8 });
    yield 20;
  } else {
    // White. She looks at your hands, and then at you: you have wiped them first.
    a.look(() => a.where('you').setY(1.0));
    yield 8;
    a.look('you');
    a.mouth('smile');
    a.mien({ cheeks: [0.8, 0.9], brows: [0.6, 0.6], knit: [-0.5, -0.5] }, { over: 6 });
    a.bend({ head: [-8, 0, 3] }, { over: 5 });
    yield 7;
    a.bend({ neck: [0, 0, 0], head: [1, 0, 3] }, { over: 7 });
    yield 10;
  }
  a.mouth(null);
});

// ---- She and a car

/** Backwards against the boot, a fist of dress on either side, and her heels do the work. Until it's enough. */
const pushes_back: Clip = clip(ALL, (a, { at = 'car.tail' }) => holding(a, (function* () {
  const tail = (): Vector3 => a.where(at);
  const away = a.puppet.position.clone().sub(tail()).setY(0);
  const yaw = yawOf(away);
  const stand = (far: number): Vector3 => tail().setY(0).add(ahead(yaw, far));
  a.look(at);
  yield* a.walk(stand(0.52), yaw);
  yield* gathers(a, SIDES, 5);
  a.look(() => a.puppet.moves.root.clone().add(ahead(yaw, 3)).setY(1.1));
  a.feel('furious', 5);
  const digs = a.right;
  while (a.on) {
    a.foot(digs, { front: 16 }, { over: 5, high: 5 });
    a.bend({ hips: [10, 0, 0], waist: [4, 0, 0], chest: [-6, 0, 0], neck: [-8, 0, 0], shift: [0, -9, -4] }, { over: 5, exact: true });
    yield 6;
    a.mouth('teeth');
    a.mien({ lids: [-0.85, -0.85], cheeks: [0.9, 0.9] }, { over: 3 });
    a.bend({ hips: [24, 0, 0], waist: [6, 0, 0], shift: [0, -13, -13], chest: [-3, 0, 0], neck: [2, 0, 0], head: [12, 0, 0], shoulders: [4, 4, -1], heels: [digs === 'r' ? 0 : 10, digs === 'r' ? 10 : 0] }, { over: 5, how: 'wind', exact: true });
    a.tell('pushes', 1);
    for (let i = 0; i < 8 && a.on; i++) {
      a.hit({ chest: [a.between(-2, 2), 0, 0], head: [a.between(-2.5, 2.5), 0, a.between(-3, 3)] });
      yield 2;
    }
    a.tell('pushes', 0);
    // It has gone a little further than she has.
    const gone = a.puppet.position.clone().sub(tail()).setY(0).length() - 0.52;
    if (gone > 0.12) yield* a.walk(stand(0.52), yaw);
    a.mouth('open');
    a.mien({ lids: [0, 0], cheeks: [0, 0], brows: [0.5, 0.5] }, { over: 4 });
    a.bend({ hips: [6, 0, 0], waist: [0, 0, 0], chest: [-9, 0, 0], shift: [0, -4, -3], neck: [-4, 0, 0], head: [-6, 0, 0], shoulders: [0, 0, 0], heels: [0, 0] }, { over: 7, exact: true });
    // A curl has come loose. Puh.
    yield 6;
    a.mouth('small');
    a.hit({ head: [5, 0, 0] });
    yield 5;
  }
  a.foot(digs, {}, { over: 5 });
  a.feel(null, 8);
  a.mouth(null);
  yield* drops(a);
})()));

/** Out of the window she sits at as far as the dress lets her, with an arm that wants to be seen from the end of the street. The glass is down. `side`: the hand. */
const waves_out: Clip = clip(['body', 'hands', 'eyes', 'face'], function* (a, { side: asked = 'r', at = 'you' }) {
  const inside = a.sits && a.knows('car.ledge');
  // Beside the door the left one is what she leans on.
  const side = inside ? 'r' : asked;
  /** A hand from the lap to the sill and back goes over the edge of the door. */
  const over = (time: number): void => a.hand('l', { on: a.where('car.window').add(new Vector3(0.1, 0.2, 0)), fingers: [0, 0.6, 0.8], palm: [-0.3, -1, 0], elbow: [0.8, -0.2, -0.7], grip: 'soft' }, { over: time });
  const veil = a.puppet.drapes.get('veil');
  const room = veil?.room ?? null;
  a.look(at);
  a.feel('amused', 4);
  a.mouth('wide');
  if (inside) {
    a.bend({ shift: [-7, -4, -2], waist: [-18, 4, 11], chest: [-12, 5, 11], head: [10, 0, -2] }, { over: 4, lead: 'all', exact: true });
    over(4);
    yield 4;
    // One elbow on the sill, and the other shoulder follows it round: this arm comes from inside.
    ledge(a);
    a.bend({ shift: [-19, 1, 0], waist: [-2, 16, 20], chest: [0, 20, 17], neck: [0, 6, -4], head: [4, 8, -10] }, { over: 6, lead: 'all', exact: true });
    yield 3;
    // Her head is out in the wind now, and so is what hangs on it. The dress stays where it is.
    if (veil !== undefined) veil.room = null;
  } else a.bend({ chest: [5, 0, side === 'r' ? 4 : -4], shoulders: side === 'r' ? [4, 0, 0] : [0, 4, 0], heels: [12, 12] }, { over: 5 });
  a.hand(side, { from: 'head', at: [inside ? 6 : 17, 20, inside ? 22 : 8], fingers: [0.05, 1, 0.1], palm: [0, 0.05, 1], elbow: [0.9, -0.5, 0.1], grip: 'open' }, { over: 6, how: 'wind' });
  yield 6;
  try {
    for (let i = 0; a.on && i < 200; i++) {
      const way = i % 2 === 0 ? 1 : -1;
      a.nudge(side, [9 * way, -2, 0, 0, 0, 26 * way], { over: 2.6 });
      a.hit({ head: [0, 0, 3 * way], chest: [1.5, 0, 2 * way] });
      if (i % 5 === 2) a.mouth('open');
      if (i % 5 === 4) a.mouth('wide');
      yield 3;
    }
  } finally {
    if (veil !== undefined && inside) veil.room = room;
  }
  a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 3 });
  a.mouth('smile');
  if (inside) {
    pulls_in(a);
    over(5);
    yield 6;
  }
  a.calm(8);
  yield 6;
  a.mouth(null);
});

/** How high it goes, metres, and how long it is in the air, in poses. */
const FLIES = { high: 1.5, poses: 13 } as const;

/**
 * Backwards over her head, without looking: that's the rule. She does look, a little too early. `at` is where it comes
 * down; left out, three metres behind her.
 */
const throws_bouquet: Clip = clip(ALL, function* (a, { at }) {
  const { puppet: { moves }, stage: { things } } = a;
  const side = a.has('bouquet') === 'l' ? 'l' : 'r';
  if (a.has('bouquet') !== side) a.take('bouquet', side);
  a.look('sky');
  a.hand(side, { from: 'waist', at: [8, 0, 22], fingers: [-0.6, -0.1, 0.8], palm: [-0.7, 0.2, -0.6], elbow: [0.7, -1, -0.3], grip: 'fist' }, { over: 7 });
  a.hand(other(side), { from: 'waist', at: [4, -2, 21], fingers: [-0.7, -0.1, 0.7], palm: [-0.6, 0.2, -0.7], elbow: [0.8, -1, -0.3], grip: 'hold' }, { over: 7 });
  a.mouth('smile');
  yield 9;
  // One. Two.
  for (const shape of ['open', 'wide'] as const) {
    a.mouth(shape);
    for (const hand of SIDES) a.nudge(hand, [0, 14, 4, 0, 0, 0], { over: 3 });
    a.bend({ waist: [4, 0, 0], chest: [5, 0, 0], head: [6, 0, 0], heels: [10, 10] }, { over: 3 });
    yield 4;
    for (const hand of SIDES) a.nudge(hand, [0, -8, 0, 0, 0, 0], { over: 3 });
    a.bend({ waist: [-10, 0, 0], chest: [-8, 0, 0], head: [-4, 0, 0], heels: [0, 0], shift: [0, -5, 0] }, { over: 3 });
    yield 4;
  }
  a.mouth('ciyk');
  a.mien({ lids: [-1.1, -1.1], brows: [0.9, 0.9], cheeks: [0.9, 0.9] }, { over: 2 });
  a.hand(other(side), null, { over: 5 });
  a.hand(side, { from: 'head', at: [7, 24, -12], fingers: [-0.2, 0.7, -0.7], palm: [-0.3, 0.7, 0.4], elbow: [0.6, 0.6, 0.5], grip: 'fist' }, { over: 3.4, how: 'quick', arc: 0.3 });
  for (const hand of SIDES) a.nudge(hand, [0, 0, 0, 0, 0, 0], { over: 3 });
  a.bend({ waist: [13, 0, 0], chest: [14, 0, 0], neck: [6, 0, 0], head: [12, 0, 0], heels: [20, 20], shift: [0, 2, 0] }, { over: 3.4, lead: 'all' });
  yield 3.4;
  a.grip(side, 'burst', { over: 1 });
  const from = (things.at('bouquet') ?? a.where('hands')).clone();
  const lands = at === undefined ? moves.root.clone().add(ahead(moves.yaw, -3.1)) : a.where(at);
  const yaw = moves.yaw;
  a.tell('bouquet', 1);
  // On twos, as everything here. It turns over once and a half, and lands on its side.
  const rest = lands.clone().add(new Vector3(0, 0.055, 0));
  for (let i = 1; i <= FLIES.poses; i++) {
    const t = i / FLIES.poses;
    const place = from.clone().lerp(rest, t);
    place.y += FLIES.high * 4 * t * (1 - t);
    things.leave('bouquet', place, yaw, 450 * t);
    if (i === 3) {
      a.mien({ lids: [0.3, 0.3], cheeks: [0.3, 0.3] }, { over: 3 });
      a.bend({ waist: [0, 12, 0], chest: [-4, 24, 0], neck: [0, 18, 0], head: [0, 40, 4], heels: [6, 6], shift: [0, 0, 0] }, { over: 6, lead: 'head' });
      a.look(() => things.at('bouquet') ?? lands);
      a.hand(side, { from: 'chest', at: [9, 3, 14], fingers: [-0.3, 0.9, 0.2], palm: [-0.4, 0, -0.9], elbow: [0.7, -1, 0], grip: 'soft' }, { over: 6 });
      a.mouth('small');
    }
    yield 1;
  }
  a.fetched.delete('bouquet');
  a.tell('bouquet', 0);
  // It bounces, as flowers do: hardly.
  things.leave('bouquet', rest.clone().add(new Vector3(0, 0.05, 0)), yaw, 430);
  yield 1;
  things.leave('bouquet', rest, yaw, 450);
  a.mouth('wide');
  a.feel('amused', 3);
  a.hit({ shoulders: [3, 3, 0], chest: [4, 0, 0] });
  yield 14;
  a.calm(9);
  a.mouth(null);
});

// ---- Her father, from the shoulders up

/** What he looks like when it has got him: the brows go up in the middle, and everything below them pulls the other way. */
const HELD_BACK = { brows: [0.3, 0.3], knit: [-0.8, -0.8], lids: [-0.35, -0.35], under: [0.7, 0.7], cheeks: [0.3, 0.3] } as const;

/** A chin, a stern look straight ahead. One can count to four. Then the lower lip goes. */
const stern: Clip = clip(['body', 'eyes', 'face', 'hands'], function* (a) {
  a.look('ahead');
  a.mouth('pressed');
  a.mien({ brows: [-0.9, -0.9], knit: [0.5, 0.5], lids: [0.2, 0.2], under: [0.2, 0.2] }, { over: 5 });
  a.bend({ chest: [8, 0, 0], neck: [5, 0, 0], head: [6, 0, 0], shoulders: [-1.5, -1.5, -1.5] }, { over: 7 });
  yield 26;
  // Only for a moment, and only out of the corner of his eye.
  a.glance('bride', 9);
  yield 8;
  for (let i = 0; i < 4; i++) {
    a.hit({ lids: [-0.3, -0.3], shoulders: [0.8, 0.8, 0] });
    a.mouth(i % 2 === 0 ? 'closed' : 'pressed');
    yield 3;
  }
  a.mien(HELD_BACK, { over: 7 });
  a.bend({ chest: [-7, 0, 0], neck: [-6, 0, 0], head: [-12, 0, 5], shoulders: [2.5, 2.5, 1.5] }, { over: 10, how: 'heavy' });
  yield 12;
  a.hit({ shoulders: [2.4, 2.4, 0], head: [3, 0, 0] });
  yield 5;
  a.hit({ shoulders: [2.4, 2.4, 0], head: [3, 0, 0] });
  yield 10;
  a.mouth(null);
});

/** Without a sound. It is only the shoulders, and a hand before his eyes that is supposed to be scratching something. */
const cries: Clip = clip(['body', 'eyes', 'face', 'hands'], function* (a) {
  a.look('floor');
  a.mien(HELD_BACK, { over: 6 });
  a.mouth('pressed');
  a.bend({ chest: [-10, 0, 0], neck: [-8, 0, 0], head: [-14, 0, 4], shoulders: [3, 3, 2] }, { over: 9, how: 'heavy' });
  yield 8;
  a.hand(a.right, { from: 'head', at: [1.5, 1, 7.5], fingers: [-0.75, 0.6, -0.1], palm: [-0.1, -0.1, -1], elbow: [0.7, -1, 0.35], grip: 'pinch' }, { over: 8 });
  a.mien({ lids: [-1.05, -1.05] }, { over: 5 });
  yield 8;
  for (let i = 0; a.on && i < 5; i++) {
    // In twos and threes, as it comes.
    for (let k = 0; k < 2 + (i % 2); k++) {
      a.hit({ shoulders: [2.6, 2.6, 0], chest: [-3, 0, 0], head: [-4, 0, 0] }, { long: 0.9 });
      yield 3;
    }
    a.bend({ shoulders: [4, 4, 1], chest: [-2, 0, 0], head: [-6, 0, 4] }, { over: 5 });
    yield 5;
    a.bend({ shoulders: [2.4, 2.4, 2], chest: [-10, 0, 0], head: [-14, 0, 4] }, { over: 5 });
    yield 5;
  }
  // Nothing. Dust.
  a.mien({ lids: [0.25, 0.25], brows: [0.7, 0.7], knit: [-0.5, -0.5] }, { over: 5 });
  a.hand(a.right, null, { over: 9 });
  a.bend({ chest: [3, 0, 0], neck: [0, 0, 0], head: [6, 0, 0], shoulders: [0, 0, 0] }, { over: 8 });
  a.look('sky');
  yield 14;
  a.mouth(null);
});

/** To everything she says. He hasn't heard the question. */
const nods_along: Clip = clip(['body', 'eyes', 'face'], function* (a) {
  a.look('bride');
  a.mouth('pressed');
  a.mien({ brows: [0.5, 0.5], knit: [-0.7, -0.7], under: [0.5, 0.5], cheeks: [0.4, 0.4] }, { over: 5 });
  yield 4;
  for (let i = 0; i < 7 && a.on; i++) {
    a.bend({ head: [-13 + i, 0, 3], neck: [-3, 0, 0] }, { over: 2.6 });
    yield 2.8;
    a.bend({ head: [4 - i * 0.6, 0, 3], neck: [0, 0, 0] }, { over: 2.6 });
    yield 2.8;
    if (i === 3) a.mien({ lids: [-1.05, -1.05] }, { over: 5 });
  }
  a.bend({ head: [-9, 0, 5], shoulders: [2, 2, 0.5] }, { over: 6 });
  yield 8;
  a.mouth(null);
});

/** The handkerchief. It comes out of the pocket, and goes on coming. */
const blows_nose: Clip = clip(ALL, function* (a) {
  const hand = a.right;
  if (a.has('hanky') === null) return;
  a.look('floor');
  a.mien(HELD_BACK, { over: 5 });
  a.hand(hand, { from: 'chest', at: [-9, -1, 4], fingers: [-0.8, -0.3, -0.2], palm: [0, 0, -1], elbow: [0.9, -0.7, 0.3], grip: 'pinch' }, { over: 7 });
  yield 8;
  a.take('hanky', hand);
  a.hand(hand, { from: 'head', at: [6, 6, 26], fingers: [-0.9, 0.1, 0.35], palm: [-0.2, -0.3, -1], elbow: [0.9, -0.7, 0], grip: 'pinch' }, { over: 5, how: 'wind' });
  yield 4;
  // A flick, and there it is, all of it.
  a.nudge(hand, [0, 5, 3, 0, 0, 0], { over: 1.5, how: 'quick' });
  yield 2;
  a.nudge(hand, [0, -3, 0, 0, 0, 0], { over: 1.5, how: 'quick' });
  yield 2;
  a.nudge(hand, [0, 0, 0, 0, 0, 0], { over: 2 });
  yield 3;
  a.hand(hand, { from: 'head', at: [1, 1.5, 9], fingers: [-0.95, 0.1, 0.05], palm: [0, -0.1, -1], elbow: [0.9, -0.8, 0.3], grip: 'pinch' }, { over: 5 });
  a.hand(other(hand), { from: 'head', at: [2, -3, 9.5], fingers: [-0.85, 0.45, 0], palm: [0, 0, -1], elbow: [0.9, -0.8, 0.3], grip: 'pinch' }, { over: 6 });
  a.bend({ chest: [-8, 0, 0], neck: [-6, 0, 0], head: [-8, 0, 0], shoulders: [3, 3, 1.5] }, { over: 6 });
  a.mien({ lids: [-1.1, -1.1], cheeks: [1, 1] }, { over: 4 });
  yield 8;
  // A ship leaves the harbour.
  for (const long of [5, 3, 9]) {
    a.bend({ chest: [2, 0, 0], shoulders: [5, 5, 0] }, { over: 4 });
    yield 4;
    a.tell('blows', long / 9);
    for (let i = 0; i < long; i++) {
      a.follow({ head: [i % 2 === 0 ? -3 : 2, 0, i % 2 === 0 ? 2 : -2], shoulders: [i % 2 === 0 ? 1 : 0, i % 2 === 0 ? 1 : 0, 0] });
      if (i % 2 === 0) a.stage.things.puff('hanky', ahead(a.puppet.moves.yaw, 0.075));
      yield 1;
    }
    a.follow({ head: [0, 0, 0], shoulders: [0, 0, 0] });
    a.bend({ chest: [-10, 0, 0], shoulders: [2, 2, 1.5] }, { over: 3 });
    yield 4;
  }
  a.hand(other(hand), null, { over: 8 });
  a.hand(hand, { from: 'chest', at: [3, -2, 22], fingers: [-0.8, 0.2, 0.5], palm: [-0.2, -0.3, -0.9], elbow: [0.8, -0.9, 0], grip: 'pinch' }, { over: 6 });
  a.mien({ lids: [0.1, 0.1], cheeks: [0.2, 0.2], brows: [0.5, 0.5] }, { over: 5 });
  a.bend({ chest: [2, 0, 0], neck: [0, 0, 0], head: [0, 0, 2], shoulders: [0, 0, 0] }, { over: 7 });
  a.look('ahead');
  yield 12;
  a.hand(hand, { from: 'chest', at: [-9, -1, 4], fingers: [-0.8, -0.3, -0.2], palm: [0, 0, -1], elbow: [0.9, -0.7, 0.3], grip: 'pinch' }, { over: 8 });
  yield 8;
  a.wear('hanky');
  a.hand(hand, null, { over: 8 });
  yield 6;
});

/** With the handkerchief, as from the rail of a ship, long after there is anything to wave at. */
const waves_hanky: Clip = clip(ALL, function* (a, { at = 'you' }) {
  const hand = a.right;
  a.look(at);
  a.mien(HELD_BACK, { over: 5 });
  a.mouth('half');
  if (a.has('hanky') === 'worn') {
    a.hand(hand, { from: 'chest', at: [-9, -1, 4], fingers: [-0.8, -0.3, -0.2], palm: [0, 0, -1], elbow: [0.9, -0.7, 0.3], grip: 'pinch' }, { over: 6 });
    yield 7;
    a.take('hanky', hand);
  }
  a.hand(hand, { from: 'head', at: [15, 9, 13], fingers: [-0.1, 1, 0.1], palm: [0, 0, 1], elbow: [0.8, -1, 0], grip: 'pinch' }, { over: 7 });
  a.bend({ chest: [3, 0, 3], shoulders: [2, 0, 0] }, { over: 6 });
  yield 7;
  for (let i = 0; a.on && i < 200; i++) {
    const way = i % 2 === 0 ? 1 : -1;
    a.nudge(hand, [8 * way, -1.5, 0, 0, 0, 20 * way], { over: 4.5 });
    yield 5;
    // Every now and then it's needed for something else.
    if (i % 6 === 5) {
      a.hand(hand, { from: 'head', at: [2, 2, 8.5], fingers: [-0.9, 0.3, 0], palm: [0, 0, -1], elbow: [0.9, -0.8, 0.3], grip: 'pinch' }, { over: 6 });
      a.mien({ lids: [-1.05, -1.05] }, { over: 5 });
      yield 8;
      a.hit({ shoulders: [2.5, 2.5, 0], head: [-4, 0, 0] });
      yield 5;
      a.mien(HELD_BACK, { over: 5 });
      a.hand(hand, { from: 'head', at: [15, 9, 13], fingers: [-0.1, 1, 0.1], palm: [0, 0, 1], elbow: [0.8, -1, 0], grip: 'pinch' }, { over: 6 });
      yield 6;
    }
  }
  a.nudge(hand, [0, 0, 0, 0, 0, 0], { over: 3 });
  a.hand(hand, { from: 'chest', at: [-9, -1, 4], fingers: [-0.8, -0.3, -0.2], palm: [0, 0, -1], elbow: [0.9, -0.7, 0.3], grip: 'pinch' }, { over: 8 });
  yield 8;
  a.wear('hanky');
  a.mouth(null);
});

/** Out of the back of the car and into it again: `gets_in` and `gets_out` are for whoever drives. */
const gets_out_behind: Clip = clip(ALL, (a) => climbs_out(a, 'rear'));
const gets_in_behind: Clip = clip(ALL, function* (a, { how }) {
  if (how !== 'open') yield* opens(a, 'rear');
  yield* climbs_in(a, 'rear');
  yield* shuts(a, 'rear');
  a.calm(8);
  yield 6;
});

export const BRIDE = {
  holds_dress, steps_over, unpins, laughs, looks_at_glove, pushes_back, waves_out, throws_bouquet,
  stern, cries, nods_along, blows_nose, waves_hanky, gets_out_behind, gets_in_behind,
} as const satisfies Readonly<Record<string, Clip>>;
