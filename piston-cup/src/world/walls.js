// Outer wall (concrete on the straights, SAFER barrier in the turns) with sponsor panels, catch fence (posts,
// cables, chain-link with inward overhang), pit wall with attenuators, inner (infield) wall.
import * as THREE from 'three';
import { sweep, fixWinding } from './sweep.js';
import { merge, colorArr, mat } from './util.js';
import { buildSignAtlas } from './signs.js';

export function buildWalls(ctx) {
  const { track, mats, scene, Q } = ctx;
  const L = track.length, def = track.def;
  const on = track.outerN;
  const wallH = def.wallHeight;
  const base = (s) => track.heightAt(s, on);
  const turnF = (s) => Math.min(1, Math.abs(track.sample(s).curv) * def.turnRadius);
  const atlas = buildSignAtlas();
  ctx.signs = atlas;
  ctx.disposables.push(atlas.texture);

  // ---- SAFER zones: where turn factor > 0.15 (+ margins)
  const zones = [];
  {
    let inZ = false, start = 0;
    const st = 4;
    for (let s = 0; s <= L; s += st) {
      const z = turnF(s) > 0.12;
      if (z && !inZ) { start = s; inZ = true; }
      if (!z && inZ) { zones.push([start - 60, s + 60]); inZ = false; }
    }
    if (inZ) zones.push([start - 60, L + 60]);
  }
  const inSafer = (s) => zones.some(([a, b]) => (s >= a && s <= b) || (s + L >= a && s + L <= b));
  ctx.saferZones = zones;

  const white = colorArr('#e9e7e1'), conc = colorArr('#b9b6ae'), steel = colorArr('#e4e4e0'), dark = colorArr('#3a3c3e');
  const geos = [];
  // Build the wall in pieces (alternating plain/SAFER) so profiles can differ
  const pieces = [];
  {
    const st = 4;
    let cur = inSafer(0), start = 0;
    for (let s = st; s <= L + 1e-6; s += st) {
      const z = inSafer(Math.min(s, L - 1e-3));
      if (z !== cur || s >= L - 1e-6) { pieces.push([start, Math.min(s, L), cur]); start = s; cur = z; }
    }
  }
  const wallChunks = []; // separate meshes per ~400 m for culling
  for (const [a, b, safer] of pieces) {
    if (b - a < 0.5) continue;
    let g;
    if (!safer) {
      g = sweep(track, {
        s0: a, s1: b, step: 3, n0: on, baseY: base, uScale: 0.25, vScale: 0.25,
        profile: [[0, -0.4], [0, wallH - 0.05], [-0.05, wallH], [-0.55, wallH], [-0.6, wallH - 0.05], [-0.6, -6]],
        segColor: (j) => (j <= 1 ? white : conc),
      });
    } else {
      // SAFER: steel tube face (white), foam gap, concrete wall behind, slightly higher
      g = sweep(track, {
        s0: a, s1: b, step: 3, n0: on, baseY: base, uScale: 0.25, vScale: 0.25,
        profile: [[0, -0.4], [0, 0.08], [-0.03, 0.12], [0, 0.16], [0, 0.42], [-0.03, 0.46], [0, 0.5], [0, 0.76], [-0.03, 0.8], [0, 0.84], [0, 1.12], [-0.06, 1.16], [-0.5, 1.16], [-0.5, wallH + 0.12], [-1.05, wallH + 0.12], [-1.1, wallH + 0.05], [-1.1, -6]],
        segColor: (j) => (j <= 11 ? steel : j <= 13 ? white : conc),
      });
    }
    geos.push(g);
  }
  const wallMat = mats.concrete;
  const wallGeo = merge(geos);
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.name = 'outer-wall'; wall.castShadow = true; wall.receiveShadow = true;
  scene.add(wall);

  // ---- sponsor panels on the wall face (atlas), 10 m x 1.0 m, small gaps; access gates every ~quarter lap
  {
    const pos = [], uv = [], nor = [];
    const panel = 10.4, gap = 0.6;
    let k = 0;
    const cells = atlas.cells;
    const gates = [L * 0.12, L * 0.37, L * 0.62, L * 0.87];
    for (let s = 2; s + panel < L - 2; s += panel + gap, k++) {
      if (gates.some((gs) => Math.abs(gs - s) < 14)) continue;
      const safer = inSafer(s + panel / 2);
      const y0 = safer ? 0.17 : 0.12, y1 = safer ? 1.08 : 1.12;
      const cell = cells[(k * 7 + (k >> 3)) % cells.length];
      const sub = 4;
      for (let i = 0; i < sub; i++) {
        const sa = s + (panel * i) / sub, sb = s + (panel * (i + 1)) / sub;
        const A = track.sample(sa), B = track.sample(sb);
        const ya = base(sa), yb = base(sb);
        const na = on + 0.012;
        // text must read left->right for a driver looking at the wall on his right: u decreases with s
        const ua = cell.u1 - ((cell.u1 - cell.u0) * i) / sub, ub = cell.u1 - ((cell.u1 - cell.u0) * (i + 1)) / sub;
        const p = (c, y, yy) => [c.x + c.lx * na, y + yy, c.z + c.lz * na];
        const a0 = p(A, ya, y0), a1 = p(A, ya, y1), b0 = p(B, yb, y0), b1 = p(B, yb, y1);
        // face towards +n (track side)
        const tri = [[a0, ua, cell.v0, A], [b0, ub, cell.v0, B], [a1, ua, cell.v1, A], [a1, ua, cell.v1, A], [b0, ub, cell.v0, B], [b1, ub, cell.v1, B]];
        for (const [pp, u, v, c] of tri) { pos.push(...pp); uv.push(u, v); nor.push(c.lx, 0, c.lz); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    fixWinding(g);
    const m = mats.lit(new THREE.MeshStandardMaterial({ name: 'wall-ads', map: atlas.texture, roughness: 0.5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), null, 'wall-ads');
    const mesh = new THREE.Mesh(g, m);
    mesh.name = 'wall-ads'; mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // ---- catch fence: posts (instanced), cables, chain-link (blended) with overhang
  const fenceN = on - 0.3, fenceH = 4.6, over = 1.1; // vertical height above the wall top, overhang inwards
  const topAt = (s) => base(s) + (inSafer(s) ? wallH + 0.12 : wallH);
  {
    const postGeo = merge([
      new THREE.CylinderGeometry(0.065, 0.075, fenceH, 5, 1, true).translate(0, fenceH / 2, 0),
      new THREE.CylinderGeometry(0.055, 0.055, over * 1.25, 4, 1, true).translate(0, over * 0.62, 0).rotateX(0).applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.85)).translate(0, fenceH - 0.05, 0),
    ].map((g) => { g.deleteAttribute('uv'); return g; }));
    // post local: +X = towards the track (left/infield). Rotation about Z by -0.85 tilts +Y towards +X.
    const spacing = 3.8;
    const count = Math.floor(L / spacing);
    const postMat = mats.lit(new THREE.MeshStandardMaterial({ name: 'fence-post', color: 0x8a8d90, roughness: 0.45, metalness: 0.7 }), null, 'fence-post');
    const im = new THREE.InstancedMesh(postGeo, postMat, count);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < count; i++) {
      const s = i * spacing;
      const c = track.sample(s);
      v.set(c.x + c.lx * fenceN, topAt(s), c.z + c.lz * fenceN);
      // local X -> track left (lx,lz): yaw = theta (local +Z forward, +X left)
      e.set(0, c.theta, 0, 'YXZ'); q.setFromEuler(e);
      im.setMatrixAt(i, m4.compose(v, q, sc));
    }
    im.castShadow = true; im.receiveShadow = false; im.name = 'fence-posts';
    im.computeBoundingSphere();
    scene.add(im);

    // cables (3 + top) as thin vertical ribbons
    const cg = [];
    for (const h of [1.3, 2.5, 3.7]) cg.push(sweep(track, { s0: 0, s1: L, step: 6, n0: fenceN + 0.06, baseY: topAt, profile: [[0, h - 0.012], [0, h + 0.012]], color: dark }));
    cg.push(sweep(track, { s0: 0, s1: L, step: 6, n0: fenceN, baseY: topAt, profile: [[over * 0.95, fenceH + over * 0.55 - 0.02], [over * 0.95, fenceH + over * 0.55 + 0.02]], color: dark }));
    const cables = new THREE.Mesh(merge(cg), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }));
    mats.lit(cables.material, null, 'cables-ds');
    cables.castShadow = true; cables.name = 'fence-cables';
    scene.add(cables);

    // chain-link surface: vertical part + overhang. uv: u = s / 0.5 m, v = height / 0.5 m
    const fg = sweep(track, {
      s0: 0, s1: L, step: 4, n0: fenceN, baseY: topAt, uScale: 2, vScale: 2,
      profile: [[0, 0.05], [0, fenceH], [over, fenceH + over * 0.62]],
      color: [1, 1, 1],
    });
    const fmat = new THREE.MeshStandardMaterial({
      name: 'chain-link', map: mats.T.fence, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      roughness: 0.5, metalness: 0.6, alphaTest: 0.0,
    });
    mats.lit(fmat, null, 'chain-link');
    const fence = new THREE.Mesh(fg, fmat);
    fence.name = 'catch-fence'; fence.renderOrder = 2;
    scene.add(fence);
  }

  // ---- pit wall (concrete, painted) between apron and pit lane + attenuators
  {
    const pit = track.pit, r = pit.rel;
    const s0 = r.laneStart + 15, s1 = r.laneEnd - 15;
    const h = 1.05, hw = pit.wallHalf;
    const baseP = (s) => track.heightAt(s, pit.nWall) - 0.02;
    const g = sweep(track, {
      s0, s1, step: 3, n0: pit.nWall, baseY: baseP,
      profile: [[-hw, -0.3], [-hw, 0.25], [-hw + 0.12, h], [hw - 0.12, h], [hw, 0.25], [hw, -0.3]],
      segColor: (j) => (j === 2 ? colorArr('#d9d6cf') : colorArr('#e6e3dc')),
    });
    // painted stripes (Piston Cup blue/red) along the track-side face
    const stripe = sweep(track, { s0, s1, step: 3, n0: pit.nWall - hw - 0.006, baseY: baseP, profile: [[0, 0.32], [-0.01, 0.62]], color: colorArr('#173a8a') });
    const stripe2 = sweep(track, { s0, s1, step: 3, n0: pit.nWall - hw - 0.006, baseY: baseP, profile: [[0, 0.62], [-0.01, 0.72]], color: colorArr('#c8102e') });
    // attenuators: stacked yellow barrels at both ends, inside the wall's own footprint
    const bar = [];
    for (const [sEnd, dir] of [[s0, 1], [s1, -1]]) {
      for (let k = 0; k < 4; k++) {
        const s = sEnd + dir * (0.6 + k * 0.95);
        const p = track.worldFromTrack(s, pit.nWall);
        const cyl = new THREE.CylinderGeometry(0.42, 0.45, 1.0, 12, 1).translate(p.x, baseP(s) + 0.5, p.z);
        bar.push(cyl);
      }
    }
    const pitWall = new THREE.Mesh(merge([g, stripe, stripe2]), mats.concrete);
    pitWall.castShadow = true; pitWall.receiveShadow = true; pitWall.name = 'pit-wall';
    scene.add(pitWall);
    const barrels = new THREE.Mesh(merge(bar.map((x) => { x.deleteAttribute('uv'); return x; })), mats.lit(new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.45 }), null, 'barrel'));
    barrels.castShadow = true; barrels.name = 'pit-attenuators';
    scene.add(barrels);
  }

  // ---- inner (infield) wall at innerN with a short fence; openings are not needed (tunnel access)
  {
    const nI = track.innerN;
    const baseI = (s) => track.heightAt(s, nI);
    const g = sweep(track, {
      s0: 0, s1: L, step: 4, n0: nI, baseY: baseI,
      profile: [[0.4, -0.3], [0.0, -0.3], [0.0, 1.0], [0.05, 1.07], [0.4, 1.07], [0.4, -0.3]],
      segColor: (j) => (j === 1 ? colorArr('#e8e6e0') : colorArr('#bdb9b0')),
    });
    const blue = sweep(track, { s0: 0, s1: L, step: 4, n0: nI - 0.006, baseY: baseI, profile: [[0, 0.75], [0, 0.95]], color: colorArr('#173a8a') });
    const m = new THREE.Mesh(merge([g, blue]), mats.concrete);
    m.castShadow = true; m.receiveShadow = true; m.name = 'inner-wall';
    scene.add(m);
  }
}
