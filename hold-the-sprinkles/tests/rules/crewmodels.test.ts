// The models of job M7-23: the Glazier and its driver, the busbots, the inlets with their tubes, the fan posts, the
// colony and its ants, the flag, the flies, the housefly, the giant's mug and hands, the party at the Pass and the
// plates on the plaque board (src/render/glaziermodel.ts, staffmodel.ts, crewmodel.ts, momentmodel.ts, handmodel.ts,
// partymodel.ts). What each may cost in triangles; that each is sound (whole numbers, normals and ways of the grain of
// length one, one kind of surface to a triangle); that the driver has a face; that the giant's hands show no facet at
// the nearest they come; that a model is made when its turn comes and once (making.ts); and that the plaque board
// shows the plates that are held without making any anew. Geometry only: no WebGL.

import { BufferGeometry, type Mesh, type RawShaderMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { CATALOG } from '../../src/content/catalog.ts';
import { PLATE_HAND } from '../../src/content/ending.ts';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ANTS_FINE, ANTS_PLAIN } from '../../src/render/ants.ts';
import { MeshBuilder, linearRgb, type Pt } from '../../src/render/build.ts';
import * as crew from '../../src/render/crewmodel.ts';
import { handScale } from '../../src/render/ending.ts';
import { PLATE_R, PLATE_Y } from '../../src/render/backdrop.ts';
import * as glazier from '../../src/render/glaziermodel.ts';
import { mugHand, plateHand } from '../../src/render/handmodel.ts';
import { Making, whole, type Pieces } from '../../src/render/making.ts';
import * as moments from '../../src/render/momentmodel.ts';
import { Plates } from '../../src/render/party.ts';
import * as party from '../../src/render/partymodel.ts';
import { verticalFov } from '../../src/render/renderer.ts';
import { driverModel, wheelModel } from '../../src/render/staffmodel.ts';
import { KINDS } from '../../src/render/surface.ts';
import { NEAR_EYE, PART, SWARM_CAP } from '../../src/render/swarm.ts';
import * as zipride from '../../src/render/zipride.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';

const FULL_DECK = Math.max(...(CATALOG.find((c) => c.stat === 'deckWidth')!.values ?? []));
const FULL_BOT = Math.max(...(CATALOG.find((c) => c.stat === 'botWidth')!.values ?? []));

const plate = (): MeshBuilder => whole(plateHand(PLATE_HAND.sleeveEnd.map((c) => c / PLATE_HAND.scale)));
const mug = (): MeshBuilder => whole(moments.mugModel());

