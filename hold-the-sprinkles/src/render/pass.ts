// The Pass: the home station on top of the donut. Ordinary diner equipment at human size: the sell chute, the Supply
// Locker, the ticket rail, the service bell, the Time Clock, the Lost & Found shelf, the jukebox, the plaque board
// and the house rules chalkboard (their models are in passprops.ts); plus the flag by the last sprinkle and the
// signs along the edge of the frosting.
//
// Each prop is modelled flat in its own frame (x = the way it faces, z = up) and
// then bent onto the torus with the same mapping the rules use for positions.

import { Frustum, Matrix4, Mesh, Vector4, type BufferGeometry, type IUniform, type Sphere } from 'three';
import { PASS_PROPS, type PassProp } from '../content/pass.ts';
import { DU, DV, GU, R_MAJOR, R_TUBE, V_MAX, ringAt, slotHash, slotU, slotV } from '../sim/geom.ts';
import { TAU } from '../sim/dmath.ts';
import type { World } from '../sim/worldgen.ts';
import { t } from '../i18n/index.ts';
import { MeshBuilder, ballRound, rect } from './build.ts';
import { CHERRY, CHROME, LAST_FLAG_PX, PROPS, WHITE, WOOD, addPlate, lockerLamp, newPassLive, plateCorners, type PassLive } from './passprops.ts';
import { paperNote, type SignAtlas } from './signs.ts';
import { makeSolidMaterial } from './solid.ts';

export * from './passprops.ts';

/** Bend a builder's flat model onto the donut around the anchor (u0, v0), turned to face `facing`. */
export function wrapOnto(b: MeshBuilder, u0: number, v0: number, facing: number): void {
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const ring = ringAt(v0);
  b.mapVertices((p, n, t) => {
    // the frame on the donut under this corner: along the ring, across it, and up (sim/geom.ts surfaceFrame)
    const u = u0 + (c * p[0] - s * p[1]) / ring;
    const v = v0 + (s * p[0] + c * p[1]) / R_TUBE;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const cv = Math.cos(v);
    const sv = Math.sin(v);
    const out = R_TUBE + p[2];
    const far = R_MAJOR + out * sv;
    p[0] = far * cu;
    p[1] = out * cv;
    p[2] = far * su;
    for (const w of [n, t]) {
      const x = c * w[0] - s * w[1];
      const y = s * w[0] + c * w[1];
      const z = w[2];
      w[0] = -su * x + cv * cu * y + sv * cu * z;
      w[1] = -sv * y + cv * z;
      w[2] = cu * x + cv * su * y + sv * su * z;
    }
  });
}

/** A part of the Pass's two meshes: the ball round it, and where its corners begin in the one and the other. */
export interface PassPart {
  ball: Sphere;
  solid: number;
  signs: number;
}

export interface PassModel {
  solid: BufferGeometry;
  signs: BufferGeometry;
  /** What stands where, in the order it is drawn in: a sign at the edge of the frosting, a prop, the flag (makePassMeshes). */
  parts: PassPart[];
  /** The Supply Locker's bulb, lit and unlit: the renderer shows one or the other. */
  lampOn: BufferGeometry;
  lampOff: BufferGeometry;
  /** Soft shadows under the props, for the frosting shader: cell x, cell y, radius, strength. */
  blobs: Vector4[];
}

const BLOB_RADIUS: Record<PassProp['id'], number> = { chute: 0.4, locker: 0.62, rail: 0.5, bell: 0.3, clock: 0.3, shelf: 0.6, jukebox: 0.62, plaques: 0.55, board: 0.45 };

export function cellCoords(u: number, v: number): [number, number] {
  let cx = u / DU;
  cx -= Math.floor(cx / GU) * GU;
  return [cx, (v + V_MAX) / DV];
}

