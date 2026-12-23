import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Paints } from '../../src/ink/index.ts';
import { Acting, ANGLER_BOX, Person, PERSON_BOX, type Move, type Posing } from '../../src/ink/people/index.ts';
import { bones, type Bones } from '../../src/ink/people/bones.ts';
import { beyond, HEADINGS, LOOKS, moved, ruler } from './ruler.ts';

const flat = new Paints(null);
const everybody = Object.keys(LOOKS).map((name) => ({ name, p: new Person(LOOKS[name], 5) }));
const STAY = 1.3;
/** when a movement is over, if a held one is wanted for a while */
const whole = (m: Move) => (m.kind === 'hold' ? m.seconds + STAY + (m.leave ?? m.seconds) : m.seconds);
const end = (m: Move) => m.seconds + STAY;
const boxOf = (p: Person) => (p.look.angler ? ANGLER_BOX : PERSON_BOX);

function inked(p: Person, move: string, t: number, heading: number, o: Posing = {}, scale = 170) {
  const { ctx, state } = ruler();
  p.pose(move, t, heading, o).draw(ctx, flat, { x: 0, y: 0, scale, frame: Math.round(t * 12) });
  return state;
}

for (const { name, p } of everybody) {
  test(`${name}: every movement draws from every side, inside the box`, () => {
    for (const [move, m] of Object.entries(p.moves)) for (const heading of HEADINGS) for (let i = 0; i <= 8; i++) {
      const at = `${move}, ${((i / 8) * whole(m)).toFixed(2)} s, heading ${heading.toFixed(2)}`;
      const s = inked(p, move, (i / 8) * whole(m), heading, { end: end(m) });
      assert.ok(s.fills > 25, `${at}: only ${s.fills} fills`);
      assert.ok(!s.broken, `${at}: a point is nowhere`);
      assert.equal(s.open, 0, `${at}: the canvas is left as it was`);
      const [l, , r, b] = s.ink;
      assert.ok(r - l > 0.12 * 170 * p.look.size && b > -0.2 * 170 - m.seconds * 170, at);
      assert.ok(beyond(s.ink, boxOf(p).map((v) => v * 170)) <= 0, `${at}: ${s.ink.map((v) => (v / 170).toFixed(2))} in cells`);
    }
  });
}

test('what they carry or wear stays inside the box, near and far', () => {
  const [postie, angler] = [new Person(LOOKS.postie, 5), new Person(LOOKS.angler, 5)];
  for (const scale of [113, 170, 340]) for (const heading of HEADINGS) for (const t of [0, 0.1, 0.2, 0.3, 0.45]) {
    for (const carrying of ['lantern', 'sign'] as const) for (const move of ['stand', 'walk', 'run']) {
      const s = inked(postie, move, t, heading, { carrying }, scale);
      assert.ok(beyond(s.ink, PERSON_BOX.map((v) => v * scale)) <= 0, `${carrying}, ${move}, ${heading.toFixed(2)}, ${scale}: ${s.ink.map((v) => (v / scale).toFixed(2))}`);
    }
    const s = inked(angler, 'fish', t, heading, { snow: 1, candle: true }, scale);
    assert.ok(beyond(s.ink, ANGLER_BOX.map((v) => v * scale)) <= 0);
  }
});

test('the same seed and moment give the same drawing, and others another', () => {
  const draw = (seed: number, t: number, frame: number) => {
    const { ctx, state } = ruler();
    new Person(LOOKS.postie, seed).pose('walk', t, 0.4).draw(ctx, flat, { x: 0, y: 0, scale: 170, frame });
    return state.sum;
  };
  assert.equal(draw(3, 0.2, 7), draw(3, 0.2, 7));
  assert.notEqual(draw(3, 0.2, 7), draw(3, 0.2, 8), 'each redrawing trembles anew');
  assert.notEqual(draw(3, 0.2, 7), draw(4, 0.2, 7));
  // Nor does it matter what was drawn before.
  const p = new Person(LOOKS.postie, 3);
  inked(p, 'joy', 0.4, 2);
  const { ctx, state } = ruler();
  p.pose('walk', 0.2, 0.4).draw(ctx, flat, { x: 0, y: 0, scale: 170, frame: 7 });
  assert.equal(state.sum, draw(3, 0.2, 7));
});

// A joint may be quick, but it is never in one place and then in another.
const TICK = 0.002;
const QUICK = 1500;

test('nothing jumps within a movement, nor where one passes into the next', () => {
  for (const { name, p } of everybody) {
    const at = (move: string, t: number, until = Infinity): Bones => bones(p.look, p.move(move).pose(t, until, { seed: p.seed, heading: 0.7 }), 0.7);
    const near = (a: Bones, b: Bones, what: string, room = 0.35) => {
      const d = moved(a, b);
      assert.ok(d < room, `${name}, ${what}: a joint jumps ${d.toFixed(2)} units`);
    };
    for (const [move, m] of Object.entries(p.moves)) {
      let was = at(move, 0, end(m));
      for (let t = TICK; t <= whole(m); t += TICK) {
        const is = at(move, t, end(m));
        const d = moved(was, is) / TICK;
        assert.ok(d < QUICK, `${name} ${move} at ${t.toFixed(3)} s: ${d.toFixed(0)} units a second`);
        was = is;
      }
      if (m.kind === 'loop') near(at(move, 0), at(move, m.seconds), `${move} goes round`);
      if (m.kind === 'hold') near(at(m.home, 0), at(move, 0, end(m)), `${m.home} to ${move}`, 1.6);
      if (m.kind === 'once') {
        const [then, t] = m.next ?? [m.home, 0];
        near(at(move, m.seconds), at(then, t), `${move} to ${then}`, 1.6);
        if (m.joins) near(at(m.joins[0], m.joins[1]), at(move, 0), `${m.joins[0]} to ${move}`, 0.6);
        else near(at(m.home, 0), at(move, 0), `${m.home} to ${move}`, 1.6);
      }
      if (m.kind === 'hold') near(at(move, whole(m), end(m)), at(m.home, 0), `${move} to ${m.home}`, 1.6);
    }
  }
});

