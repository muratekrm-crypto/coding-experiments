import { Container, Sprite, Texture } from 'pixi.js';
import { FLOOR_HEIGHT, BusView, type BusPose } from '../render/bus.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { ell, noise1, poly, rrect, sheet, toned, type Painter } from '../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { CAST, PeopleView, type Look, type Mood, type PersonDraw } from '../render/people.ts';
import { crowdIn, type MakePage } from './pages.ts';
import { belly, standing } from './poses.ts';

/** The still that explains the game: crammed bus, queue, and a hand that finds there is room for one more. */
export const keyframe: MakePage = (app, q) => {
  const strain = Number(q.get('s') ?? 0.85);
  const GROUND = 968;
  const K = 1.2;
  app.scene.addChild(new Sprite(Texture.from(street(GROUND).canvas)));

  const back = new PeopleView({ max: 8 });
  const inside = new PeopleView();
  const wedge = new PeopleView({ max: 1 });
  const near = new PeopleView({ max: 12 });
  const bus = new BusView();
  const floor = -FLOOR_HEIGHT + 40 * strain;
  const { outline, corners } = belly(0, floor, 640, 400, strain);
  const pose: BusPose = { outline, corners, ground: 0, strain, state: 'idle', patches: 0, plate: '34' };
  const joint = { x: 1330, y: GROUND - 8 };

  // Half in, half out: legs in the street, face among the others.
  const door = { x: outline[0]!, y: (outline[1]! + outline[outline.length - 1]!) / 2 };
  const look = (name: string, seed: number): Look => ({ ...(CAST[name] as Look), seed });
  const stuck = standing(look('bald', 0.82), 0, 0, 70);
  stuck.x = door.x - 26;
  stuck.y = door.y - 14;
  stuck.tilt = 0.6;
  stuck.squeeze = 0.95;
  for (let i = 0; i < stuck.ray.length; i++) {
    const a = (i / stuck.ray.length) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // Pinched by the two lips of the door, swelling on both sides of it.
    const wide = c < 0 ? 104 : 92;
    const e = 1 / Math.pow(Math.pow(Math.abs(c) / wide, 2.6) + Math.pow(Math.abs(s) / 94, 2.6), 1 / 2.6);
    stuck.ray[i] = e;
  }
  const crowd = crowdIn(outline, 33, strain, 21, [stuck]);
  const list: PersonDraw[] = [{ pose: stuck, look: look('bald', 0.82), mood: 'shocked', crowd: false, arms: 'brace', legs: 1, lookAt: { x: 200, y: floor - 160 } }];

  const queue: PersonDraw[] = [];
  const wait = (name: string, x: number, rest: number, mood: Mood, seed: number, lookAt: { x: number; y: number } | null, arms?: PersonDraw['arms']): void =>
    void queue.push({ pose: standing(CAST[name] as Look, x, GROUND + 6, rest), look: look(name, seed), mood, crowd: false, lookAt, arms });
  wait('baker', 84, 60, 'calm', 0.7, { x: 560, y: 600 });
  wait('auntie', 246, 66, 'annoyed', 0.8, { x: 560, y: 640 });
  wait('wrestler', 436, 76, 'calm', 0.9, { x: 640, y: 620 });
  const cat: PersonDraw = { pose: standing(CAST['cat'] as Look, 1842, 1046, 40), look: look('cat', 0.4), mood: 'calm', crowd: false, lookAt: { x: 960, y: 1100 } };

  const hand = new HandView();
  const press: HandPose = { x: 0, y: 0, gesture: 'strain', press: 0.8, strain: 0.8, angle: 0.12, scale: 1.16 };

  const box = new Container();
  box.position.set(joint.x, joint.y);
  box.scale.set(K);
  box.addChild(bus.back, inside.view, wedge.view, bus.front);
  app.scene.addChild(back.view, box, near.view, hand.view);
  let ms = 0;
  let n = 0;
  return {
    update(dt) {
      const t0 = performance.now();
      const t = app.clock.time;
      bus.update(pose, dt);
      inside.update(crowd, dt);
      wedge.update(list, dt);
      near.update([...queue, cat], dt);
      press.x = joint.x + (stuck.x - stuck.ray[14]! + 2) * K;
      press.y = joint.y + (stuck.y - 6) * K + Math.sin(t * 9);
      hand.update(press, dt);
      ms += performance.now() - t0;
      n++;
    },
    state: () => ({ msPerUpdate: ms / Math.max(1, n) }),
  };
};