/** Every model of the job, how many triangles it may have, and what makes it. */
const MODELS: readonly (readonly [name: string, most: number, model: () => MeshBuilder])[] = [
  ['the Glazier, its body', 11_500, glazier.bodyModel],
  ['the Glazier, its glass', 100, glazier.glassModel],
  ['the Glazier, the candy in it', 2_600, () => glazier.candyModel().b],
  ['the Glazier, the heap on the candy', 1_200, glazier.heapModel],
  ['the Glazier, its deck', 1_800, () => glazier.deckModel(STAT_DEFAULTS.deckWidth)],
  ['the Glazier, its widest deck', 2_250, () => glazier.deckModel(FULL_DECK)],
  ['the Glazier, its brush', 800, () => glazier.brushModel(FULL_DECK)],
  ['the Glazier, its lamps', 450, () => glazier.lampModel(FULL_DECK).b],
  ['the driver with the wheel', 6_900, () => driverModel(true)],
  ['the steering wheel by itself', 1_700, () => wheelModel()],
  ['a busbot close by', 4_500, () => crew.botModel(STAT_DEFAULTS.botWidth)],
  ['a busbot close by, at its widest', 4_500, () => crew.botModel(FULL_BOT)],
  ["a busbot's brush", 750, () => crew.botBrush(FULL_BOT)],
  ['a busbot farther off', 1_450, () => crew.botModel(STAT_DEFAULTS.botWidth, false)],
  ['a busbot farther off, at its widest', 1_650, () => crew.botModel(FULL_BOT, false)],
  ['an inlet close by', 2_900, () => crew.inletModel()],
  ['an inlet farther off', 800, () => crew.inletModel(false)],
  ["an inlet's candy", 900, crew.streamModel],
  ["an inlet's tube", 60, crew.tubeGlass],
  ['a fan post close by', 3_350, () => crew.postModel()],
  ['a fan post farther off', 900, () => crew.postModel(false)],
  ["a fan post's candy", 1_100, crew.whirlModel],
  ["a fan post's dome", 650, crew.domeGlass],
  ['a colony close by', 1_650, () => crew.colonyModel()],
  ['a colony farther off', 600, () => crew.colonyModel(false)],
  ["the flies' flag", 1_500, crew.flagModel],
  ["the zipline's tower", 1_400, () => crew.towerModel(3.2)],
  ["the zipline's trolley and its strap", 1_900, zipride.trolleyModel],
  ["a wheel of the zipline's trolley", 700, zipride.wheelModel],
  ["the stretch of the zipline's cable near the rider", 7_800, zipride.cableModel],
  ['an ant close by', 260, () => crew.antModel(true).b],
  ['an ant farther off', 50, () => crew.antModel(false).b],
  ['a trained fly', 320, crew.flyModel],
  ['the housefly', 3_200, moments.flyBody],
  ['its front legs', 300, moments.flyFrontLegs],
  ['its wings', 600, moments.flyWings],
  ['its wings in flight', 260, moments.wingBlur],
  ['a drop of coffee', 700, moments.dropModel],
  ['the crown it throws up', 1_500, moments.crownModel],
  ['a droplet', 150, moments.dropletModel],
  ['the mug and the hand that lifts it', 32_000, mug],
  ['the hand that takes the plate', 34_000, plate],
  ['the plates of the plaque board', 8_500, () => party.platesModel().b],
  ['the gantry', 1_650, party.gantry],
  ['the bunting', 3_700, party.bunting],
  ['the balloons', 7_000, party.balloons],
  ['the string lights', 3_000, party.stringLights],
  ['the banner', 900, party.bannerFront],
  ["the banner's back", 2_100, party.bannerBack],
  ["the banner's ropes", 1_500, party.bannerRopes],
  ['the cake', 5_700, party.cake],
  ['the new records', 1_250, party.records],
  ["the mirror ball's chain", 1_300, party.ballChain],
  ['the mirror ball', 1_200, party.mirrorBall],
];
const made = new Map<string, MeshBuilder>();
const model = (name: string): MeshBuilder => {
  let b = made.get(name);
  if (!b) made.set(name, (b = MODELS.find(([n]) => n === name)![2]()));
  return b;
};
const triangles = (name: string): number => model(name).idx.length / 3;

describe('the candy in the tubes and the domes', () => {
  it("takes a topping's own colours, all of its pieces and nothing else, and can take another's after", () => {
    for (const model of [crew.streamModel, crew.whirlModel]) {
      const geo = model().geometry();
      const col = geo.getAttribute('color');
      const made = Float32Array.from(col.array);
      const corners = crew.candyCorners(geo);
      const share = corners.reduce((n, c) => n + (c >= 0 ? 1 : 0), 0) / corners.length;
      expect(share).toBeGreaterThan(0.8);
      for (const topping of [3, 7]) {
        crew.dressCandy(geo, corners, topping);
        const of = TOPPINGS[topping].variants.map((v) => linearRgb(v.color));
        const seen = new Set<number>();
        for (let i = 0; i < corners.length; i++) {
          const c = [col.getX(i), col.getY(i), col.getZ(i)];
          if (corners[i] < 0) expect(c).toEqual([made[i * 4], made[i * 4 + 1], made[i * 4 + 2]]);
          else {
            const k = of.findIndex((o) => Math.abs(o[0] - c[0]) + Math.abs(o[1] - c[1]) + Math.abs(o[2] - c[2]) < 1e-5);
            expect(k).toBeGreaterThanOrEqual(0);
            seen.add(k);
          }
          expect(col.getW(i)).toBe(made[i * 4 + 3]);
        }
        expect(seen.size).toBe(Math.min(8, of.length));
      }
    }
  });
});

