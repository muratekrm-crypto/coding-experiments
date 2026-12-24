import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector2, Vector3 } from 'three';
import { Gestures } from '../../src/input/gestures/gestures.ts';
import type { GestureHandler } from '../../src/input/gestures/gestures.ts';
import type { GestureKind, GestureTypes } from '../../src/input/gestures/types.ts';
import { Pointer } from '../../src/input/pointer.ts';

const FRAME = 1 / 60;

/** An eye two metres in front of the plane z = 0, looking at its middle. */
function hand() {
  const pointer = new Pointer(() => ({ eye: new Vector3(0, 0, 2), yaw: 0, pitch: 0, fov: 45 }));
  pointer.resize(1280, 720);
  pointer.centre();
  pointer.mode = 'hand';
  const gestures = new Gestures(pointer);
  let t = 0;
  const go = {
    at: (x: number, y: number) => pointer.place(x, y),
    press: () => gestures.press(t),
    release: () => gestures.release(t),
    /** Several samples in each frame, as a fast mouse sends them. */
    move(path: (share: number) => [number, number], seconds: number, perFrame = 2, frame = FRAME) {
      const frames = Math.round(seconds / frame);
      for (let i = 0; i < frames; i++) {
        for (let j = 1; j <= perFrame; j++) {
          pointer.place(...path((i + j / perFrame) / frames));
          gestures.move(t + (frame * j) / perFrame);
        }
        t += frame;
        gestures.frame(t);
      }
    },
    wait(seconds: number) {
      for (let i = 0; i < Math.round(seconds / FRAME); i++) {
        t += FRAME;
        gestures.frame(t);
      }
    },
    cancel: () => gestures.cancel(t),
  };
  return { pointer, gestures, go };
}

/** Writes down what a handler hears. */
function note<K extends GestureKind>(spec: GestureTypes[K]['spec']) {
  const heard: string[] = [];
  const reports: GestureTypes[K]['report'][] = [];
  const handler: GestureHandler<K> = {
    grab: () => spec,
    begin: () => heard.push('begin'),
    move: (report) => {
      if (heard.at(-1) !== 'move') heard.push('move');
      reports.push(report);
    },
    end: () => heard.push('end'),
    cancel: () => heard.push('cancel'),
  };
  return { handler, heard, reports, last: () => reports.at(-1)! };
}