/** A stand-in for the real street of T12, painted with the same tools. */
function street(ground: number): { canvas: HTMLCanvasElement; p: Painter } {
  const s = sheet(1920, 1080, 1);
  const { p } = s;
  const g = p.g;
  g.fillStyle = '#' + SUNFLOWER.toString(16);
  g.fillRect(0, 0, 1920, 1080);
  // Rays from behind the bus.
  const light = mix(SUNFLOWER, PAPER, 0.34);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + 0.07;
    const w = 0.075;
    p.fill(poly(1010, 560, 1010 + Math.cos(a - w) * 1700, 560 + Math.sin(a - w) * 1700, 1010 + Math.cos(a + w) * 1700, 560 + Math.sin(a + w) * 1700), light, { under: null, slip: 0 });
  }
  // Town: flat blocks in one overprint.
  const town = mix(SUNFLOWER, TOMATO, 0.34);
  const far = mix(SUNFLOWER, TOMATO, 0.17);
  let x = -30;
  for (let i = 0; x < 1950; i++) {
    const w = 96 + 70 * (noise1(i * 1.3, 4) + 1) * 0.5;
    const h = 330 + 170 * noise1(i * 0.9, 9);
    p.fill(poly(x, ground - 60 - h, x + w, ground - 60 - h, x + w, ground, x, ground), far, { under: null, slip: 0 });
    x += w;
  }
  x = -60;
  for (let i = 0; x < 1950; i++) {
    const w = 130 + 90 * (noise1(i * 1.7, 14) + 1) * 0.5;
    const h = 190 + 130 * noise1(i * 1.1, 19);
    const y = ground - 50 - h;
    const house = poly(x, y, x + w, y, x + w, ground, x, ground);
    p.fill(house, town, { under: null, slip: 0 }).tone(house, toned(town), (_x, yy) => 0.75 * Math.max(0, (yy - y - 60) / (h + 40)));
    for (let r = 0; r < 4; r++) for (let c = 0; c < Math.floor(w / 42); c++) {
      if (noise1(i * 7 + r * 3 + c * 1.9, 3) > 0.35) continue;
      p.fill(poly(x + 16 + c * 42, y + 22 + r * 52, x + 38 + c * 42, y + 22 + r * 52, x + 38 + c * 42, y + 52 + r * 52, x + 16 + c * 42, y + 52 + r * 52), light, { under: null, slip: 0 });
    }
    // Water tank or dish on the roof.
    if (i % 2) p.fill(rrect(x + w * 0.4, y - 26, 44, 26, 8), town, { under: null, slip: 0 });
    else p.line([x + 24, y, x + 24, y - 34, x + 10, y - 46], 5, { color: town, ends: [1, 1] });
    x += w + 4;
  }
  // Pavement, kerb, road.
  const walk = poly(-20, ground - 34, 1940, ground - 34, 1940, ground + 44, -20, ground + 44);
  p.fill(walk, PAPER, { slip: 0 }).tone(walk, toned(PAPER), (_x, y) => 0.3 * Math.max(0, (y - ground + 10) / 60));
  for (let i = 0; i < 26; i++) p.line([i * 80 - 10, ground - 32, i * 80 - 44, ground + 42], 3, { ends: [1, 1] });
  p.line([-20, ground - 34, 960, ground - 35, 1940, ground - 34], 7, { ends: [1, 1] });
  const road = poly(-20, ground + 44, 1940, ground + 44, 1940, 1100, -20, 1100);
  const asphalt = mix(TURQUOISE, INK, 0.1);
  p.fill(road, asphalt, { slip: 0 }).tone(road, toned(asphalt), (_x, y) => 0.55 * Math.max(0, 1 - (y - ground - 44) / 46));
  p.line([-20, ground + 44, 960, ground + 45, 1940, ground + 44], 8, { ends: [1, 1] });
  for (let i = 0; i < 9; i++) p.fill(poly(i * 230 + 30, 1070, i * 230 + 150, 1070, i * 230 + 140, 1090, i * 230 + 20, 1090), PAPER, { under: null, slip: 0 });
  // Shadow of the bus and of the queue: dots only.
  p.tone(ell(1200, ground + 2, 640, 26), INK, () => 0.42, { slip: 0 });
  p.tone(ell(250, ground + 8, 280, 14), INK, () => 0.34, { slip: 0 });
  // The name, painted in the sky.
  g.save();
  g.translate(306, 178);
  g.rotate(-0.055);
  p.text('ONE MORE', 0, 0, 104, TOMATO, { shadow: 9, outline: 5, slip: 0.6 });
  p.text('PASSENGER', 4, 94, 88, PAPER, { shadow: 9, outline: 5, slip: 0.6 });
  g.restore();
  p.flecks(0, 0, 1920, 1080, 0.5);
  return s;
}