describe('what the machines, the crew, the moments and the party cost', () => {
  it('keeps each model to its triangles', () => {
    for (const [name, most] of MODELS) {
      expect(triangles(name), name).toBeLessThanOrEqual(most);
      expect(triangles(name), `${name}: there is something of it`).toBeGreaterThan(8);
    }
  });

  it('keeps the Glazier with its driver, a full hopper and everything on it, to 25,000, at every width of the deck', () => {
    for (const width of [STAT_DEFAULTS.deckWidth, FULL_DECK]) {
      const parts = ['the Glazier, its body', 'the Glazier, its glass', 'the Glazier, the candy in it', 'the Glazier, the heap on the candy', 'the driver with the wheel'];
      const wide = glazier.deckModel(width).idx.length + glazier.brushModel(width).idx.length + glazier.lampModel(width).b.idx.length;
      expect(parts.reduce((n, p) => n + triangles(p), wide / 3), `${width} m`).toBeLessThanOrEqual(25_000);
    }
  });

  it('keeps the whole crew at its fullest, all of it round the player, to 90,000', () => {
    // eight busbots, seventeen inlets and posts, eight colonies, every ant there may be a model of, the flag and every fly
    const bots = triangles('a busbot close by, at its widest') + triangles("a busbot's brush") + 7 * triangles('a busbot farther off, at its widest');
    const inlets = triangles('an inlet close by') + triangles("an inlet's candy") + triangles("an inlet's tube") + 8 * triangles('an inlet farther off');
    const posts = triangles('a fan post close by') + triangles("a fan post's candy") + triangles("a fan post's dome") + 7 * triangles('a fan post farther off');
    const ants = triangles('a colony close by') + 7 * triangles('a colony farther off') + ANTS_FINE * triangles('an ant close by') + ANTS_PLAIN * triangles('an ant farther off');
    const flies = triangles("the flies' flag") + SWARM_CAP * triangles('a trained fly');
    expect(bots + inlets + posts + ants + flies).toBeLessThanOrEqual(90_000);
  });
});

describe('how they are made', () => {
  it('gives every corner a place, a normal of length one and a way of the grain of length one', () => {
    for (const [name] of MODELS) {
      const b = model(name);
      expect(b.pos.every(Number.isFinite), `${name}: where its corners are`).toBe(true);
      for (const [what, list, size] of [['normals', b.nor, 3], ['ways of the grain', b.tan, 4]] as const) {
        let worst = 0;
        for (let i = 0; i < list.length; i += size) worst = Math.max(worst, Math.abs(Math.hypot(list[i], list[i + 1], list[i + 2]) - 1));
        // (NaN is no less than anything)
        expect(worst < 1e-3, `${name}: its ${what}, off by ${worst}`).toBe(true);
      }
    }
  });

  it('has no triangle whose corners look opposite ways: somewhere between them there would be no way at all to look', () => {
    for (const [name] of MODELS) {
      const { idx, nor } = model(name);
      let worst = 1;
      for (let i = 0; i < idx.length; i++) {
        const p = idx[i] * 3;
        const q = idx[i % 3 === 2 ? i - 2 : i + 1] * 3;
        worst = Math.min(worst, nor[p] * nor[q] + nor[p + 1] * nor[q + 1] + nor[p + 2] * nor[q + 2]);
      }
      expect(worst, name).toBeGreaterThan(-0.95);
    }
  });

  it('draws no part in further than its corners are round: past that their points cross and stick out at its sides', () => {
    const plate = MeshBuilder.prototype.plate;
    let name = '';
    const crossed = new Set<string>();
    let seen = 0;
    MeshBuilder.prototype.plate = function (outline, prof, o) {
      const at = (k: number, out: number): Pt => {
        const p: Pt = { x: 0, y: 0, nx: 0, ny: 0, s: 0, e: 0, o: 1 };
        outline.at(k, out, p);
        return p;
      };
      for (const p of prof) {
        const out = Array.isArray(p) ? (p[0] as number) : (p as Pt).x;
        seen++;
        for (let k = 0; k + 1 < outline.n; k++) {
          // each side of it runs the way it does undrawn, or has shrunk to a point
          const [a, b, c, d] = [at(k, 0), at(k + 1, 0), at(k, out), at(k + 1, out)];
          const [x, y] = [b.x - a.x, b.y - a.y];
          if ((d.x - c.x) * x + (d.y - c.y) * y < -1e-6 * Math.hypot(x, y)) crossed.add(`${name}: ${out.toFixed(3)} from the outline`);
        }
      }
      return plate.call(this, outline, prof, o);
    };
    try {
      for (const [n, , make] of MODELS) {
        name = n;
        make();
      }
    } finally {
      MeshBuilder.prototype.plate = plate;
    }
    expect(seen).toBeGreaterThan(200);
    expect([...crossed]).toEqual([]);
  });

  it('makes every triangle of one kind of surface', () => {
    const seen = new Set<number>();
    for (const [name] of MODELS) {
      const b = model(name);
      let mixed = 0;
      for (let i = 0; i < b.idx.length; i += 3) {
        const [p, q, r] = [0, 1, 2].map((c) => b.surf[b.idx[i + c] * 4 + 2]);
        if (p !== q || q !== r) mixed++;
        seen.add(p);
      }
      expect(mixed, name).toBe(0);
    }
    for (const k of seen) expect(Number.isInteger(k) && k >= 0 && k < KINDS, String(k)).toBe(true);
    expect(seen.size).toBeGreaterThan(10);
  });

  it('makes the same model every time', () => {
    for (const name of ['the Glazier, the candy in it', 'the bunting', 'the mirror ball', 'a colony close by', 'the hand that takes the plate']) {
      const again = MODELS.find(([n]) => n === name)![2]();
      expect(again.pos, name).toEqual(model(name).pos);
      expect(again.idx, name).toEqual(model(name).idx);
    }
  });
});

