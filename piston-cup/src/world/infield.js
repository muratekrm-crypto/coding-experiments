// Infield: pit stall equipment, pit-road timing lights, garages, hauler alley on the sandy lot, caravan/RV field,
// sponsor tents, media + care centre, TV tower, IMS-style scoring pylon, video scoreboard, service roads and
// painted grass lettering.
import * as THREE from 'three';
import { ROSTER } from '../data/roster.js';
import { merge, colorArr, rng, boxGeo, mat, makeCanvas, canvasTexture } from './util.js';
import { sweep, fixWinding } from './sweep.js';
import { sponsorList, drawSponsor, VENUE } from './signs.js';

export function buildInfield(ctx) {
  const { track, mats, scene, Q } = ctx;
  const r = rng(777);
  const L = track.length;
  const P = {};
  const wp = (s, n, out = {}) => track.worldFromTrack(track.wrapS(s), n, out);
  const yawAt = (s) => track.sample(track.wrapS(s)).theta;  // local +Z along travel, +X = infield (left)
  const pit = track.pit;

  const painted = []; // vertex-coloured painted/plastic parts (one mesh)
  const concrete = [];
  const metal = [];

  // ------------------------------------------------------------------ pit stalls equipment
  const teams = ROSTER.slice(0, pit.boxes.length);
  const crewN = pit.nStallCentre + pit.stallDepth / 2 + 2.0;
  const tyreGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.3, 14, 1);
  const tyreMats = [];
  pit.boxes.forEach((b, i) => {
    const team = teams[i % teams.length];
    const cP = colorArr(team.colors.primary), cS = colorArr(team.colors.secondary);
    const y = track.heightAt(b.s, crewN);
    const p = wp(b.s, crewN), th = yawAt(b.s);
    // war wagon / tool cart: box + canopy
    const off = (dz, dx) => [p.x + Math.sin(th) * dz + Math.cos(th) * dx, p.z + Math.cos(th) * dz - Math.sin(th) * dx];
    let [x, z] = off(-3.5, 1.2);
    painted.push(boxGeo(1.6, 1.5, 3.2, mat(x, y + 0.95, z, th), cP, 0));
    painted.push(boxGeo(1.7, 0.08, 3.4, mat(x, y + 2.6, z, th), cS, 0));
    metal.push(boxGeo(0.08, 1.0, 0.08, mat(x + 0.7, y + 2.1, z, th), [0.6, 0.6, 0.6], 0));
    painted.push(boxGeo(1.0, 0.7, 0.05, mat(x, y + 2.25, z - 0.05, th + Math.PI / 2), [0.04, 0.05, 0.06], 0)); // monitor
    // pit sign on a pole over the wall side of the box (number board)
    const ps = wp(b.s + 5.5, pit.nWall), py = track.heightAt(b.s, pit.nWall);
    metal.push(boxGeo(0.06, 2.8, 0.06, mat(ps.x, py + 2.2, ps.z, th), [0.7, 0.7, 0.7], 0));
    painted.push(boxGeo(0.06, 0.7, 1.0, mat(ps.x, py + 3.6, ps.z, th), cP, 0));
    // tyre stacks
    for (let k = 0; k < 2; k++) {
      [x, z] = off(1.0 + k * 1.1, 0.4);
      for (let h = 0; h < 4; h++) tyreMats.push(mat(x, y + 0.15 + h * 0.31, z, 0));
    }
    // jack + fuel cans
    [x, z] = off(4.6, -0.8);
    painted.push(boxGeo(0.5, 0.25, 1.6, mat(x, y + 0.13, z, th), [0.75, 0.05, 0.05], 0));
    [x, z] = off(5.6, 1.1);
    painted.push(boxGeo(0.45, 0.9, 0.45, mat(x, y + 0.45, z, th), [0.75, 0.75, 0.75], 0));
  });
  {
    const im = new THREE.InstancedMesh(tyreGeo, mats.rubber, tyreMats.length);
    tyreMats.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = true; im.receiveShadow = true; im.name = 'pit-tyres';
    im.computeBoundingSphere();
    scene.add(im);
  }
  // pit road timing lights + pit entry/exit signal posts
  for (const sRel of [pit.rel.laneStart, pit.rel.laneEnd]) {
    const s = track.wrapS(sRel);
    const p = wp(s, pit.nWall + 0.1), y = track.heightAt(s, pit.nWall);
    metal.push(boxGeo(0.2, 4.5, 0.2, mat(p.x, y + 2.25, p.z, yawAt(s)), [0.2, 0.2, 0.2], 0));
    painted.push(boxGeo(0.5, 1.4, 0.5, mat(p.x, y + 4.8, p.z, yawAt(s)), [0.08, 0.08, 0.08], 0));
  }

  // ------------------------------------------------------------------ garages behind pit road (beyond the inner wall)
  const gN0 = track.innerN + 9, gDepth = 16;
  for (const [sa, sb] of [[-175, -8], [8, 175]]) {
    const prof = [[0, 0], [0, 4.6], [-0.0, 5.2], [gDepth, 5.2], [gDepth, 0]];
    const g = sweep(track, { s0: track.wrapS(sa), s1: track.wrapS(sa) + (sb - sa), step: 8, n0: gN0, profile: prof.map(([dn, y]) => [dn, y]), baseY: () => 0, color: colorArr('#e8e6e2') });
    concrete.push(g);
    // roll-up doors (dark panels) on the pit-road side, team-coloured header
    for (let s = sa + 3; s < sb - 3; s += 5.2) {
      const p = wp(s, gN0 - 0.03), th = yawAt(s);
      painted.push(boxGeo(0.06, 3.3, 4.0, mat(p.x, 1.65, p.z, th), colorArr('#8d9196'), 0));
      const team = ROSTER[Math.floor(r() * ROSTER.length)];
      painted.push(boxGeo(0.07, 0.6, 4.4, mat(p.x, 4.0, p.z, th), colorArr(team.colors.primary), 0));
    }
    // roof viewing deck rail
    const rail = sweep(track, { s0: track.wrapS(sa), s1: track.wrapS(sa) + (sb - sa), step: 8, n0: gN0, profile: [[0.1, 5.2], [0.1, 6.3]], baseY: () => 0, color: colorArr('#2b4d8f') });
    painted.push(rail);
  }

  // ------------------------------------------------------------------ sandy hauler lot + haulers
  const lotN0 = gN0 + gDepth + 8, lotN1 = lotN0 + 64;
  buildGroundPatch(ctx, -190, 190, lotN0 - 4, lotN1 + 4, 'sand');
  const haulers = buildHaulers(ctx, lotN0, lotN1);

  // ------------------------------------------------------------------ service roads
  buildGroundPatch(ctx, 0, L, track.innerN + 1.5, track.innerN + 7.0, 'road');
  buildGroundPatch(ctx, -200, 200, lotN1 + 6, lotN1 + 13, 'road');

  // ------------------------------------------------------------------ caravan / RV fields in both turn bowls
  buildRVField(ctx);

  // ------------------------------------------------------------------ sponsor tents (fan zone near turn 1)
  {
    const sps = sponsorList();
    let k = 0;
    for (let s = 215; s < 330; s += 13) for (const n of [track.innerN + 14, track.innerN + 27]) {
      const sp = sps[k++ % sps.length];
      const p = wp(s, n), th = yawAt(s);
      tent(painted, metal, p.x, p.z, th, 7.5, colorArr(sp.colors.primary), colorArr('#f4f4f2'));
    }
    // hospitality marquees behind
    for (let s = 220; s < 330; s += 36) {
      const p = wp(s, track.innerN + 44), th = yawAt(s);
      tent(painted, metal, p.x, p.z, th, 14, colorArr('#f4f4f2'), colorArr('#f4f4f2'), 30);
    }
  }

  // ------------------------------------------------------------------ media centre, care centre, TV tower
  {
    const s = -250, n = track.innerN + 22;
    const p = wp(s, n), th = yawAt(s);
    concrete.push(boxGeo(26, 9, 48, mat(p.x, 4.5, p.z, th), colorArr('#dcd8d0'), 0.25));
    painted.push(boxGeo(26.2, 2.8, 48.2, mat(p.x, 6.2, p.z, th), colorArr('#27323d'), 0)); // window band
    painted.push(boxGeo(27, 0.6, 49, mat(p.x, 9.2, p.z, th), colorArr('#1d3f86'), 0));
    const q = wp(-215, track.innerN + 14);
    concrete.push(boxGeo(14, 4.5, 20, mat(q.x, 2.25, q.z, th), colorArr('#f0eeea'), 0.25));
    painted.push(boxGeo(0.3, 1.6, 6, mat(q.x - Math.cos(th) * 7.1, 3.2, q.z + Math.sin(th) * 7.1, th), colorArr('#c8102e'), 0)); // red cross band
    // TV tower (scaffold) near turn 4 exit
    const t = wp(-330, track.innerN + 10), ty = 26;
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) metal.push(boxGeo(0.25, ty, 0.25, mat(t.x + dx, ty / 2, t.z + dz, 0), [0.55, 0.57, 0.6], 0));
    for (let h = 4; h < ty; h += 4) metal.push(boxGeo(3.2, 0.15, 3.2, mat(t.x, h, t.z, 0), [0.55, 0.57, 0.6], 0));
    painted.push(boxGeo(4.6, 2.6, 4.6, mat(t.x, ty + 1.3, t.z, 0), colorArr('#e8e6e2'), 0));
    painted.push(boxGeo(5.0, 0.3, 5.0, mat(t.x, ty + 2.75, t.z, 0), colorArr('#1d3f86'), 0));
  }

  // ------------------------------------------------------------------ scoring pylon + video board
  buildPylon(ctx);
  buildVideoBoard(ctx);
  buildGrassLettering(ctx, lotN1);

  // ------------------------------------------------------------------ finalize merged meshes
  const add = (geos, material, name, cast = true) => {
    if (!geos.length) return;
    const m = new THREE.Mesh(merge(geos), material);
    m.name = name; m.castShadow = cast; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  add(painted, mats.painted, 'infield-painted');
  add(concrete, mats.concrete, 'infield-buildings');
  add(metal, mats.metal, 'infield-metal');
}