test('a foot that bears stands still on the land', () => {
  for (const { name, p } of everybody) for (const heading of [0, 0.7, 2, -1.6]) for (const [move, m] of Object.entries(p.moves)) {
    if (!m.speed && !m.travel) continue;
    const k = p.look.size;
    const gone = (t: number) => (m.travel ? m.travel(t) : (m.speed ?? 0) * t) * k;
    const time = m.travel ? m.seconds : m.seconds * 2;
    let steps = 0;
    // On ice they do slip, a little, and are meant to.
    for (const [i, side] of [[0, 'left'], [1, 'right']] as const) {
      let put: { x: number; y: number; ball: boolean } | undefined;
      for (let t = 0; t < time; t += 1 / 120) {
        const pose = m.pose(t, Infinity, { seed: p.seed, heading });
        const [, , up] = i ? pose.footR : pose.footL;
        if (up > 1e-3) {
          put = undefined;
          continue;
        }
        const [x, y] = bones(p.look, pose, heading).sole[i];
        const now = { x: x + gone(t) * Math.cos(heading), y: y + gone(t) * Math.sin(heading), ball: (i ? pose.toeR : pose.toeL)[0] < 0 };
        // It rolls from the heel to the ball; each of them holds.
        if (put && put.ball === now.ball) {
          const slip = Math.hypot(now.x - put.x, now.y - put.y) / k;
          assert.ok(slip < (move === 'ice' ? 6 : 0.35), `${name} ${move}, ${side} foot at ${t.toFixed(2)} s: slips ${slip.toFixed(2)} units`);
        } else {
          put = now;
          steps++;
        }
      }
    }
    assert.ok(steps > 1, `${name} ${move}: steps`);
  }
});

test('acting brings what is under way to its end, and joins without a jump', () => {
  const run = (who: string, list: [t: number, name: string][], until: number) => {
    const p = new Person(LOOKS[who], 5);
    const acting = new Acting(p);
    const seen: string[] = [];
    let was: Bones | undefined;
    let i = 0;
    for (let t = 0; t < until; t += TICK) {
      while (i < list.length && list[i][0] <= t) acting.play(list[i++][1], t);
      const is = acting.pose(t, 0.7).bones;
      if (was) assert.ok(moved(was, is) / TICK < QUICK, `${who} at ${t.toFixed(3)} s, ${acting.doing}: ${moved(was, is).toFixed(2)} units`);
      if (seen.at(-1) !== acting.doing) seen.push(acting.doing);
      was = is;
    }
    return { seen, acting };
  };
  const { seen, acting } = run('postie', [[1, 'walk'], [2.3, 'water'], [5, 'walk'], [6, 'run'], [7, 'stand'], [8, 'islet'], [10, 'stand'], [12.5, 'joy']], 15);
  assert.deepEqual(seen, ['stand', 'start', 'walk', 'stop', 'water', 'stand', 'start', 'walk', 'run', 'walk', 'stop', 'stand', 'islet', 'stand', 'joy', 'stand']);
  assert.ok(acting.free);
  assert.deepEqual(run('angler', [[1, 'catch'], [9, 'asleep'], [11, 'rise'], [18, 'walk'], [23, 'stand'], [25, 'wave']], 27).seen, ['fish', 'catch', 'asleep', 'rise', 'up', 'leave', 'amble', 'walk', 'stop', 'stand', 'wave']);
  run('girl', [[0.5, 'walk'], [0.6, 'stand'], [2, 'wave'], [4, 'walk'], [5, 'lookUp']], 8);
});

test('acting tells how fast to go, from standing to standing', () => {
  const p = new Person(LOOKS.postie, 5);
  const acting = new Acting(p);
  acting.play('walk', 0.5);
  const at = (t: number) => acting.speed(t);
  assert.equal(at(0.2), 0);
  assert.ok(at(0.8) > 0);
  assert.ok(Math.abs(at(1.5) - p.speed('walk')) < 1e-6);
  acting.play('stand', 1.6);
  assert.equal(at(4), 0);
});

test('spots lie where the things are', () => {
  const p = new Person(LOOKS.postie, 5);
  p.pose('stand', 0, 0.5, { carrying: 'lantern' });
  const lantern = p.spots.lantern!;
  assert.ok(lantern[1] < 0 && lantern[1] > -0.6, 'at the hand, not at the feet');
  p.pose('islet', 3, 0.5);
  assert.ok(p.spots.umbrella![1] < p.spots.chest![1]);
  const joss = new Person(LOOKS.angler, 5).pose('fish', 0, 0);
  assert.ok(joss.spots.rod![0] > 0.3, 'the rod reaches out before him');
});