/** What one sees of a model looking along -x at (y, z): the nearest triangle's colour (linear), or null. */
function seenAt(b: MeshBuilder, y: number, z: number): [number, number, number] | null {
  let near = -Infinity;
  let col: [number, number, number] | null = null;
  for (let i = 0; i < b.idx.length; i += 3) {
    const [p, q, r] = [b.idx[i], b.idx[i + 1], b.idx[i + 2]];
    const [ay, az, by, bz, cy, cz] = [b.pos[p * 3 + 1], b.pos[p * 3 + 2], b.pos[q * 3 + 1], b.pos[q * 3 + 2], b.pos[r * 3 + 1], b.pos[r * 3 + 2]];
    // its front looks this way when it turns anticlockwise in (y, z)
    const area = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    if (area <= 1e-14) continue;
    const u = ((by - y) * (cz - z) - (bz - z) * (cy - y)) / area;
    const v = ((cy - y) * (az - z) - (cz - z) * (ay - y)) / area;
    const w = 1 - u - v;
    if (u < 0 || v < 0 || w < 0) continue;
    const x = u * b.pos[p * 3] + v * b.pos[q * 3] + w * b.pos[r * 3];
    if (x <= near) continue;
    near = x;
    col = [b.col[p * 4], b.col[p * 4 + 1], b.col[p * 4 + 2]];
  }
  return col;
}

describe('the driver', () => {
  it('has a face: two eyes, a mouth under them, and skin round them', () => {
    const b = driverModel(false);
    /** The middle of the head, metres (render/staffmodel.ts HEAD). */
    const Z = 1.512;
    const light = (c: readonly number[]): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const skin = seenAt(b, 0.045, Z - 0.02)!;
    expect(skin[0], 'warm').toBeGreaterThan(skin[2] * 1.5);
    // the eyes are where eyes are, dark, one on either side, as far out and as high as each other
    const eyes: number[][] = [];
    for (const side of [-1, 1]) {
      let [n, ym, zm] = [0, 0, 0];
      for (let y = 0.02; y <= 0.08; y += 0.003) {
        for (let z = Z - 0.03; z <= Z + 0.035; z += 0.003) {
          const c = seenAt(b, y * side, z);
          if (!c || light(c) > light(skin) * 0.25) continue;
          n++;
          ym += y;
          zm += z;
        }
      }
      expect(n, 'an eye').toBeGreaterThan(15);
      eyes.push([ym / n, zm / n]);
    }
    expect(Math.abs(eyes[0][0] - eyes[1][0])).toBeLessThan(0.003);
    expect(Math.abs(eyes[0][1] - eyes[1][1])).toBeLessThan(0.003);
    // ... and the mouth across the middle, under the nose: no skin there
    let mouth = 0;
    for (let z = Z - 0.1; z <= Z - 0.05; z += 0.002) {
      const c = seenAt(b, 0, z);
      if (c && light(c) < light(skin) * 0.7) mouth++;
    }
    expect(mouth, 'a mouth').toBeGreaterThan(1);
  });
});

