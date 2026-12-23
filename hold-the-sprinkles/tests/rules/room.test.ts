// The diner round the donut (docs/SPEC.md, "The diner"; M7-20), read from its plan in numbers
// (src/render/diner.ts), from the model built after it (src/render/dinermodel.ts, person.ts) and from the light the
// room throws back (src/render/harmonics.ts, rig.ts): whichever way the player looks there is something to know the
// place by, each quarter of it is its own, nothing hangs before the window, what the plan names is built where the
// plan has it, and what stands upright is lit. What the room looks like on the screen is tests/e2e/room.spec.ts.

import { Vector3, type Matrix4, type RawShaderMaterial, type Vector2, type Vector4, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { DAYLIGHT } from '../../src/content/daylight.ts';
import { DaylightClock, STAGE_LIGHT } from '../../src/render/daylight.ts';
import { CustomerClock, SEAT, SIP, SIP_LENGTH, sipLift } from '../../src/render/customer.ts';
import { FAN, HAZE, KEY_LAMP, LAMPS, NEON, SHELL, THINGS, WINDOW, WINDOW_AZ, bearing, hazeAt, toRoom, toWorld, type ThingId } from '../../src/render/diner.ts';
import { buildDiner } from '../../src/render/dinermodel.ts';
import { blankHarmonics, fallingOn, roomHarmonics, seenTowards } from '../../src/render/harmonics.ts';
import { PART, PARTS, buildPerson } from '../../src/render/person.ts';
import { KEY_DIR, lightOn } from '../../src/render/rig.ts';
import type { RoomBuilder } from '../../src/render/roombuilder.ts';
import { TableSeven } from '../../src/render/seven.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';

const DEG = Math.PI / 180;
const lum = (c: readonly number[]): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const ids = Object.keys(THINGS) as ThingId[];

/**
 * What is seen of the plan at each azimuth (every two degrees), looking about level: from a little under the horizon
 * to the top of the view. The neon sign (thin tubes in the middle pane) and the customer at Table 7 (who sits before
 * the wall, seven.ts) by where they are.
 */
const ROUND: { az: number; seen: Set<string> }[] = [];
const apart = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);
const sign = [bearing([NEON.a - NEON.ring, NEON.y, NEON.w]).az, bearing([NEON.a + NEON.ring, NEON.y, NEON.w]).az];
for (let az = 0; az < 360; az += 2) {
  const seen = new Set<string>();
  if (apart(az, (sign[0] + sign[1]) / 2) <= apart(sign[0], sign[1]) / 2) seen.add('neon');
  if (apart(az, SEAT.az / DEG) <= 10) seen.add('customer');
  for (let el = -4; el <= 28; el += 1) {
    const id = seenTowards([Math.cos(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.sin(az * DEG) * Math.cos(el * DEG)]);
    if (id) seen.add(id);
  }
  ROUND.push({ az, seen });
}

/** Everything seen within `half` degrees of an azimuth. */
function within(az: number, half: number): Set<string> {
  const out = new Set<string>();
  for (const r of ROUND) if (apart(r.az, az) <= half) for (const id of r.seen) out.add(id);
  return out;
}

describe('the diner\'s plan', () => {
  it('has something to know the place by whichever way the player looks', () => {
    // the view is 74 degrees wide at 16:10 (37 either side): at least three things of the plan in it, always, and one
    // of them never more than 16 degrees from the middle
    let least = 99;
    let widest = 0;
    let bare = 0;
    for (const { az, seen } of ROUND) {
      const all = within(az, 37);
      least = Math.min(least, all.size);
      expect(all.size, `looking toward ${az} degrees: ${[...all].join(', ') || 'nothing'}`).toBeGreaterThanOrEqual(3);
      bare = [...seen].some((id) => id !== 'lamp') ? 0 : bare + 2;
      widest = Math.max(widest, bare);
      expect([...within(az, 16)].filter((id) => id !== 'lamp').length, `near the middle of the view toward ${az} degrees`).toBeGreaterThan(0);
    }
    console.log(`things in the emptiest view: ${least}; the widest stretch of bare wall: ${widest} degrees`);
  });

  it('makes each quarter of the room its own, so that a player finds their way by it', () => {
    const quarters = [0, 90, 180, 270].map((q) => within((WINDOW_AZ / DEG + q + 360) % 360, 30));
    for (const [i, q] of quarters.entries()) {
      const own = [...q].filter((id) => id !== 'lamp' && !quarters.some((o, j) => j !== i && o.has(id)));
      expect(own.length, `quarter ${i} (${[...q].join(', ')})`).toBeGreaterThanOrEqual(2);
    }
  });

  it('keeps the window clear: nothing stands before it, seen from anywhere on the donut (D308)', () => {
    const inside: string[] = [];
    for (let u = 0; u < 12; u++) {
      for (const v of [-1.2, 0, 1.2]) {
        const ring = R_MAJOR + (R_TUBE + 1.7) * Math.sin(v);
        const eye = toRoom([ring * Math.cos(u * 30 * DEG), (R_TUBE + 1.7) * Math.cos(v), ring * Math.sin(u * 30 * DEG)]);
        for (const pane of WINDOW.panes) {
          for (const [a, y] of [[-0.9, 0.12], [0, 0.5], [0.9, 0.88], [-0.9, 0.88], [0.9, 0.12]]) {
            const to = [pane + a * WINDOW.half, WINDOW.sill + y * (WINDOW.head - WINDOW.sill), SHELL.w1];
            for (const id of ids) {
              const b = THINGS[id].box;
              let t0 = 0;
              let t1 = 1;
              for (let i = 0; i < 3; i++) {
                const d = to[i] - eye[i] || 1e-9;
                const p = (b[i * 2] - eye[i]) / d;
                const q = (b[i * 2 + 1] - eye[i]) / d;
                t0 = Math.max(t0, Math.min(p, q));
                t1 = Math.min(t1, Math.max(p, q));
              }
              if (t0 < t1 - 1e-6) inside.push(`${id} before the pane at ${pane}`);
            }
          }
        }
      }
    }
    expect([...new Set(inside)]).toEqual([]);
  });

  it('hangs a lamp where the light on everything comes from, and the fan straight over the plate, clear of the lamps', () => {
    const k = toRoom([...KEY_DIR]);
    const cos = (k[0] * KEY_LAMP[0] + k[1] * KEY_LAMP[1] + k[2] * KEY_LAMP[2]) / (Math.hypot(...k) * Math.hypot(...KEY_LAMP));
    expect(cos).toBeGreaterThan(0.99999);
    expect(LAMPS.some((l) => Math.hypot(l[0] - KEY_LAMP[0], l[1] - KEY_LAMP[1], l[2] - KEY_LAMP[2]) < 1)).toBe(true);
    for (const l of LAMPS) expect(Math.hypot(l[0], l[2]), `lamp at ${l.map(Math.round).join(', ')}`).toBeGreaterThan(FAN.radius);
    // the plan's axes are the world's, turned: there and back is the same place
    const p = toWorld(toRoom([12, -3, 450]));
    expect(Math.hypot(p[0] - 12, p[1] + 3, p[2] - 450)).toBeLessThan(1e-9);
    expect(bearing(toRoom([0, 60, 100])).az).toBeCloseTo(90, 6);
  });

  it('puts air between the donut and the walls: none on the donut, and never so much that the far wall is lost in it', () => {
    expect(hazeAt(R_MAJOR + R_TUBE + 200)).toBe(0);
    const far = Math.hypot(SHELL.a0, SHELL.w1);
    expect(hazeAt(SHELL.w1)).toBeGreaterThan(0.1);
    expect(hazeAt(far)).toBeLessThan(0.5);
    expect(HAZE.mute).toBeGreaterThan(0.8);
  });
});

/** The box round everything of a model, and whether every number of it is one. */
function sound(b: RoomBuilder): void {
  for (let i = 0; i < b.verts * 3; i++) if (!Number.isFinite(b.pos[i])) throw new Error(`vertex ${Math.floor(i / 3)} is nowhere`);
  let flat = 0;
  for (let i = 0; i < b.verts; i++) if (b.nor[i * 4] === 0 && b.nor[i * 4 + 1] === 0 && b.nor[i * 4 + 2] === 0) flat++;
  expect(flat, 'vertices without a normal').toBe(0);
  for (let i = 0; i < b.indices; i++) if (b.idx[i] >= b.verts) throw new Error(`index ${i} is past the last vertex`);
  // what a triangle is made of, and the part it moves with, is the same at its three corners: the shaders round what
  // comes between them (room.ts, vStuff), and have no "flat" values, which cost a geometry shader on Windows
  const code = (i: number): number => b.col[b.idx[i] * 4 + 3];
  for (let i = 0; i < b.indices; i += 3) if (code(i) !== code(i + 1) || code(i) !== code(i + 2)) throw new Error(`triangle ${i / 3} is of two stuffs, or of two parts`);
}

describe('the model built after the plan', () => {
  const model = buildDiner();
  it('is sound, and small enough to be drawn whole while a light eases', () => {
    sound(model);
    console.log(`the diner: ${model.triangles} triangles, ${model.verts} vertices`);
    expect(model.triangles).toBeLessThan(100_000);
  });

  it('builds everything the plan names, where the plan has it', () => {
    for (const id of ids) {
      const b = THINGS[id].box;
      let n = 0;
      for (let i = 0; i < model.verts; i++) {
        const x = model.pos[i * 3];
        const y = model.pos[i * 3 + 1];
        const z = model.pos[i * 3 + 2];
        if (x >= b[0] - 30 && x <= b[1] + 30 && y >= b[2] - 30 && y <= b[3] + 30 && z >= b[4] - 30 && z <= b[5] + 30) n++;
      }
      expect(n, id).toBeGreaterThan(24);
    }
  });

  it('keeps everything indoors in the room, and the street outside the window', () => {
    for (let i = 0; i < model.verts; i++) {
      const [x, y, z] = [model.pos[i * 3], model.pos[i * 3 + 1], model.pos[i * 3 + 2]];
      const inside = x >= SHELL.a0 - 1 && x <= SHELL.a1 + 1 && y >= SHELL.floor - 1 && y <= SHELL.ceiling + 1 && z <= SHELL.w1 + 1;
      // (the kitchen behind the order window, the street behind the panes and the door's glass)
      const beyond = z > SHELL.w1 || z < SHELL.w0 || x > SHELL.a1 || x < SHELL.a0;
      if (!inside && !beyond) throw new Error(`a vertex at ${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)}`);
    }
  });

  it('makes the customer of parts that are each there', () => {
    const { model: person, figure } = buildPerson();
    sound(person);
    const parts = new Array<number>(PARTS).fill(0);
    for (let i = 0; i < person.verts; i++) parts[person.col[i * 4 + 3] >> 5]++;
    for (const [i, n] of parts.entries()) expect(n, `part ${i}`).toBeGreaterThan(20);
    console.log(`Table 7: ${person.triangles} triangles`);
    expect(person.triangles).toBeLessThan(20_000);
    // the figure first, whole, then the mug and the table: it fades by itself (seven.ts)
    const own = new Set<number>([PART.body, PART.head, PART.upperArm, PART.foreArm, PART.hand]);
    const partOf = (i: number): number => person.col[person.idx[i] * 4 + 3] >> 5;
    for (let i = 0; i < figure; i++) if (!own.has(partOf(i))) throw new Error(`index ${i} is of part ${partOf(i)}`);
    // (the shadow they cast on the table is laid there with the table's things)
    const after = new Set(Array.from({ length: person.indices - figure }, (_, i) => partOf(figure + i)));
    expect([PART.mug, PART.mugShade, PART.table].every((p) => after.has(p))).toBe(true);
    expect([PART.head, PART.upperArm, PART.foreArm, PART.hand].some((p) => after.has(p))).toBe(false);
  });

  it('draws all of the customer: at rest, lifting the mug, reaching out or leaning in, seen from anywhere on the donut, nothing is cut off at the edge of their picture', () => {
    // a renderer that draws nothing: what counts is where the picture's shader puts every corner (seven.ts, VERT)
    const blank = { getRenderTarget: () => null, setRenderTarget() {}, getClearColor() {}, getClearAlpha: () => 1, setClearColor() {}, clear() {}, render() {} };
    const seven = new TableSeven(blank as unknown as WebGLRenderer);
    const [figure, blur] = seven.drawsWith().map((m) => (m.material as RawShaderMaterial).uniforms);
    const { model: b } = buildPerson();
    const day = new DaylightClock();
    const customer = new CustomerClock();
    const poses: { lift: number; out: number; figure: number }[] = [];
    for (let t = 0; t <= SIP_LENGTH; t += SIP.up / 10) poses.push({ lift: sipLift(t), out: 0, figure: 1 });
    for (let k = 0.1; k < 1.01; k += 0.1) poses.push({ lift: 0, out: k, figure: 1 }, { lift: 0, out: 0, figure: 1 - k });
    let nearest = { room: Infinity, at: '' };
    for (let u = 0; u < 360; u += 30) {
      for (const v of [-50, 0, 50]) {
        const ring = R_MAJOR + (R_TUBE + 1.7) * Math.sin(v * DEG);
        const eye = new Vector3(ring * Math.cos(u * DEG), (R_TUBE + 1.7) * Math.cos(v * DEG), ring * Math.sin(u * DEG));
        const way = new Vector3(SEAT.dist * Math.cos(SEAT.az), 0, SEAT.dist * Math.sin(SEAT.az)).sub(eye).setY(0).normalize();
        for (const pose of poses) {
          seven.stale();
          seven.ready(eye, way, Object.assign(customer, pose), day);
          const from = figure.uEye.value as Vector3;
          const sheet = figure.uSheetN.value as Vector4;
          const to = figure.uSheetTo.value as Vector4;
          const soft = blur.uRadius.value as Vector2;
          const k = sheet.z - sheet.w;
          for (let i = 0; i < b.verts; i++) {
            const m = (figure.uPart.value as Matrix4[])[b.col[i * 4 + 3] >> 5].elements;
            const [x, y, z] = [b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]];
            const a = m[0] * x + m[4] * y + m[8] * z + m[12] - from.x;
            const h = m[1] * x + m[5] * y + m[9] * z + m[13] - from.y;
            const c = m[2] * x + m[6] * y + m[10] * z + m[14] - from.z;
            // (what sinks under the table's top as the figure leans is not drawn)
            if (h + from.y < SHELL.top) continue;
            const w = a * sheet.x + c * sheet.y;
            const s = from.z * sheet.x - from.x * sheet.y + ((c * sheet.x - a * sheet.y) * k) / w;
            const t = from.y + (h * k) / w;
            // the room left to the picture's edges, in the blur's own radius: as much as it spreads by
            const room = Math.min((1 - Math.abs(s * to.x + to.y)) / (2 * soft.x), (1 - Math.abs(t * to.z + to.w)) / (2 * soft.y));
            if (room < nearest.room) nearest = { room, at: `part ${b.col[i * 4 + 3] >> 5} at ${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)}, from ${u} degrees round and ${v} over, ${JSON.stringify(pose)}` };
          }
        }
      }
    }
    expect(seven.stats.drawn).toBe(12 * 3 * poses.length);
    console.log(`the customer's picture: ${nearest.room.toFixed(2)} of the blur's radius left at its edge at the least, ${nearest.at}`);
    expect(nearest.room, nearest.at).toBeGreaterThanOrEqual(1);
  });
});