const line = (from: [number, number], to: [number, number]) => (share: number): [number, number] =>
  [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
const circle = (x: number, y: number, r: number, rounds: number, start = 0) => (share: number): [number, number] => {
  const angle = start + share * rounds * Math.PI * 2;
  return [x + Math.cos(angle) * r, y - Math.sin(angle) * r];
};

test('a press nobody wants is nobody\'s', () => {
  const { gestures, go } = hand();
  gestures.on('click', { grab: () => null });
  assert.equal(go.press(), false);
  assert.equal(gestures.busy, false);
});

test('click: short and still, or not at all', () => {
  const { gestures, go } = hand();
  const click = note<'click'>({});
  gestures.on('click', click.handler);
  assert.ok(go.press());
  go.wait(0.1);
  assert.deepEqual(click.heard, []);
  go.release();
  assert.deepEqual(click.heard, ['begin', 'move', 'end']);

  go.press();
  go.move(line([640, 360], [660, 360]), 0.1);
  assert.equal(gestures.busy, false, 'free for something else as soon as it moves');
  go.release();
  go.press();
  go.wait(0.6);
  go.release();
  assert.equal(click.heard.length, 3);
});

test('a tap within one frame is a click, and a flick within one frame a pull', () => {
  const { gestures, pointer, go } = hand();
  const [click, pull] = [note<'click'>({}), note<'pull'>({})];
  gestures.on('click', click.handler);
  gestures.on('pull', pull.handler);
  go.press();
  go.release();
  assert.deepEqual([click.heard.length, pull.heard.length], [3, 0]);
  go.press();
  pointer.place(700, 360);
  gestures.move(0.01);
  go.release();
  assert.deepEqual(pull.heard, ['begin', 'move', 'end']);
  assert.equal(pull.last().distance, 60);
});

test('pull: begins in the frame of the first movement and says direction, distance and speed', () => {
  const { gestures, go } = hand();
  const pull = note<'pull'>({ at: new Vector3(0, 0, 0) });
  gestures.on('pull', pull.handler);
  go.press();
  go.move(line([640, 360], [640, 359]), FRAME);
  assert.deepEqual(pull.heard, ['begin', 'move'], 'one pixel is enough when nobody else wants it');
  go.move(line([640, 360], [640, 160]), 0.5);
  const { angle, distance, speed, velocity, moved } = pull.last();
  assert.equal(distance, 200);
  assert.ok(Math.abs(angle - Math.PI / 2) < 1e-9, 'upwards');
  assert.ok(Math.abs(speed - 400) < 1, `400 pixels a second, not ${speed}`);
  assert.ok(velocity.y < 0);
  // At two metres and 45 degrees 720 pixels are 1.657 m.
  assert.ok(Math.abs(moved!.y - (200 * 1.6569) / 720) < 1e-3, `${moved!.y}`);
  go.wait(0.1);
  assert.equal(pull.last().speed, 0, 'stopping before letting go is no flick');
  go.release();
  assert.equal(pull.heard.at(-1), 'end');
});

test('a pull that only goes one way lets go of everybody who goes another', () => {
  const down = { at: new Vector3(0, 0, 0), towards: new Vector2(0, 1) };
  for (const [to, wanted] of [[[640, 460], true], [[690, 440], true], [[640, 260], false], [[760, 380], false], [[520, 360], false]] as const) {
    const { gestures, go } = hand();
    const [pull, click] = [note<'pull'>(down), note<'click'>({})];
    gestures.on('click', click.handler);
    gestures.on('pull', pull.handler);
    go.at(640, 360);
    assert.ok(go.press());
    go.move(line([640, 360], [...to]), 0.2);
    assert.equal(pull.heard.includes('begin'), wanted, `to ${to}`);
    // Whoever meant something else has their head back while the button is still down.
    assert.equal(gestures.busy, wanted, `to ${to}`);
    go.release();
    assert.deepEqual(click.heard, []);
  }
  const { gestures, go } = hand();
  const [pull, click] = [note<'pull'>(down), note<'click'>({})];
  gestures.on('click', click.handler);
  gestures.on('pull', pull.handler);
  go.at(640, 360);
  go.press();
  go.move(line([640, 360], [642, 357]), 0.1);
  go.release();
  assert.deepEqual([pull.heard, click.heard.at(-1)], [[], 'end'], 'a hand that shakes still clicks');
});

test('pull along an axis keeps the grabbed point under the cursor', () => {
  const { gestures, pointer, go } = hand();
  const [at, axis] = [new Vector3(0.1, -0.1, 0), new Vector3(1, 1, 1).normalize()];
  const pull = note<'pull'>({ at, axis });
  gestures.on('pull', pull.handler);
  const from = pointer.screen(at)!;
  const to = pointer.screen(at.clone().addScaledVector(axis, 0.3))!;
  go.at(from.x, from.y);
  go.press();
  go.move(line([from.x, from.y], [to.x, to.y]), 0.3);
  assert.ok(Math.abs(pull.last().along - 0.3) < 1e-6, `${pull.last().along}`);
});

test('turn: follows the cursor around the axis, further than one round, at any frame rate', () => {
  for (const frame of [1 / 30, 1 / 144]) {
    const { gestures, go } = hand();
    const turn = note<'turn'>({ centre: new Vector3(0, 0, 0), axis: new Vector3(0, 0, 1) });
    gestures.on('turn', turn.handler);
    go.at(740, 360);
    go.press();
    go.move(circle(640, 360, 100, 1.75), 1, 2, frame);
    assert.ok(Math.abs(turn.last().angle - 3.5 * Math.PI) < 1e-6, `${turn.last().angle}`);
    assert.ok(Math.abs(turn.last().rate - 3.5 * Math.PI) < 0.3, `${turn.last().rate}`);
    assert.ok(Math.abs(turn.last().radius - (100 * 1.6569) / 720) < 1e-3);
    const sum = turn.reports.reduce((total, { delta }) => total + delta, 0);
    assert.ok(Math.abs(sum - turn.last().angle) < 1e-9, 'the small steps add up');
    // Straight through the middle: the angle must not spin there.
    go.move(line([640, 460], [640, 260]), 0.2);
    assert.ok(Math.abs(Math.abs(turn.last().angle) - 3.5 * Math.PI) < Math.PI + 1e-6);
  }
});

test('turn seen from behind and from the side has the right sign', () => {
  for (const [axis, sign] of [[new Vector3(0, 0, -1), -1], [new Vector3(1, 0, 0.1), 1], [new Vector3(1, 0, -0.1), -1]] as const) {
    const { gestures, go } = hand();
    const turn = note<'turn'>({ centre: new Vector3(0, 0, 0), axis });
    gestures.on('turn', turn.handler);
    go.at(740, 360);
    go.press();
    go.move(circle(640, 360, 100, 0.5), 0.5);
    assert.ok(Math.abs(turn.last().angle - sign * Math.PI) < 0.05, `${turn.last().angle}`);
  }
});

test('sweep: touches everything on the way, in order, also in one jump', () => {
  for (const perFrame of [1, 8]) {
    const { gestures, go } = hand();
    // Six bolts, 8 cm apart.
    const pick = ({ origin, direction }: { origin: Vector3; direction: Vector3 }) => {
      const x = (origin.x + direction.x * (-origin.z / direction.z)) / 0.08 + 2.5;
      return Math.abs(x - Math.round(x)) < 0.25 && x > -0.5 && x < 5.5 ? Math.abs(Math.round(x)) : null;
    };
    const sweep = note<'sweep'>({ pick });
    gestures.on('sweep', sweep.handler);
    go.at(500, 360);
    go.press();
    go.move(line([500, 360], [780, 360]), 0.05, perFrame);
    assert.deepEqual(sweep.last().over, [0, 1, 2, 3, 4, 5]);
    assert.deepEqual(sweep.reports.flatMap(({ entered }) => entered), [0, 1, 2, 3, 4, 5], 'each is told once');
  }
});

test('rub: counts strokes, and measures way and area', () => {
  const { gestures, go } = hand();
  const rub = note<'rub'>({ radius: 20 });
  gestures.on('rub', rub.handler);
  go.at(600, 360);
  go.press();
  for (let i = 0; i < 3; i++) {
    go.move(line([600, 360], [700, 360]), 0.15);
    go.move(line([700, 360], [600, 360]), 0.15);
  }
  const report = rub.last();
  assert.equal(report.strokes, 5);
  assert.equal(Math.round(report.travel), 600);
  const once = 100 * 40 + Math.PI * 400;
  assert.ok(Math.abs(report.area - once) < once * 0.12, `rubbing one place again adds nothing: ${report.area}, about ${once}`);
  const path = rub.reports.flatMap((entry) => entry.path.slice(1));
  assert.equal(path.length, 6 * 9 * 2, 'every place is told once, for painting');
});

test('wrap: counts rounds of a rough circle that wanders, and none for going back and forth', () => {
  const { gestures, go } = hand();
  const wrap = note<'wrap'>({});
  gestures.on('wrap', wrap.handler);
  go.at(700, 360);
  go.press();
  go.move((share) => {
    const [x, y] = circle(640, 360, 60 + 12 * Math.sin(share * 23), -3)(share);
    return [x + share * 150, y + 10 * Math.sin(share * 9)];
  }, 1.5);
  assert.ok(Math.abs(wrap.last().rounds + 3) < 0.25, `three rounds clockwise, not ${wrap.last().rounds}`);
  assert.ok(Math.abs(wrap.last().radius - 60) < 20, `${wrap.last().radius}`);
  go.release();
  go.at(600, 360);
  go.press();
  for (let i = 0; i < 6; i++) {
    go.move(line([600, 360], [700, 364]), 0.1);
    go.move(line([700, 364], [600, 360]), 0.1);
  }
  assert.ok(Math.abs(wrap.last().rounds) < 0.2, `${wrap.last().rounds}`);
});

test('wrap with a goal ends by itself', () => {
  const { gestures, go } = hand();
  const wrap = note<'wrap'>({ rounds: 2 });
  gestures.on('wrap', wrap.handler);
  go.at(700, 360);
  go.press();
  go.move(circle(640, 360, 60, 3), 1);
  assert.deepEqual(wrap.heard, ['begin', 'move', 'end']);
  assert.equal(gestures.busy, false);
});

test('hold: shows how far it is, ends by itself, and never takes more than a second', () => {
  const { gestures, go } = hand();
  const hold = note<'hold'>({ seconds: 5 });
  gestures.on('hold', hold.handler);
  go.press();
  go.wait(0.5);
  assert.ok(Math.abs(hold.last().progress - 0.5) < 0.02);
  go.wait(0.5);
  assert.deepEqual(hold.heard, ['begin', 'move', 'end']);
  go.press();
  go.wait(0.3);
  go.release();
  assert.equal(hold.heard.at(-1), 'cancel', 'let go too early');
});

test('of several, the one that fits wins and hears of everything since the press', () => {
  const kinds = ['click', 'hold', 'pull', 'rub'] as const;
  const cases = {
    click: (go: ReturnType<typeof hand>['go']) => go.wait(0.08),
    hold: (go: ReturnType<typeof hand>['go']) => go.wait(0.3),
    pull: (go: ReturnType<typeof hand>['go']) => go.move(line([640, 360], [700, 360]), 0.2),
  };
  for (const [wanted, act] of Object.entries(cases)) {
    const { gestures, go } = hand();
    const notes = { click: note<'click'>({}), hold: note<'hold'>({ seconds: 0.25 }), pull: note<'pull'>({}), rub: note<'rub'>({}) };
    for (const kind of kinds) gestures.on(kind, notes[kind].handler as GestureHandler<typeof kind>);
    go.press();
    act(go);
    go.release();
    for (const kind of kinds) assert.equal(notes[kind].heard.length > 0, kind === wanted, `${kind} for a ${wanted}`);
    if (wanted === 'pull') assert.equal(notes.pull.last().distance, 60);
  }
});

test('cancelling tells whoever had begun, and nobody else', () => {
  const { gestures, go } = hand();
  const [pull, click] = [note<'pull'>({}), note<'click'>({})];
  const off = gestures.on('pull', pull.handler);
  go.press();
  go.move(line([640, 360], [700, 360]), 0.2);
  go.cancel();
  assert.deepEqual(pull.heard, ['begin', 'move', 'cancel']);
  assert.equal(gestures.busy, false);
  go.release();
  assert.equal(pull.heard.length, 3);

  go.press();
  go.move(line([640, 360], [700, 360]), 0.2);
  off();
  assert.equal(pull.heard.at(-1), 'cancel', 'taking the handler away cancels as well');
  gestures.on('click', click.handler);
  go.press();
  go.cancel();
  go.release();
  assert.deepEqual(click.heard, []);
});

test('a handler may cancel from inside its own report', () => {
  const { gestures, go } = hand();
  let moves = 0;
  gestures.on('pull', { grab: () => ({}), move: () => {
    moves++;
    gestures.cancel();
  } });
  go.press();
  go.move(line([640, 360], [700, 360]), 0.2);
  assert.equal(moves, 1);
});