/**
 * The triangles of a hand's own skin seen from `eye` (in its own frame, `lines` pixels to a metre a metre off): how far
 * each stands off the round it is cut from, in pixels, largest first. (The light on it is the round's: every corner has
 * the skin's own slope.) Where the skin folds in, between two fingers, an edge is what one sees of a hand.
 */
function facets(b: MeshBuilder, eye: readonly number[], lines: number): number[] {
  // the skin is made first: what comes after it, from the first nail on, is laid on it (handmodel.ts)
  let first = 0;
  while (b.col[first * 4 + 3] === -0.25) first++;
  expect(first, 'corners of the skin').toBeGreaterThan(4000);
  const off: number[] = [];
  for (let i = 0; i < b.idx.length; i += 3) {
    const t = [b.idx[i], b.idx[i + 1], b.idx[i + 2]];
    if (!t.every((c) => c < first)) continue;
    let most = 0;
    for (const [c, k] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      const way = [0, 1, 2].map((a) => b.pos[k * 3 + a] - b.pos[c * 3 + a]);
      const bend = [0, 1, 2].map((a) => b.nor[k * 3 + a] - b.nor[c * 3 + a]);
      if (way[0] * bend[0] + way[1] * bend[1] + way[2] * bend[2] < 0) continue;
      const far = Math.hypot(b.pos[c * 3] - eye[0], b.pos[c * 3 + 1] - eye[1], b.pos[c * 3 + 2] - eye[2]);
      // a chord under an arc that turns by an angle stands off it by an eighth of their product
      const angle = 2 * Math.asin(Math.min(1, Math.hypot(bend[0], bend[1], bend[2]) / 2));
      most = Math.max(most, (Math.hypot(way[0], way[1], way[2]) * angle * lines) / far / 8);
    }
    off.push(most);
  }
  return off.sort((x, y) => y - x);
}

describe("the giant's hands", () => {
  // a view of 1080 lines at the default field of view
  const LINES = 1080 / (2 * Math.tan((verticalFov(80, 16 / 9) * Math.PI) / 360));
  const few = (off: readonly number[], what: string): void => {
    expect(off[off.length >> 1], `${what}: half of its triangles`).toBeLessThanOrEqual(1);
    expect(off[Math.floor(off.length / 100)], `${what}: all but one in a hundred`).toBeLessThanOrEqual(4);
  };

  it('shows no facet of the hand that takes the plate, at the nearest it comes in the ending', () => {
    const b = model('the hand that takes the plate');
    // from the bell on the Pass: the rim straight out, which is nearest, and the one across the hole
    for (const dist of [PLATE_R - R_MAJOR, R_MAJOR + PLATE_R]) {
      const k = handScale(dist);
      few(facets(b, [-dist / k, (R_TUBE + 1.62 - PLATE_Y) / k, 0], LINES), `${dist.toFixed(0)} m off`);
    }
  });

  it('shows none of the hand on the mug, from the glaze it hangs over', () => {
    const b = whole(mugHand(59.5, [30, 209.5, 8]));
    // the near rim hangs DROP_FROM over the spot; the player stands on this side of it, a little below the rim
    few(facets(b, [moments.MUG_R + 12, 0, moments.MUG_H - 16], LINES), 'under the rim');
  });

  it('has nails, a sleeve with its cuff, and a button', () => {
    for (const name of ['the hand that takes the plate', 'the mug and the hand that lifts it']) {
      const b = model(name);
      const kinds = new Set<number>();
      let nail = 0;
      for (let c = 0; c < b.pos.length / 3; c++) {
        if (b.col[c * 4 + 3] < -0.5) nail++;
        else if (b.col[c * 4 + 3] >= 0) kinds.add(b.surf[c * 4 + 2]);
      }
      expect(nail, `${name}: a nail`).toBeGreaterThan(100);
      expect(kinds.size, `${name}: cloth, and the button on it`).toBeGreaterThan(1);
    }
  });
});