export function buildPass(world: World, atlas: SignAtlas, live: PassLive = newPassLive()): PassModel {
  // everything there is, by where it comes in the round: one stretch of the list, from the first in the picture to the
  // last, is what gets drawn (makePassMeshes)
  const list: { turn: number; solid: MeshBuilder; signs: MeshBuilder }[] = [];
  edgeSigns(list, atlas);
  const lampOn = lockerLamp(true);
  const lampOff = lockerLamp(false);
  const blobs: Vector4[] = [];
  for (const prop of PASS_PROPS) {
    const b = new MeshBuilder();
    const sg = new MeshBuilder();
    PROPS[prop.id](b, sg, atlas, live);
    b.occlude(0.01, { floor: 0 });
    const u0 = prop.x / R_MAJOR;
    const v0 = prop.y / R_TUBE;
    wrapOnto(b, u0, v0, prop.facing);
    wrapOnto(sg, u0, v0, prop.facing);
    list.push({ turn: turnOf(prop.x, prop.y), solid: b, signs: sg });
    if (prop.id === 'locker') {
      wrapOnto(lampOn, u0, v0, prop.facing);
      wrapOnto(lampOff, u0, v0, prop.facing);
    }
    const [cx, cy] = cellCoords(u0, v0);
    // (the rail is two posts with air between them: only a hint of a shadow in the middle)
    blobs.push(new Vector4(cx, cy, BLOB_RADIUS[prop.id], prop.id === 'rail' ? 0.12 : 0.4));
  }

  // The flag by the last sprinkle: a toothpick and a paper note folded round it, a little waved.
  {
    const cell = world.lastCell;
    const h = slotHash(cell, world.lastSlot);
    const u = slotU(cell, world.lastSlot, h);
    const v = slotV(cell, world.lastSlot, h);
    const b = new MeshBuilder();
    const sg = new MeshBuilder();
    b.mat('wood', '#E8C89A').turn([[0, -0.04], [0.0068, 0.0], [0.0068, 0.385], [0.003, 0.42], [0, 0.424]], 8, { grain: 'along' });
    const r = atlas.add(LAST_FLAG_PX.w, LAST_FLAG_PX.h, paperNote(() => t('sign.last'), CHERRY));
    sg.mat('paper', '#FFFFFF').sheet(10, 1, (p, q) => [0.0078 + 0.016 * p * Math.sin(p * 5.2 + q * 0.5), p * 0.3, 0.25 + q * 0.15], { size: [0.3, 0.15], uv: (p, q) => [r.u0 + (r.u1 - r.u0) * p, r.v0 + (r.v1 - r.v0) * q] });
    // the fold round the stick
    b.mat('paper', '#F4F2EA').push().translate(0, 0, 0.25).turn([[0.0082, 0], [0.0082, 0.15]], 8, { from: Math.PI / 2, to: Math.PI * 2 }).pop();
    b.occlude(0.012, { floor: 0 });
    // Stand it just behind the sprinkle, facing the Pass.
    const du = -u > Math.PI ? -u + TAU : -u;
    const facing = Math.atan2(-v * R_TUBE, wrapSmall(du) * R_MAJOR);
    const back = 0.1;
    const au = u - (Math.cos(facing) * back) / ringAt(v);
    const av = v - (Math.sin(facing) * back) / R_TUBE;
    wrapOnto(b, au, av, facing);
    wrapOnto(sg, au, av, facing);
    list.push({ turn: turnOf(wrapSmall(u) * ringAt(v), v * R_TUBE), solid: b, signs: sg });
  }
  list.sort((a, b) => a.turn - b.turn);
  const parts: PassPart[] = [];
  let solid = 0;
  let signs = 0;
  for (const p of list) {
    parts.push({ ball: ballRound([p.solid.pos, p.signs.pos]), solid, signs });
    solid += p.solid.idx.length;
    signs += p.signs.idx.length;
  }
  return { solid: MeshBuilder.join(list.map((p) => p.solid)), signs: MeshBuilder.join(list.map((p) => p.signs)), parts, lampOn: lampOn.geometry(), lampOff: lampOff.geometry(), blobs };
}

/**
 * Where a thing at (x, y) at the Pass comes in the round of all the parts. The signs at the edges go by how far round
 * the donut they stand (-pi to pi, the Pass at 0); the things at the Pass come between the two nearest, in their order
 * round its middle, begun at the open side, where nothing stands.
 */
function turnOf(x: number, y: number): number {
  return Math.atan2(x, -y) * 1e-4;
}