describe('the light the room throws back', () => {
  const round = Array.from({ length: 24 }, (_, i): [number, number, number] => [Math.cos(i * 15 * DEG), 0, Math.sin(i * 15 * DEG)]);

  it('lights what stands upright: papers, signs and the sides of things get well over half of what lies flat, in every time of day', () => {
    // (before M7-20 they got 28 to 35 hundredths at the least and 36 to 46 on average, and paper read grey-green)
    for (const [i, l] of STAGE_LIGHT.entries()) {
      const up = lum(lightOn(l, [0, 1, 0]));
      const side = round.map((n) => lum(lightOn(l, n)) / up);
      const mean = side.reduce((a, b) => a + b, 0) / side.length;
      const under = lum(lightOn(l, [0, -1, 0])) / up;
      console.log(`${DAYLIGHT[i].id}: upright ${Math.min(...side).toFixed(2)} to ${Math.max(...side).toFixed(2)} of what lies flat, ${mean.toFixed(2)} on average; from below ${under.toFixed(2)}`);
      expect(Math.min(...side), DAYLIGHT[i].id).toBeGreaterThanOrEqual(0.48);
      expect(mean, DAYLIGHT[i].id).toBeGreaterThanOrEqual(0.56);
      // still a lit side and a shaded one: things keep their shape
      expect(Math.max(...side), DAYLIGHT[i].id).toBeLessThanOrEqual(0.9);
      expect(under, DAYLIGHT[i].id).toBeLessThanOrEqual(0.7);
    }
  });

  it('takes its colour from where it comes: the window\'s side cooler by day and at night, and all amber in the golden hour', () => {
    const toWindow: [number, number, number] = [Math.cos(WINDOW_AZ), 0, Math.sin(WINDOW_AZ)];
    const toLamps = toWorld([0, 0, -1]);
    const blue = (l: (typeof STAGE_LIGHT)[number], n: [number, number, number]): number => {
      const c = lightOn(l, n);
      return c[2] / c[0];
    };
    const at = (id: string): (typeof STAGE_LIGHT)[number] => STAGE_LIGHT[DAYLIGHT.findIndex((d) => d.id === id)];
    expect(blue(at('morning'), toWindow)).toBeGreaterThan(blue(at('morning'), toLamps) * 1.1);
    expect(blue(at('closing'), toWindow)).toBeGreaterThan(blue(at('closing'), toLamps) * 1.4);
    expect(blue(at('golden'), toWindow)).toBeLessThan(blue(at('morning'), toWindow) * 0.55);
  });

  it('is the same sum for any mix of lights the shaders are given: it follows an ease without a step', () => {
    const h = blankHarmonics();
    const was = new Float32Array(12);
    let most = 0;
    for (let k = 0; k <= 200; k++) {
      const [a, b] = [STAGE_LIGHT[2], STAGE_LIGHT[3]];
      const m = (x: readonly number[], y: readonly number[]): [number, number, number] => [0, 1, 2].map((i) => x[i] + ((y[i] - x[i]) * k) / 200) as [number, number, number];
      roomHarmonics({ ...a, key: m(a.key, b.key), fill: m(a.fill, b.fill), sky: m(a.sky, b.sky), window: m(a.window, b.window), room: m(a.room, b.room), neon: a.neon + ((b.neon - a.neon) * k) / 200 }, h);
      if (k > 0) for (let i = 0; i < 12; i++) most = Math.max(most, Math.abs(h.light[i] - was[i]));
      was.set(h.light);
    }
    expect(most).toBeLessThan(0.01);
    expect(lum(fallingOn(h, [0, 1, 0]))).toBeGreaterThan(0.1);
  });
});