describe('the trained flies', () => {
  it('part round the line of sight by more than the reticle, and are not there close to the eye', () => {
    // the hole of the reticle: 5.5 px of 800 lines (tests/rules/staff.test.ts)
    for (const fov of [60, 80, 110]) {
      const perMetre = 1 / (2 * Math.tan((verticalFov(fov, 1.6) * Math.PI) / 360));
      for (const deep of [NEAR_EYE[1], 2, 3, 4, 5]) {
        const clear = (PART * deep - crew.FLY_LONG / 2) * (perMetre / deep);
        expect(clear, `fov ${fov}, ${deep} m`).toBeGreaterThan(5.5 / 800);
      }
    }
    expect(NEAR_EYE[0]).toBeGreaterThan(0.5);
  });
});

describe('models made when their turn comes', () => {
  const box = (): MeshBuilder => new MeshBuilder().ball(0, 0, 0, 1, 6, 4);
  function* slow(): Pieces {
    yield;
    yield;
    return box();
  }

  it('makes one a frame behind the title, what is on screen first, and a great one a piece at a time', () => {
    const making = new Making();
    const [a, b, c] = [making.geo(box), making.geo(slow), making.geo(box)];
    expect([a, b, c].map((g) => g.index !== null)).toEqual([false, false, false]);
    making.need(c);
    making.step();
    expect([a, b, c].map((g) => g.index !== null)).toEqual([false, false, true]);
    making.step();
    expect(a.index).not.toBeNull();
    making.step();
    making.step();
    expect(b.index, 'two pieces of three').toBeNull();
    making.step();
    expect(b.index).not.toBeNull();
    expect(b.boundingSphere, 'it can be looked for where it is').not.toBeNull();
    making.step();
  });

  it('makes at once what play shows before its turn, and forgets what is dropped', () => {
    const making = new Making();
    const [a, b, c] = [making.geo(box), making.geo(slow), making.geo(box)];
    making.begin();
    making.need(b);
    expect([a, b, c].map((g) => g.index !== null)).toEqual([false, true, false]);
    making.drop(a);
    making.step();
    expect([a, c].map((g) => g.index !== null)).toEqual([false, true]);
  });
});

describe('the plates on the plaque board', () => {
  it('shows those that are held and no other, from plates made once', () => {
    let laid = 0;
    const plates = new Plates({} as RawShaderMaterial, new Making(true), (b) => {
      laid++;
      return b;
    });
    const { ends } = party.platesModel();
    expect(ends.length).toBe(ACHIEVEMENTS.length);
    const mesh: Mesh = plates.mesh;
    const geo = mesh.geometry as BufferGeometry;
    const shown = (held: readonly boolean[]): number[] => {
      plates.show(held);
      expect(mesh.geometry, 'the same plates').toBe(geo);
      // the middles of the triangles drawn, by the place on the board they lie in
      const pos = geo.getAttribute('position');
      const cells = new Set<number>();
      const cell = (y: number, z: number): number => Math.round(y / 0.177 + 3) + 7 * Math.round(-(z - 1.3) / 0.172 + (Math.ceil(ACHIEVEMENTS.length / 7) - 1) / 2);
      if (mesh.visible) {
        for (let i = 0; i < geo.drawRange.count; i += 3) {
          const [p, q, r] = [0, 1, 2].map((k) => geo.index!.getX(i + k));
          cells.add(cell((pos.getY(p) + pos.getY(q) + pos.getY(r)) / 3, (pos.getZ(p) + pos.getZ(q) + pos.getZ(r)) / 3));
        }
      }
      return [...cells].sort((x, y) => x - y);
    };
    const none = ACHIEVEMENTS.map(() => false);
    expect(shown(none)).toEqual([]);
    for (const some of [[0], [3, 4, 17], [ACHIEVEMENTS.length - 1], ACHIEVEMENTS.map((_, i) => i), [2]]) {
      const held = none.slice();
      for (const i of some) held[i] = true;
      expect(shown(held)).toEqual(some);
      let n = 0;
      for (const i of some) n += ends[i] - (i > 0 ? ends[i - 1] : 0);
      expect(geo.drawRange.count).toBe(n * 3);
    }
    expect(laid, 'made once').toBe(1);
  });
});