// pagoda tent: 4 posts + pyramid roof with flared skirt (+ optional long marquee)
function tent(painted, metal, x, z, yaw, size, roofCol, skirtCol, length = 0) {
  const h = 2.6, w = size, d = length || size;
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const ox = (dx * w) / 2 - 0.1 * dx, oz = (dz * d) / 2 - 0.1 * dz;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    metal.push(boxGeo(0.08, h, 0.08, mat(x + c * ox + s * oz, h / 2, z - s * ox + c * oz, yaw), [0.8, 0.8, 0.8], 0));
  }
  painted.push(boxGeo(w, 0.35, d, mat(x, h + 0.17, z, yaw), skirtCol, 0));
  const roofH = Math.min(w, d) * 0.35;
  const cone = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1, true);
  cone.rotateY(Math.PI / 4);
  cone.scale(w, roofH, d);
  cone.applyMatrix4(mat(x, h + 0.35 + roofH / 2, z, yaw));
  const g = cone.toNonIndexed(); cone.dispose();
  g.computeVertexNormals();
  g.deleteAttribute('uv');
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  const col = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) { col[i] = roofCol[0]; col[i + 1] = roofCol[1]; col[i + 2] = roofCol[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  painted.push(g);
}

// flat ground patches in (s, n) space: sand lot / service roads (slightly raised to avoid z-fighting)
function buildGroundPatch(ctx, sa, sb, na, nb, kind) {
  const { track, mats, scene } = ctx;
  const L = track.length;
  const step = 6, ns = 3;
  const pos = [], uv = [], idx = [];
  const S = Math.max(1, Math.round((sb - sa) / step));
  for (let i = 0; i <= S; i++) {
    const s = track.wrapS(sa + ((sb - sa) * i) / S);
    for (let j = 0; j <= ns; j++) {
      const n = na + ((nb - na) * j) / ns;
      const p = track.worldFromTrack(s, n);
      pos.push(p.x, 0.04 + (kind === 'road' ? 0.02 : 0), p.z);
      uv.push(p.x, p.z);
    }
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < ns; j++) {
    const a = i * (ns + 1) + j, b = a + 1, c = a + ns + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // face up
  const ix = g.index.array, p = pos;
  for (let k = 0; k < ix.length; k += 3) {
    const a = ix[k] * 3, b = ix[k + 1] * 3, c = ix[k + 2] * 3;
    const ny = (p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]);
    if (ny < 0) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
  }
  const nrm = new Float32Array(pos.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const T = mats.T;
  const key = 'patch-' + kind;
  ctx._patchMats ||= {};
  let m = ctx._patchMats[key];
  if (!m) {
    if (kind === 'sand') {
      m = new THREE.MeshStandardMaterial({ name: key, map: T.dirt.map, normalMap: T.dirt.normal, roughness: 1, color: new THREE.Color(1.25, 1.12, 0.92) });
      m.map.repeat.set(1, 1);
      m = mats.lit(m, (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uv / 4.0;\nvNormalMapUv = uv / 4.0;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= 0.85 + 0.3 * texture2D( map, vMapUv * 0.031 ).r;');
      }, key);
    } else {
      m = new THREE.MeshStandardMaterial({ name: key, map: T.asphalt.map, normalMap: T.asphalt.normal, roughness: 0.92, color: new THREE.Color(0.95, 0.95, 0.95) });
      m = mats.lit(m, (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uv / 2.0;\nvNormalMapUv = uv / 2.0;');
      }, key);
    }
    ctx._patchMats[key] = m;
  }
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true; mesh.name = key;
  mesh.userData.noStaticShadow = true;
  g.computeBoundingSphere();
  scene.add(mesh);
}

// ------------------------------------------------------------------ haulers
function buildHaulers(ctx, lotN0, lotN1) {
  const { track, mats, scene } = ctx;
  const sps = sponsorList();
  // livery atlas: 4 x 16 cells of 512 x 128
  const W = 2048, H = 2048;
  const cv = makeCanvas(W, H), c2 = cv.getContext('2d');
  const cells = [];
  const teams = ROSTER.slice(0, 36);
  teams.forEach((t, i) => {
    const cx = (i % 4) * 512, cy = Math.floor(i / 4) * 128;
    drawSponsor(c2, { name: t.sponsor, colors: t.colors, number: t.number }, cx, cy, 512, 128, 3);
    c2.fillStyle = 'rgba(255,255,255,0.85)'; c2.font = 'bold 13px Arial'; c2.textAlign = 'left';
    c2.fillText('PISTON CUP RACING  •  ' + t.driver.toUpperCase(), cx + 14, cy + 120);
    cells.push({ u0: cx / W, u1: (cx + 512) / W, v0: 1 - (cy + 128) / H, v1: 1 - cy / H });
  });
  const tex = canvasTexture(cv, { srgb: true, aniso: 8 });
  ctx.disposables.push(tex);
  const pos = [], nor = [], uv = [], col = [];
  const geosPainted = [];
  const quad = (A, B, C, D, n, uvs, cc) => {
    for (const [p, t] of [[A, uvs[0]], [B, uvs[1]], [C, uvs[2]], [A, uvs[0]], [C, uvs[2]], [D, uvs[3]]]) { pos.push(...p); nor.push(...n); uv.push(...t); col.push(...cc); }
  };
  const W2 = 1.3, len = 16.2, hT = 4.1, floor = 1.2;
  let i = 0;
  for (const [n, faceIn] of [[lotN0 + 10, 1], [lotN1 - 10, -1]]) {
    for (let s = -160; s <= 160 && i < teams.length; s += 18, i++) {
      const t = teams[i];
      const p = track.worldFromTrack(track.wrapS(s), n), th = track.sample(track.wrapS(s)).theta;
      // trailer points along n (perpendicular to track), cab towards the alley centre
      const yaw = th + (faceIn > 0 ? Math.PI / 2 : -Math.PI / 2);
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      const L = (x, y, z) => [p.x + c * x + sn * z, y, p.z - sn * x + c * z];
      const cell = cells[i];
      const z0 = -len / 2 - 2.5, z1 = len / 2 - 2.5;
      // +X side: viewer's right = -Z -> u from z1 to z0
      quad(L(W2, floor, z1), L(W2, floor, z0), L(W2, hT, z0), L(W2, hT, z1), [c, 0, -sn], [[cell.u0, cell.v0], [cell.u1, cell.v0], [cell.u1, cell.v1], [cell.u0, cell.v1]], [1, 1, 1]);
      quad(L(-W2, floor, z0), L(-W2, floor, z1), L(-W2, hT, z1), L(-W2, hT, z0), [-c, 0, sn], [[cell.u0, cell.v0], [cell.u1, cell.v0], [cell.u1, cell.v1], [cell.u0, cell.v1]], [1, 1, 1]);
      const cp = colorArr(t.colors.primary), cs = colorArr(t.colors.secondary);
      // trailer body ends/roof (painted), cab, wheels, awning
      geosPainted.push(boxGeo(W2 * 2 - 0.02, hT - floor, len, mat(...L(0, (hT + floor) / 2, -2.5), yaw), cp, 0));
      geosPainted.push(boxGeo(2.5, 2.9, 3.4, mat(...L(0, 2.0, len / 2 - 2.5 + 2.4), yaw), cp, 0));
      geosPainted.push(boxGeo(2.3, 1.0, 0.1, mat(...L(0, 2.8, len / 2 - 2.5 + 4.13), yaw), [0.05, 0.06, 0.07], 0));
      geosPainted.push(boxGeo(2.6, 0.9, 16.5, mat(...L(0, 0.75, -2.5), yaw), [0.12, 0.12, 0.13], 0));
      geosPainted.push(boxGeo(W2 * 2 + 2.6, 0.08, 6, mat(...L(faceIn > 0 ? 0 : 0, 3.9, -3), yaw), cs, 0)); // side awning (both sides)
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  fixWinding(g);
  const sideMat = mats.lit(new THREE.MeshStandardMaterial({ name: 'hauler-livery', map: tex, roughness: 0.35, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), null, 'hauler-livery');
  const sides = new THREE.Mesh(g, sideMat);
  sides.name = 'hauler-sides'; sides.castShadow = false; sides.receiveShadow = true;
  scene.add(sides);
  const body = new THREE.Mesh(merge(geosPainted), mats.painted);
  body.name = 'haulers'; body.castShadow = true; body.receiveShadow = true;
  scene.add(body);
}

// ------------------------------------------------------------------ caravans / RVs (instanced)
function buildRVField(ctx) {
  const { track, mats, scene, Q } = ctx;
  const r = rng(31337);
  const lim = track.innerN + 18;
  const spots = [];
  // the two turn bowls: grid in world space, keep only points well inside the infield
  for (const cx of [-1, 1]) {
    for (let x = 200; x < 640; x += 13) for (let z = -260; z < 260; z += 9.5) {
      const X = cx * x + (r() - 0.5) * 2, Z = z + (r() - 0.5) * 1.5;
      if (Math.abs(X) < 360 && Math.abs(Z) < 210) continue; // central area has other uses
      const pr = track.project(X, Z);
      if (pr.n < lim + 4) continue;
      if (r() > 0.82 * (Q.detail >= 1 ? 1 : 0.75)) continue;
      spots.push({ x: X, z: Z, yaw: (cx > 0 ? 0 : Math.PI) + Math.PI / 2 + (r() - 0.5) * 0.12 });
    }
  }
  const geo = makeRVGeo();
  const m = mats.lit(new THREE.MeshStandardMaterial({ name: 'rv', vertexColors: true, roughness: 0.4, metalness: 0.05 }), (sh) => {
    // instance colour only tints the stripe (vertex colour == 1)
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n #ifdef USE_INSTANCING_COLOR\n if ( color.r < 0.99 ) vColor.rgb = color.rgb;\n #endif');
  }, 'rv');
  const im = new THREE.InstancedMesh(geo, m, spots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  const stripe = ['#1d4ed8', '#c8102e', '#2f9e44', '#8b5a2b', '#6a3fa0', '#ff7a00', '#13325c', '#5a5e63'];
  spots.forEach((p, i) => {
    e.set(0, p.yaw, 0); q.setFromEuler(e); v.set(p.x, 0, p.z);
    const k = 0.85 + r() * 0.35; sc.set(1, 1, k);
    im.setMatrixAt(i, m4.compose(v, q, sc));
    im.setColorAt(i, col.set(stripe[Math.floor(r() * stripe.length)]));
  });
  im.castShadow = true; im.receiveShadow = true; im.name = 'rv-field';
  im.computeBoundingSphere();
  scene.add(im);
  ctx.stats.rvs = spots.length;
}

function makeRVGeo() {
  // white body (vertex colour > 1 keeps white after instance tint multiply), stripe band tinted, dark windows
  const parts = [];
  const W = [1, 1, 1];
  const tint = (g, c) => g;
  // body: box 2.45 x 2.9 x 9.5; colour attribute stores [isStripe, ...] via two materials? -> use per-vertex white vs tint trick:
  // instanceColor multiplies vertex colour; so body vertices get colour 1/instance (impossible). Instead: body = light grey-white
  // vertex colour, stripes = tint (1,1,1). Body tint is softened in-shader below by using very bright vertex colour for body.
  parts.push(boxGeo(2.45, 2.7, 9.5, mat(0, 1.75, 0), [1, 1, 1], 0));
  parts.push(boxGeo(2.47, 0.35, 9.52, mat(0, 1.55, 0), [1, 1, 1], 0));
  parts.push(boxGeo(2.48, 0.6, 1.2, mat(0, 2.3, 4.2), [0.05, 0.06, 0.07], 0));
  parts.push(boxGeo(2.2, 0.2, 9.0, mat(0, 0.35, 0), [0.05, 0.05, 0.05], 0));
  const g = merge(parts.map((p) => { p.deleteAttribute('uv'); return p; }));
  // mark which vertices are tintable (stripe) via the uv-less colour: encode stripe flag in color.g > 1.5
  const pos = g.attributes.position, colA = g.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const isStripe = Math.abs(y - 1.55) < 0.2 && Math.abs(Math.abs(pos.getX(i)) - 1.235) < 0.01;
    if (!isStripe && colA.getX(i) > 0.5) colA.setXYZ(i, 0.92, 0.92, 0.9);
  }
  return g;
}

// ------------------------------------------------------------------ scoring pylon (IMS style)
function buildPylon(ctx) {
  const { track, mats, scene } = ctx;
  const s = track.wrapS(-28), n = track.innerN + 4.5;
  const p = track.worldFromTrack(s, n), th = track.sample(s).theta;
  // faces the main grandstand (-n): local +Z of the panel = -left
  const yaw = th - Math.PI / 2;
  const H = 30, Wd = 3.4;
  // canvas: lap counter + 12 positions
  const cv = makeCanvas(256, 2048), c = cv.getContext('2d');
  c.fillStyle = '#08090b'; c.fillRect(0, 0, 256, 2048);
  const order = [43, 86, 95, 8, 4, 28, 33, 34, 35, 36, 39, 51, 52, 54, 56, 58];
  c.fillStyle = '#f2b705'; c.font = 'bold 54px Arial'; c.textAlign = 'center';
  c.fillText('LAP', 128, 76);
  c.fillStyle = '#ffffff'; c.font = 'bold 96px Arial'; c.fillText('200', 128, 180);
  for (let i = 0; i < 13; i++) {
    const y = 300 + i * 134;
    c.fillStyle = '#1a1c20'; c.fillRect(14, y - 54, 228, 112);
    c.fillStyle = '#f2b705'; c.font = 'bold 40px Arial'; c.textAlign = 'left'; c.fillText(String(i + 1), 24, y + 14);
    c.fillStyle = '#ffffff'; c.font = 'bold 92px Arial'; c.textAlign = 'right'; c.fillText(String(order[i]), 236, y + 34);
  }
  const tex = canvasTexture(cv, { srgb: true, aniso: 8 });
  ctx.disposables.push(tex);
  const frame = [];
  const blue = colorArr('#16367f'), white = colorArr('#eceae4');
  frame.push(boxGeo(Wd + 0.6, H, 1.6, mat(p.x, H / 2 + 2, p.z, yaw), blue, 0));
  frame.push(boxGeo(1.4, 2, 1.0, mat(p.x, 1, p.z, yaw), white, 0));
  frame.push(boxGeo(Wd + 1.6, 3.2, 2.2, mat(p.x, H + 3.8, p.z, yaw), white, 0)); // crown
  frame.push(boxGeo(Wd + 2.0, 0.4, 2.6, mat(p.x, H + 5.6, p.z, yaw), blue, 0));
  const fm = new THREE.Mesh(merge(frame), mats.painted);
  fm.castShadow = true; fm.receiveShadow = true; fm.name = 'pylon';
  scene.add(fm);
  const panel = new THREE.PlaneGeometry(Wd, H - 1.2);
  const front = panel.clone().applyMatrix4(mat(p.x, H / 2 + 2, p.z, yaw)).translate(Math.sin(yaw) * 0.82, 0, Math.cos(yaw) * 0.82);
  const back = panel.clone().applyMatrix4(mat(p.x, H / 2 + 2, p.z, yaw + Math.PI)).translate(-Math.sin(yaw) * 0.82, 0, -Math.cos(yaw) * 0.82);
  const pm = new THREE.MeshStandardMaterial({ name: 'pylon-screen', color: 0x050505, roughness: 0.4, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 2.2 });
  const pmesh = new THREE.Mesh(merge([front, back]), pm);
  pmesh.name = 'pylon-screen';
  scene.add(pmesh);
  // crown logo (LAIS) on both faces of the crown
  const lc = makeCanvas(512, 256), l2 = lc.getContext('2d');
  l2.fillStyle = '#f4f2ec'; l2.fillRect(0, 0, 512, 256);
  l2.fillStyle = '#c8102e'; l2.font = 'italic 900 150px Impact, Arial Black, Arial'; l2.textAlign = 'center'; l2.textBaseline = 'middle'; l2.fillText('LAIS', 256, 128);
  const ltex = canvasTexture(lc, { srgb: true });
  ctx.disposables.push(ltex);
  const cp = new THREE.PlaneGeometry(Wd + 1.4, 3.0);
  const c1 = cp.clone().applyMatrix4(mat(p.x, H + 3.8, p.z, yaw)).translate(Math.sin(yaw) * 1.12, 0, Math.cos(yaw) * 1.12);
  const c2 = cp.clone().applyMatrix4(mat(p.x, H + 3.8, p.z, yaw + Math.PI)).translate(-Math.sin(yaw) * 1.12, 0, -Math.cos(yaw) * 1.12);
  const cm = new THREE.Mesh(merge([c1, c2]), mats.lit(new THREE.MeshStandardMaterial({ map: ltex, roughness: 0.5 }), null, 'pylon-crown'));
  scene.add(cm);
}

// ------------------------------------------------------------------ video scoreboard (animated Piston Cup graphic)
function buildVideoBoard(ctx) {
  const { track, mats, scene } = ctx;
  const s = track.wrapS(30), n = 205;
  const p = track.worldFromTrack(s, n), th = track.sample(s).theta;
  const yaw = th - Math.PI / 2; // faces the main grandstand
  const Wd = 40, Hh = 16, base = 20;
  const cv = makeCanvas(1024, 410), c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 410); g.addColorStop(0, '#0b2a78'); g.addColorStop(1, '#04102e');
  c.fillStyle = g; c.fillRect(0, 0, 1024, 410);
  c.fillStyle = '#c8102e'; c.fillRect(0, 300, 1024, 50);
  c.fillStyle = '#f2b705'; c.fillRect(0, 290, 1024, 10);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'italic 900 150px Impact, Arial Black, Arial'; c.lineWidth = 10; c.strokeStyle = '#2a1600';
  c.strokeText('PISTON CUP', 512, 150); c.fillStyle = '#f2b705'; c.fillText('PISTON CUP', 512, 150);
  c.font = 'bold 36px Arial'; c.fillStyle = '#ffffff'; c.fillText('LOS ANGELES INTERNATIONAL SPEEDWAY', 512, 326);
  c.font = 'bold 30px Arial'; c.fillStyle = '#9fc3ff'; c.fillText('43  WEATHERS     86  HICKS     95  McQUEEN', 512, 380);
  const tex = canvasTexture(cv, { srgb: true, aniso: 8 });
  ctx.disposables.push(tex);
  const U = { uTime: { value: 0 } };
  ctx.updaters.push((dt, t) => { U.uTime.value = t; });
  const sm = new THREE.MeshStandardMaterial({ name: 'video-board', color: 0x030303, roughness: 0.35, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 2.6 });
  sm.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec2 uvE = vEmissiveMapUv;
          float sweep = smoothstep( 0.06, 0.0, abs( fract( uTime * 0.18 ) * 1.6 - 0.3 - uvE.x - ( uvE.y - 0.5 ) * 0.3 ) );
          totalEmissiveRadiance *= 1.0 + 1.4 * sweep * step( 0.3, uvE.y );
          vec2 px = fract( uvE * vec2( 640.0, 256.0 ) );
          float led = smoothstep( 0.5, 0.2, length( px - 0.5 ) );
          totalEmissiveRadiance *= 0.55 + 0.6 * led;
        }`);
  };
  const scr = new THREE.PlaneGeometry(Wd, Hh).applyMatrix4(mat(p.x, base + Hh / 2, p.z, yaw)).translate(Math.sin(yaw) * 0.62, 0, Math.cos(yaw) * 0.62);
  const screen = new THREE.Mesh(scr, sm);
  screen.name = 'video-board';
  scene.add(screen);
  const frame = [];
  const dark = colorArr('#2a2d31'), blue = colorArr('#16367f');
  frame.push(boxGeo(Wd + 2, Hh + 2, 1.2, mat(p.x, base + Hh / 2, p.z, yaw), dark, 0));
  frame.push(boxGeo(Wd + 2, 2.4, 1.4, mat(p.x, base + Hh + 2.2, p.z, yaw), blue, 0));
  for (const dx of [-Wd / 3, Wd / 3]) frame.push(boxGeo(1.6, base, 1.6, mat(p.x + Math.cos(yaw) * dx, base / 2, p.z - Math.sin(yaw) * dx, yaw), [0.5, 0.52, 0.55], 0));
  const fm = new THREE.Mesh(merge(frame), mats.painted);
  fm.castShadow = true; fm.receiveShadow = true; fm.name = 'video-board-frame';
  scene.add(fm);
}

// ------------------------------------------------------------------ painted grass lettering (readable from the main grandstand)
function buildGrassLettering(ctx, lotN1) {
  const { track, mats, scene } = ctx;
  const items = [
    { text: 'LOS ANGELES INTERNATIONAL SPEEDWAY', sMid: 0, n0: 40.5, h: 7, len: 170, col: '#ffffff' },
    { text: 'PISTON CUP', sMid: 0, n0: lotN1 + 22, h: 26, len: 150, col: '#ffffff' },
  ];
  for (const it of items) {
    const cv = makeCanvas(2048, 256), c = cv.getContext('2d');
    c.clearRect(0, 0, 2048, 256);
    c.fillStyle = it.col; c.textAlign = 'center'; c.textBaseline = 'middle';
    let size = 210;
    c.font = `900 ${size}px Impact, "Arial Black", Arial`;
    const w = c.measureText(it.text).width;
    if (w > 1980) { size *= 1980 / w; c.font = `900 ${size}px Impact, "Arial Black", Arial`; }
    c.fillText(it.text, 1024, 132);
    const tex = canvasTexture(cv, { srgb: true, aniso: 16 });
    ctx.disposables.push(tex);
    // strip along s; u increases with s (reads left->right from the outside), v up = +n
    const pos = [], uv = [], idx = [];
    const S = 24;
    for (let i = 0; i <= S; i++) {
      const s = track.wrapS(it.sMid - it.len / 2 + (it.len * i) / S);
      for (let j = 0; j <= 1; j++) {
        const n = it.n0 + j * it.h;
        const p = track.worldFromTrack(s, n);
        pos.push(p.x, 0.06, p.z); uv.push(i / S, j);
      }
    }
    for (let i = 0; i < S; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const ix = g.index.array;
    for (let k = 0; k < ix.length; k += 3) {
      const a = ix[k] * 3, b = ix[k + 1] * 3, cc = ix[k + 2] * 3;
      const ny = (pos[b + 2] - pos[a + 2]) * (pos[cc] - pos[a]) - (pos[b] - pos[a]) * (pos[cc + 2] - pos[a + 2]);
      if (ny < 0) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
    }
    const nrm = new Float32Array(pos.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const m = mats.lit(new THREE.MeshStandardMaterial({ name: 'grass-paint', map: tex, transparent: true, opacity: 0.82, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), null, 'grass-paint');
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true; mesh.name = 'grass-lettering';
    mesh.userData.noStaticShadow = true;
    g.computeBoundingSphere();
    scene.add(mesh);
  }
}