/** Signs where the frosting ends, one about every 45 metres along both edges: few triangles each, since many are in the picture at once. */
function edgeSigns(list: { turn: number; solid: MeshBuilder; signs: MeshBuilder }[], atlas: SignAtlas): void {
  const r = addPlate(atlas, 'edge', WHITE, CHERRY);
  // one, upright in its own frame (facing +x), then a copy of it at every place
  const one = new MeshBuilder();
  // posts behind the board, so they do not cross the lettering
  one.mat('wood', WOOD);
  for (const y of [-0.42, 0.42]) one.push().translate(-0.052, y, 0).turn([[0.032, -0.05], [0.032, 1.5], [0, 1.54]], 5, { grain: 'along' }).pop();
  one.push().translate(0, 0, 1.2).face();
  const line = rect(1.12, 0.64, 0.035, 1);
  one.mat('enamel', CHERRY).plate(line, [[0.002, -0.02], [0.02, -0.02], [0.024, 0.006]], { open: 'front' });
  one.mat('chrome', CHROME).plate(line, [[0.024, 0.004], [0.016, 0.017], [-0.002, 0.012]], { open: 'both' });
  one.pop().occlude(0.03, { floor: 0 });
  const face = new MeshBuilder().mat('enamel', '#FFFFFF', 0.72).texQuad(...plateCorners(0.013, 1.2, 1.12, 0.64), r);
  for (const side of [1, -1]) {
    const v0 = side * (V_MAX - 0.55 / R_TUBE);
    const count = Math.round((TAU * ringAt(v0)) / 45);
    // facing back toward the crest: -v on the +v edge, +v on the -v edge; bent onto the donut once, then carried round it
    const facing = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    const [board, picture] = [one, face].map((b) => new MeshBuilder().append(b));
    wrapOnto(board, 0, v0, facing);
    wrapOnto(picture, 0, v0, facing);
    for (let i = 0; i < count; i++) {
      const u0 = ((i + 0.5) / count) * TAU;
      list.push({ turn: wrapSmall(u0), solid: new MeshBuilder().append(board).swing(u0), signs: new MeshBuilder().append(picture).swing(u0) });
    }
  }
}

function wrapSmall(a: number): number {
  return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a;
}

const _view = new Matrix4();
const _frustum = new Frustum();

export interface PassMeshes {
  all: Mesh[];
  /** The Supply Locker's bulb, lit and unlit (exactly one is visible). */
  lampOn: Mesh;
  lampOff: Mesh;
}

export function makePassMeshes(model: PassModel, shared: Record<string, IUniform>, atlas: SignAtlas, hdr: boolean): PassMeshes {
  const under = shared.uUnderPass;
  const material = makeSolidMaterial(shared, hdr, { under });
  const solid = new Mesh(model.solid, material);
  const signs = new Mesh(model.signs, makeSolidMaterial(shared, hdr, { map: atlas.texture, doubleSide: true, under }));
  const lampOn = new Mesh(model.lampOn, material);
  const lampOff = new Mesh(model.lampOff, material);
  lampOn.visible = false;
  // What is out of the picture costs nothing. Each stays one mesh (and one draw call), so just before it is drawn it is
  // cut down to one stretch of its corners: from the first part in the picture to the last. The parts lie in the order
  // they come in round the middle of the Pass and round the donut, so from most places little else is in between.
  for (const [m, from] of [[solid, 'solid'], [signs, 'signs']] as const) {
    const { parts } = model;
    const all = (m.geometry.index ?? m.geometry.getAttribute('position')).count;
    m.onBeforeRender = (_gl, _scene, camera) => {
      _frustum.setFromProjectionMatrix(_view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let first = 0;
      let last = parts.length - 1;
      while (first <= last && !_frustum.intersectsSphere(parts[first].ball)) first++;
      while (last > first && !_frustum.intersectsSphere(parts[last].ball)) last--;
      const { drawRange } = m.geometry;
      drawRange.start = first < parts.length ? parts[first][from] : 0;
      drawRange.count = first <= last ? (last + 1 < parts.length ? parts[last + 1][from] : all) - drawRange.start : 0;
    };
  }
  const all = [solid, signs, lampOn, lampOff];
  for (const m of all) {
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.renderOrder = 3;
  }
  return { all, lampOn, lampOff };
}
