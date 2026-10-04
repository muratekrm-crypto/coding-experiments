// Grandstand bowl around the outside of the oval: stepped concrete terraces swept along the track, two tiers +
// suites + press box on the front stretch (high side), single big tier around both turns, smaller back stretch.
// Car fans: instanced; near chunks use a ~30-tri stylised car, far chunks a 4-tri impostor (front + top quad),
// both sharing the same instance buffers. Fans bob and a slow "wave" travels around the bowl; camera flashes.
import * as THREE from 'three';
import { sweep, fixWinding } from './sweep.js';
import { merge, colorArr, rng, boxGeo, mat } from './util.js';

const ROW_D = 3.9;         // terrace depth per row (m) – a car-fan + aisle space
const CAR_SP = 2.2;        // spacing along the row (m)

export function buildStands(ctx) {
  const { track, mats, scene, Q } = ctx;
  const L = track.length, def = track.def;
  const on = track.outerN;
  const wallTop = (s) => track.heightAt(s, on) + def.wallHeight;
  const rel = (s) => track.deltaS(0, s);
  const rand = rng(4242);

  // ------------------------------------------------------------------ layout per section
  const SEC = 44;
  const nSec = Math.round(L / SEC);
  const secLen = L / nSec;
  function cfgAt(sMid) {
    const r = rel(sMid), a = Math.abs(r);
    // gaps (tunnel / service entrances) – leave open
    if (Math.abs(r - 1290) < secLen * 0.6 || Math.abs(r + 1290) < secLen * 0.6) return null;
    if (a <= 380) return { kind: 'main', R1: 17, rise1: 1.45, R2: 15, rise2: 1.85, suites: true, roof: a < 120 };
    if (a <= 470) return { kind: 'main', R1: 17, rise1: 1.45, R2: a < 425 ? 9 : 0, rise2: 1.85, suites: a < 425 };
    if (a <= 1180) return { kind: 'turn', R1: 21, rise1: 1.55, R2: 0, suites: false };
    if (a <= 1250) return { kind: 'turn', R1: 15, rise1: 1.5, R2: 0, suites: false };
    return { kind: 'back', R1: 11, rise1: 1.45, R2: 0, suites: false };
  }

  // profile builder: returns { pts, treads:[{x0,x1,y}], top }
  // coordinates: [dn, y]; dn <= 0 measured outward from n0 = outerN - 0.6, y relative to the wall top.
  function profileFor(c) {
    const pts = [];
    const treads = [];
    const fascia = [];
    const deckY = -1.6, setback = 6.5;
    fascia.push({ dn: -setback, y0: 0.95, y1: 2.0, kind: 'ads' });
    pts.push([0, deckY], [-setback, deckY]);
    let y0 = 1.1;
    pts.push([-setback, y0 + 1.05], [-setback - 0.35, y0 + 1.05], [-setback - 0.35, y0]);
    let x = -setback - 0.35;
    for (let i = 0; i < c.R1; i++) {
      const y = y0 + i * c.rise1;
      if (i > 0) pts.push([x, y]);
      pts.push([x - ROW_D, y]);
      treads.push({ x0: x, x1: x - ROW_D, y, tier: 0 });
      x -= ROW_D;
    }
    let y = y0 + (c.R1 - 1) * c.rise1;
    if (c.R2 > 0) {
      // concourse + suites block, upper tier cantilevered over it
      pts.push([x, y + 1.15], [x - 1.4, y + 1.15], [x - 1.4, y + 0.2]);   // rail + walkway step down
      pts.push([x - 4.5, y + 0.2]);                                        // concourse
      const suiteFront = x - 4.5;
      pts.push([suiteFront, y + 6.6]);                                     // suite glass (vertical)
      pts.push([suiteFront + 3.2, y + 7.2]);                               // soffit / overhang
      pts.push([suiteFront + 3.2, y + 8.4]);                               // fascia
      fascia.push({ dn: suiteFront + 3.2, y0: y + 7.25, y1: y + 8.35, kind: 'banner' });
      y = y + 8.4 + 0.4;
      x = suiteFront + 3.2;
      pts.push([x - 0.3, y + 0.75], [x - 0.6, y + 0.75], [x - 0.6, y]);
      x -= 0.6;
      for (let i = 0; i < c.R2; i++) {
        const yy = y + i * c.rise2;
        if (i > 0) pts.push([x, yy]);
        pts.push([x - ROW_D, yy]);
        treads.push({ x0: x, x1: x - ROW_D, y: yy, tier: 1 });
        x -= ROW_D;
      }
      y = y + (c.R2 - 1) * c.rise2;
    }
    // rear parapet + back facade down to the ground
    pts.push([x, y + 1.5], [x - 0.5, y + 1.5], [x - 0.5, -16]);
    return { pts, treads, fascia, top: y + 1.5, back: x - 0.5 };
  }

  const n0 = on - 0.6;
  const concLight = colorArr('#c9c5bc'), concMid = colorArr('#aaa69d'), concDark = colorArr('#8d8a83');
  const paintBlue = colorArr('#1d3f86'), glass = colorArr('#2b3540'), fascia = colorArr('#e9e7e2');
  const sections = [];
  for (let k = 0; k < nSec; k++) {
    const sa = k * secLen, sb = (k + 1) * secLen;
    const c = cfgAt((sa + sb) / 2);
    sections.push({ k, sa, sb, c, prof: c ? profileFor(c) : null });
  }

  // ------------------------------------------------------------------ chunks of 4 sections
  const CH = 4;
  const chunks = [];
  const fanColors = fanPalette();
  const crowdNear = makeNearCarGeo(), crowdFar = makeFarCarGeo();
  const crowdUniforms = { uTime: { value: 0 }, uWave: { value: 0 }, uCamPos: { value: new THREE.Vector3() }, uNearRange: { value: Q.crowdRange || 0 } };
  const crowdMatNear = crowdMaterial(mats, crowdUniforms, false);
  const crowdMatFar = crowdMaterial(mats, crowdUniforms, true);
  let totalFans = 0;
  const glassGeos = [];
  for (let c0 = 0; c0 < nSec; c0 += CH) {
    const geos = [];
    const fans = [];
    for (let k = c0; k < Math.min(nSec, c0 + CH); k++) {
      const S = sections[k];
      if (!S.c) continue;
      const prof = S.prof;
      const nSeg = prof.pts.length - 1;
      // colour per profile segment: treads light, risers mid, suites glass, fascia painted
      const segCols = [];
      const glassSegs = [];
      for (let j = 0; j < nSeg; j++) {
        const a = prof.pts[j], b = prof.pts[j + 1];
        const vertical = Math.abs(b[0] - a[0]) < 1e-3;
        const horiz = Math.abs(b[1] - a[1]) < 1e-3;
        let col = horiz ? concLight : vertical ? concMid : concDark;
        if (vertical && b[1] - a[1] > 5) { col = concMid; if (S.c.suites) glassSegs.push(j); } // suite glass
        if (vertical && b[1] < -5) col = concMid;                             // back facade
        segCols.push(col);
      }
      const step = 5.5;
      geos.push(sweep(track, { s0: S.sa, s1: S.sb, step, n0, profile: prof.pts, baseY: wallTop, segColor: (j) => segCols[j], flipFaces: true, uScale: 0.25, vScale: 0.25 }));
      for (const j of glassSegs) {
        const a = prof.pts[j], b = prof.pts[j + 1];
        glassGeos.push(sweep(track, { s0: S.sa, s1: S.sb, step, n0: n0 + 0.04, profile: [a, b], baseY: wallTop, color: [1, 1, 1], flipFaces: true, uScale: 0.25, vScale: 0.25 }));
      }
      // fascia ad ribbon on the front parapet + suite fascia
      // end caps where the neighbour differs
      const prev = sections[(k - 1 + nSec) % nSec], next = sections[(k + 1) % nSec];
      if (!sameCfg(prev.c, S.c)) geos.push(capGeo(track, S.sa, n0, prof, wallTop, +1, concMid));
      if (!sameCfg(next.c, S.c)) geos.push(capGeo(track, S.sb, n0, prof, wallTop, -1, concMid));
      // aisle divider walls (stairs side walls) at the section start
      geos.push(dividerGeo(track, S.sa + 0.2, n0, prof, wallTop, concLight));
      // fans on treads
      for (const t of prof.treads) {
        const nn = n0 + (t.x0 + t.x1) / 2 - 0.2;
        let s = S.sa + 1.6;
        while (s < S.sb - 1.6) {
          const sc = track.sample(s);
          const stretch = 1 - sc.curv * nn; // arc length factor at offset nn
          if (rand() < (Q.crowdDensity || 0.9) * (0.88 + 0.12 * (t.tier === 0 ? 1 : 0.9))) {
            const x = sc.x + sc.lx * (nn + (rand() - 0.5) * 0.4), z = sc.z + sc.lz * (nn + (rand() - 0.5) * 0.4);
            fans.push({ x, y: wallTop(s) + t.y, z, yaw: sc.theta + Math.PI / 2 + (rand() - 0.5) * 0.25, col: fanColors(rand), sc: 0.88 + rand() * 0.24 });
          }
          s += (CAR_SP + (rand() - 0.5) * 0.3) / stretch;
        }
      }
    }
    if (!geos.length) continue;
    const g = merge(geos);
    const mesh = new THREE.Mesh(g, mats.concrete);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'stand-' + c0;
    scene.add(mesh);
    const chunk = { mesh, near: null, far: null, center: new THREE.Vector3(), radius: 0 };
    g.computeBoundingSphere();
    chunk.center.copy(g.boundingSphere.center); chunk.radius = g.boundingSphere.radius;
    if (fans.length && (Q.crowdDensity || 0) > 0) {
      const far = new THREE.InstancedMesh(crowdFar, crowdMatFar, fans.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
      fans.forEach((f, i) => {
        e.set(0, f.yaw, 0); q.setFromEuler(e); v.set(f.x, f.y, f.z); sc.set(f.sc, f.sc, f.sc);
        far.setMatrixAt(i, m4.compose(v, q, sc));
        far.setColorAt(i, col.setRGB(f.col[0], f.col[1], f.col[2]));
      });
      far.computeBoundingSphere();
      far.castShadow = false; far.receiveShadow = true; far.name = 'crowd-far-' + c0;
      far.userData.noStaticShadow = true;
      scene.add(far);
      chunk.far = far;
      if (Q.crowdRange > 0) {
        const near = new THREE.InstancedMesh(crowdNear, crowdMatNear, fans.length);
        near.instanceMatrix = far.instanceMatrix; near.instanceColor = far.instanceColor;
        near.boundingSphere = far.boundingSphere;
        near.castShadow = Q.name === 'high' || Q.name === 'ultra'; near.receiveShadow = true; near.visible = false; near.name = 'crowd-near-' + c0;
        near.userData.noStaticShadow = true;
        scene.add(near);
        chunk.near = near;
      }
      totalFans += fans.length;
    }
    chunks.push(chunk);
  }
  ctx.stats.fans = totalFans;
  if (glassGeos.length) {
    const gm = new THREE.Mesh(merge(glassGeos), suiteGlassMaterial(mats));
    gm.name = 'suite-glass'; gm.receiveShadow = true;
    scene.add(gm);
  }
  ctx.stands = { sections, chunks, n0, wallTop, profileFor, cfgAt };

  // per-frame LOD + animation
  ctx.updaters.push((dt, time, camera) => {
    crowdUniforms.uTime.value = time;
    crowdUniforms.uWave.value = (time * 0.09) % (Math.PI * 2);
    if (!camera) return;
    crowdUniforms.uCamPos.value.copy(camera.position);
    const range = crowdUniforms.uNearRange.value;
    for (const ch of chunks) {
      if (!ch.far) continue;
      const d = camera.position.distanceTo(ch.center) - ch.radius;
      const near = ch.near && d < range;
      if (ch.near) ch.near.visible = near;
      ch.far.visible = true; // far impostors stay on; near meshes hide their own far twins in-shader
    }
  });
  (ctx.qualityHooks ||= []).push((nq) => { crowdUniforms.uNearRange.value = nq.crowdRange || 0; });

  buildPressBox(ctx, sections, n0, wallTop, profileFor);
  buildLightTowers(ctx);
  buildFacades(ctx);
  buildFasciaAds(ctx);
  buildFlags(ctx);
}

function sameCfg(a, b) {
  if (!a || !b) return false;
  return a.R1 === b.R1 && a.R2 === b.R2 && a.suites === b.suites && a.rise1 === b.rise1;
}

// planar cap closing the profile at s (dir: +1 = cap faces -s, i.e. section starts here)
function capGeo(track, s, n0, prof, baseY, dir, color) {
  const c = track.sample(s);
  const by = baseY(s);
  const pts2 = prof.pts.map(([dn, y]) => new THREE.Vector2(dn, y));
  // close along the bottom
  const contour = pts2.slice();
  contour.push(new THREE.Vector2(pts2[pts2.length - 1].x, -16), new THREE.Vector2(0, -16));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  const pos = [], nor = [];
  const fx = c.tx * -dir, fz = c.tz * -dir;
  for (const t of tris) for (const i of t) {
    const p = contour[i];
    const nn = n0 + p.x;
    pos.push(c.x + c.lx * nn, by + p.y, c.z + c.lz * nn);
    nor.push(fx, 0, fz);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? v * 0.25 : 0)).filter((_, i) => i % 3 !== 2), 2));
  const col = []; for (let i = 0; i < pos.length / 3; i++) col.push(...color);
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return fixWinding(g);
}

// low wall following the terraces at an aisle (0.3 m thick, 1.0 m above treads)
function dividerGeo(track, s, n0, prof, baseY, color) {
  const top = [];
  for (const t of prof.treads) top.push([t.x0, t.y + 1.0], [t.x1, t.y + 1.0]);
  const bottom = prof.treads.map((t) => [[t.x0, t.y], [t.x1, t.y]]).flat().reverse();
  const contour = top.concat(bottom).map(([a, b]) => new THREE.Vector2(a, b));
  const shape = new THREE.Shape(contour);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false });
  // map shape (x=dn, y=y, z=along s)
  const c = track.sample(s), by = baseY(s);
  const m = new THREE.Matrix4().set(c.lx, 0, c.tx, c.x + c.lx * n0, 0, 1, 0, by, c.lz, 0, c.tz, c.z + c.lz * n0, 0, 0, 0, 1);
  g.applyMatrix4(m);
  const ng = g.index ? g.toNonIndexed() : g; if (ng !== g) g.dispose();
  ng.computeVertexNormals();
  const col = []; for (let i = 0; i < ng.attributes.position.count; i++) col.push(...color);
  ng.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return ng;
}

// ------------------------------------------------------------------ fans
function fanPalette() {
  const pal = [
    ['#f2f2ee', 9], ['#151618', 7], ['#a9adb2', 8], ['#6d7277', 4], ['#b3121c', 6], ['#d23a2a', 3], ['#1d4ed8', 5], ['#0a6fc2', 4],
    ['#13325c', 3], ['#f6c400', 4], ['#ff7a00', 3], ['#2f9e44', 3], ['#1fa7a0', 3], ['#6a3fa0', 2], ['#f08ab1', 2], ['#7cb342', 2],
    ['#8b5a2b', 2], ['#e8d9b0', 2], ['#00b3ff', 2], ['#c8102e', 3],
  ];
  const cols = pal.map(([h, w]) => { const c = new THREE.Color(h); return [[c.r, c.g, c.b], w]; });
  const tot = cols.reduce((a, b) => a + b[1], 0);
  return (r) => {
    let x = r() * tot, pick = cols[0][0];
    for (const [c, w] of cols) { x -= w; if (x <= 0) { pick = c; break; } }
    // per-car brightness / saturation variation (dirt, paint age, sun-faded)
    const k = 0.55 + r() * 0.3, y = 0.2126 * pick[0] + 0.7152 * pick[1] + 0.0722 * pick[2], d = 0.3 + r() * 0.3;
    return pick.map((v) => (v * (1 - d) + y * d) * k);
  };
}

// stylised car (local +Z forward, origin on the ground): 24 triangles, vertex colours = multipliers
// (body = 1 -> tinted by instance colour; glass dark; "eyes" band light like the Cars windshield eyes)
function makeNearCarGeo() {
  const pos = [], col = [], nor = [];
  const B = [1, 1, 1], G = [0.05, 0.06, 0.07], E = [2.2, 2.2, 2.2];
  const q = (a, b, c, d, cc) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1; n = n.map((x) => x / l);
    for (const p of [a, b, c, a, c, d]) { pos.push(...p); col.push(...cc); nor.push(...n); }
  };
  const w = 0.86, zf = 1.95, zr = -1.95, y0 = 0.12, y1 = 0.92, yr = 1.38, wc = 0.74;
  const zw0 = 0.95, zw1 = 0.3, zb1 = -1.0, zb0 = -1.35;
  // lower body (no bottom); quads given CCW seen from outside
  q([-w, y1, zf], [w, y1, zf], [w, y1, zw0], [-w, y1, zw0], B);          // hood
  q([-w, y1, zb0], [w, y1, zb0], [w, y1, zr], [-w, y1, zr], B);          // trunk
  q([-w, y0, zf], [w, y0, zf], [w, y1, zf], [-w, y1, zf], B);            // front
  q([w, y0, zr], [-w, y0, zr], [-w, y1, zr], [w, y1, zr], B);            // back
  q([w, y0, zf], [w, y0, zr], [w, y1, zr], [w, y1, zf], B);              // right
  q([-w, y0, zr], [-w, y0, zf], [-w, y1, zf], [-w, y1, zr], B);          // left
  // cabin
  q([-wc, y1, zw0], [wc, y1, zw0], [wc, yr, zw1], [-wc, yr, zw1], G);    // windshield
  q([-wc, yr, zw1], [wc, yr, zw1], [wc, yr, zb1], [-wc, yr, zb1], B);    // roof
  q([wc, y1, zb0], [-wc, y1, zb0], [-wc, yr, zb1], [wc, yr, zb1], G);    // rear glass
  q([wc, y1, zw0], [wc, y1, zb0], [wc, yr, zb1], [wc, yr, zw1], G);      // side glass
  q([-wc, y1, zb0], [-wc, y1, zw0], [-wc, yr, zw1], [-wc, yr, zb1], G);
  // eyes band on the lower windshield (slightly proud)
  const lerp = (a, b, t) => a + (b - a) * t;
  const ya = lerp(y1, yr, 0.3), yb = lerp(y1, yr, 0.75), za = lerp(zw0, zw1, 0.3) + 0.02, zb = lerp(zw0, zw1, 0.75) + 0.02;
  q([-wc * 0.8, ya, za], [wc * 0.8, ya, za], [wc * 0.8, yb, zb], [-wc * 0.8, yb, zb], E);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function normalizeColor(g, color) {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = color[0]; a[i * 3 + 1] = color[1]; a[i * 3 + 2] = color[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
// impostor: front quad (body + windshield band) + top quad, 4 triangles
function makeFarCarGeo() {
  const pos = [], col = [], nor = [];
  const quad = (a, b, c, d, n, ca, cb) => {
    for (const [p, cc] of [[a, ca], [b, ca], [c, cb], [a, ca], [c, cb], [d, cb]]) { pos.push(...p); col.push(...cc); nor.push(...n); }
  };
  const w = 0.86;
  // front face: bottom body colour -> top dark (windshield) via vertex colours
  quad([-w, 0.25, 1.95], [w, 0.25, 1.95], [w, 1.25, 1.2], [-w, 1.25, 1.2], [0, 0.7, 0.71], [1, 1, 1], [0.12, 0.13, 0.14]);
  // top: hood + roof
  quad([-w, 1.25, 1.2], [w, 1.25, 1.2], [w, 1.15, -1.9], [-w, 1.15, -1.9], [0, 1, 0.03], [0.85, 0.85, 0.85], [0.95, 0.95, 0.95]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return fixWinding(g);
}

function crowdMaterial(mats, U, far) {
  const m = new THREE.MeshStandardMaterial({ name: far ? 'crowd-far' : 'crowd-near', vertexColors: true, roughness: 0.32, metalness: 0.15 });
  const extra = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uWave, uNearRange; uniform vec3 uCamPos; varying float vFlash;
        float fh( float x ) { return fract( sin( x * 12.9898 ) * 43758.5453 ); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 ip = vec3( instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2] );
          float id = float( gl_InstanceID ) + ip.x * 0.37;
          float ang = atan( ip.z, ip.x );
          float dw = mod( ang - uWave + 9.42477, 6.28318 ) - 3.14159;
          float wave = exp( -dw * dw * 90.0 );
          transformed.y += 0.05 * sin( uTime * ( 2.0 + fh( id ) * 3.0 ) + fh( id + 1.0 ) * 6.28 ) * fh( id + 2.0 ) + wave * 0.55 * smoothstep( 0.3, 1.2, position.y + 0.6 );
          float dc = distance( ip, uCamPos );
          ${far ? 'transformed *= step( uNearRange, dc - 2.0 ) + step( uNearRange, 0.5 ) * 0.0;' : 'transformed *= step( dc, uNearRange );'}
          float fl = fh( id + floor( uTime * 7.0 ) * 0.013 );
          vFlash = step( 0.9993, fl ) * step( 0.6, position.y );
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFlash;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3( 40.0 ) * vFlash;');
  };
  return mats.lit(m, extra, far ? 'crowd-far' : 'crowd-near');
}

// ------------------------------------------------------------------ press box / start-finish tower + flag stand
function buildPressBox(ctx, sections, n0, wallTop, profileFor) {
  const { track, mats, scene } = ctx;
  const main = profileFor({ R1: 17, rise1: 1.45, R2: 15, rise2: 1.85, suites: true });
  const geos = [], glassG = [];
  const s0 = -95, s1 = 95;
  const back = main.back, top = main.top;
  const glassC = colorArr('#26313b'), white = colorArr('#e8e6e1'), blue = colorArr('#1d3f86');
  // 3-storey glass press box sitting on the top rows, set back over the last 6 rows
  const x0 = back + 6 * ROW_D, x1 = back - 2;
  const pb = [[x1, top - 2], [x0, top - 2], [x0, top + 3.5], [x0 + 0.8, top + 3.5], [x0 + 0.8, top + 4.2], [x0, top + 4.2], [x0, top + 8.0], [x0 + 0.8, top + 8.0], [x0 + 0.8, top + 8.7], [x0, top + 8.7], [x0, top + 12.5], [x0 + 2.5, top + 13.2], [x0 + 2.5, top + 14.2], [x1 - 1, top + 14.2], [x1, top - 2]];
  const segCol = (j) => {
    const a = pb[j], b = pb[j + 1];
    if (Math.abs(a[0] - x0) < 1e-3 && Math.abs(b[0] - x0) < 1e-3 && b[1] - a[1] > 3) return glassC;
    if (j >= 10 && j <= 11) return blue;
    return white;
  };
  const g = sweep(track, { s0: track.wrapS(s0), s1: track.wrapS(s0) + (s1 - s0), step: 5, n0, profile: pb, baseY: wallTop, segColor: segCol, flipFaces: true });
  geos.push(g);
  for (let j = 0; j < pb.length - 1; j++) {
    if (segCol(j) !== glassC) continue;
    glassG.push(sweep(track, { s0: track.wrapS(s0), s1: track.wrapS(s0) + (s1 - s0), step: 5, n0: n0 + 0.04, profile: [pb[j], pb[j + 1]], baseY: wallTop, color: [1, 1, 1], flipFaces: true, uScale: 0.25, vScale: 0.25 }));
  }
  geos.push(capGeo(track, track.wrapS(s0), n0, { pts: pb.slice(0, -1) }, wallTop, 1, white));
  geos.push(capGeo(track, track.wrapS(s1), n0, { pts: pb.slice(0, -1) }, wallTop, -1, white));
  // flag stand over the outside wall at the line
  {
    const c = track.sample(0);
    const wt = wallTop(0);
    const yaw = c.theta;
    const nn = track.outerN + 1.2;
    const px = c.x + c.lx * nn, pz = c.z + c.lz * nn;
    geos.push(boxGeo(3.2, 2.4, 2.4, mat(px, wt + 4.4, pz, yaw), white, 0.5));
    geos.push(boxGeo(3.4, 0.25, 2.8, mat(px, wt + 5.7, pz, yaw), blue, 0.5));
    for (const dx of [-1.4, 1.4]) {
      const ox = c.tx * dx, oz = c.tz * dx;
      const bx = c.x + c.lx * (track.outerN - 0.9) + ox, bz = c.z + c.lz * (track.outerN - 0.9) + oz;
      geos.push(boxGeo(0.25, 4.4, 0.25, mat(bx, wt + 1.2, bz, yaw), white, 0.5));
    }
  }
  const m = new THREE.Mesh(merge(geos), mats.painted);
  m.castShadow = true; m.receiveShadow = true; m.name = 'press-box';
  scene.add(m);
  if (glassG.length) { const gm = new THREE.Mesh(merge(glassG), suiteGlassMaterial(mats)); gm.name = 'press-box-glass'; scene.add(gm); }
}

// ------------------------------------------------------------------ light towers behind the stands
function buildLightTowers(ctx) {
  const { track, mats, scene, stands } = ctx;
  const L = track.length;
  const poles = [];
  const spacing = 150;
  for (let s = 20; s < L; s += spacing) {
    const sec = stands.sections.find((S) => s >= S.sa && s < S.sb);
    if (!sec || !sec.prof) continue;
    const n = stands.n0 + sec.prof.back - 4;
    const p = track.worldFromTrack(s, n);
    const h = stands.wallTop(s) + sec.prof.top + 16;
    poles.push({ x: p.x, z: p.z, h, yaw: p.theta });
  }
  const steel = colorArr('#9a9ea3');
  const geos = [], heads = [];
  for (const P of poles) {
    geos.push(boxGeo(0.9, P.h, 0.9, mat(P.x, P.h / 2, P.z, P.yaw), steel, 0));
    // lamp frame facing the track (+n = local +X)
    geos.push(boxGeo(0.5, 5.2, 9.0, mat(P.x + 0.2, P.h + 2.2, P.z, P.yaw), colorArr('#5a5e63'), 0));
    const head = new THREE.PlaneGeometry(8.4, 4.6, 1, 1);
    head.rotateY(Math.PI / 2); // faces +X
    head.applyMatrix4(mat(P.x, P.h + 2.2, P.z, P.yaw));
    head.translate(Math.cos(P.yaw) * 0.47, 0, -Math.sin(P.yaw) * 0.47);
    heads.push(head);
  }
  if (!poles.length) return;
  const m = new THREE.Mesh(merge(geos), mats.metal);
  m.castShadow = true; m.name = 'light-towers';
  scene.add(m);
  const hm = new THREE.MeshStandardMaterial({ name: 'lamp-heads', color: 0x222222, emissive: 0xfff4e0, emissiveIntensity: 6, roughness: 0.3, map: lampTexture() });
  hm.emissiveMap = hm.map;
  const hg = merge(heads);
  const hmesh = new THREE.Mesh(hg, hm);
  hmesh.name = 'lamp-heads';
  scene.add(hmesh);
}

function lampTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#1a1a1a'; x.fillRect(0, 0, 128, 64);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
    const g = x.createRadialGradient(8 + i * 16, 8 + j * 16, 1, 8 + i * 16, 8 + j * 16, 7);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#fff1d0'); g.addColorStop(1, '#333333');
    x.fillStyle = g; x.beginPath(); x.arc(8 + i * 16, 8 + j * 16, 6.5, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ------------------------------------------------------------------ Coliseum-style arcade on the outer facades
export function buildFacades(ctx) {
  const { track, mats, scene } = ctx;
  const { sections, n0, wallTop } = ctx.stands;
  const tex = arcadeTexture();
  ctx.disposables.push(tex);
  const geos = [];
  for (const S of sections) {
    if (!S.prof) continue;
    const back = S.prof.back - 0.04, top = S.prof.top;
    const mid = track.sample((S.sa + S.sb) / 2);
    const stretch = 1 - mid.curv * (n0 + back);
    geos.push(sweep(track, {
      s0: S.sa, s1: S.sb, step: 5.5, n0, baseY: wallTop, flipFaces: true,
      profile: [[back, top], [back, -14]], color: [1, 1, 1], uScale: -stretch / 8, vScale: 1 / 64,
    }));
  }
  const m = mats.lit(new THREE.MeshStandardMaterial({ name: 'arcade', map: tex, roughness: 0.88, color: 0xffffff }), null, 'arcade');
  const mesh = new THREE.Mesh(merge(geos), m);
  mesh.name = 'stand-facades'; mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.userData.noStaticShadow = true;
  scene.add(mesh);
  buildPeristyle(ctx);
}

function arcadeTexture() {
  const W = 256, H = 2048, ppm = 32; // 8 m x 64 m tile, v = 0 at the top (flipY = false)
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const stone = '#cfc5b1', stoneD = '#b9ae98', shadow = '#2c2a28', inner = '#4a4640';
  x.fillStyle = stone; x.fillRect(0, 0, W, H);
  // cornice
  x.fillStyle = '#e2dac8'; x.fillRect(0, 0, W, 1.2 * ppm);
  x.fillStyle = stoneD; x.fillRect(0, 1.2 * ppm, W, 0.25 * ppm);
  const storey = 9.5;
  for (let k = 0; k < 7; k++) {
    const y0 = (2 + k * storey) * ppm;
    // horizontal band
    x.fillStyle = '#ddd3bf'; x.fillRect(0, y0, W, 0.8 * ppm);
    x.fillStyle = stoneD; x.fillRect(0, y0 + 0.8 * ppm, W, 0.15 * ppm);
    // arch opening 4.8 m wide, 7.2 m tall
    const aw = 4.8 * ppm, ah = 7.2 * ppm, ax = (W - aw) / 2, ay = y0 + 1.6 * ppm;
    x.fillStyle = shadow;
    x.beginPath(); x.moveTo(ax, ay + ah); x.lineTo(ax, ay + aw / 2); x.arc(W / 2, ay + aw / 2, aw / 2, Math.PI, 0); x.lineTo(ax + aw, ay + ah); x.closePath(); x.fill();
    // interior hint: ramp / lit ceiling
    const g = x.createLinearGradient(0, ay, 0, ay + ah); g.addColorStop(0, '#1d1c1b'); g.addColorStop(0.7, inner); g.addColorStop(1, '#5a554d');
    x.fillStyle = g; x.fillRect(ax + 6, ay + aw / 2, aw - 12, ah - aw / 2);
    // pilasters
    x.fillStyle = '#d8cfbb'; x.fillRect(0, y0 + 0.95 * ppm, 0.5 * ppm, storey * ppm - 1); x.fillRect(W - 0.5 * ppm, y0 + 0.95 * ppm, 0.5 * ppm, storey * ppm - 1);
    x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0.5 * ppm, y0 + 0.95 * ppm, 3, storey * ppm - 1);
    // keystone
    x.fillStyle = '#e6decb'; x.fillRect(W / 2 - 0.35 * ppm, ay - 0.1 * ppm, 0.7 * ppm, 0.9 * ppm);
  }
  // weathering streaks
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(60,50,40,${0.03 + Math.random() * 0.05})`; x.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 4, 40 + Math.random() * 200); }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  return t;
}

// LA-Memorial-Coliseum-style peristyle entrance behind the main grandstand: a tall central triumphal arch
// flanked by 7 smaller arches each side, with a cauldron on top.
function buildPeristyle(ctx) {
  const { track, mats, scene } = ctx;
  const { sections, n0 } = ctx.stands;
  const S = sections.find((x) => x.prof && 0 >= x.sa && 0 < x.sb) || sections[0];
  const nBack = n0 + S.prof.back;
  const c = track.sample(0);
  const nP = nBack - 34;
  const px = c.x + c.lx * nP, pz = c.z + c.lz * nP;
  const yaw = c.theta; // local +X = track left (towards the stands), local Z = along the track
  const W = 150, H = 32, T = 5;
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, 0); shape.lineTo(W / 2, 0); shape.lineTo(W / 2, H); shape.lineTo(-W / 2, H); shape.closePath();
  const arch = (cx, w, h) => {
    const p = new THREE.Path();
    p.moveTo(cx - w / 2, 0.01); p.lineTo(cx + w / 2, 0.01); p.lineTo(cx + w / 2, h - w / 2);
    p.absarc(cx, h - w / 2, w / 2, 0, Math.PI, false);
    p.lineTo(cx - w / 2, 0.01);
    return p;
  };
  shape.holes.push(arch(0, 15, 25));
  for (let k = 1; k <= 7; k++) for (const sgn of [-1, 1]) shape.holes.push(arch(sgn * (7.5 + 2.6 + (k - 0.5) * 8.4), 5.6, 15));
  const g = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -T / 2);
  // shape X -> along the track (local Z), shape Y -> up, extrude -> across (local X)
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0));
  g.applyMatrix4(m);
  g.applyMatrix4(mat(px, 0, pz, yaw));
  const ng = g.toNonIndexed(); g.dispose();
  ng.computeVertexNormals();
  const n = ng.attributes.position.count, col = new Float32Array(n * 3);
  const cc = colorArr('#d6cbb4');
  for (let i = 0; i < n; i++) col.set(cc, i * 3);
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const uvs = ng.attributes.uv.array; for (let i = 0; i < uvs.length; i++) uvs[i] *= 0.25;
  const parts = [ng];
  // cornice, cauldron pedestal + bowl
  parts.push(boxGeo(T + 1.2, 1.4, W + 2, mat(px, H + 0.7, pz, yaw), colorArr('#e3dac6'), 0.25));
  parts.push(boxGeo(6, 5, 6, mat(px, H + 3.9, pz, yaw), colorArr('#d6cbb4'), 0.25));
  const bowl = new THREE.CylinderGeometry(3.6, 1.6, 3.0, 16, 1).translate(px, H + 7.9, pz);
  parts.push(normalizeColor(bowl, colorArr('#9a8458')));
  const mesh = new THREE.Mesh(merge(parts.map((p) => { for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) p.deleteAttribute(k); if (!p.attributes.uv) p.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.attributes.position.count * 2), 2)); return p; })), mats.concrete);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'peristyle';
  scene.add(mesh);
  // Olympic-style flame
  const flame = new THREE.Mesh(new THREE.ConeGeometry(2.4, 7, 10, 1, true).translate(px, H + 12.5, pz),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 2.6, 0.6), transparent: true, opacity: 0.85, depthWrite: false }));
  flame.name = 'cauldron-flame';
  scene.add(flame);
  ctx.updaters.push((dt, t) => { flame.scale.set(1 + 0.08 * Math.sin(t * 9.1), 1 + 0.12 * Math.sin(t * 6.3 + 1), 1 + 0.08 * Math.cos(t * 7.7)); flame.position.y = -(H + 12.5) * (flame.scale.y - 1); });
}

// ------------------------------------------------------------------ ribbon boards on the tier fronts (sign atlas)
function buildFasciaAds(ctx) {
  const { track, mats, scene, signs } = ctx;
  if (!signs) return;
  const { sections, n0, wallTop } = ctx.stands;
  const pos = [], uv = [], nor = [];
  const cells = signs.cells, ban = signs.banners;
  let k = 0;
  for (const S of sections) {
    if (!S.prof) continue;
    for (const f of S.prof.fascia) {
      const nn = n0 + f.dn + 0.03;
      const span = S.sb - S.sa;
      const panel = f.kind === 'banner' ? span / 2 : 11;
      const nP = Math.max(1, Math.round(span / panel));
      for (let p = 0; p < nP; p++) {
        const sa = S.sa + (span * p) / nP + 0.15, sb = S.sa + (span * (p + 1)) / nP - 0.15;
        let cell;
        if (f.kind === 'banner') cell = [ban.lais, ban.pistoncup, ban.lightyear, ban.tiebreaker, ban.dinoco, ban.welcome][k % 6];
        else cell = cells[(k * 5 + 3) % cells.length];
        k++;
        const sub = 3;
        for (let i = 0; i < sub; i++) {
          const s0 = sa + ((sb - sa) * i) / sub, s1 = sa + ((sb - sa) * (i + 1)) / sub;
          const A = track.sample(s0), B = track.sample(s1);
          const ya = wallTop(s0), yb = wallTop(s1);
          const ua = cell.u1 - ((cell.u1 - cell.u0) * i) / sub, ub = cell.u1 - ((cell.u1 - cell.u0) * (i + 1)) / sub;
          const P = (c, y) => [c.x + c.lx * nn, y, c.z + c.lz * nn];
          const a0 = P(A, ya + f.y0), a1 = P(A, ya + f.y1), b0 = P(B, yb + f.y0), b1 = P(B, yb + f.y1);
          for (const [pp, u, v, c] of [[a0, ua, cell.v0, A], [b0, ub, cell.v0, B], [a1, ua, cell.v1, A], [a1, ua, cell.v1, A], [b0, ub, cell.v0, B], [b1, ub, cell.v1, B]]) {
            pos.push(...pp); uv.push(u, v); nor.push(c.lx, 0, c.lz);
          }
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  fixWinding(g);
  const m = mats.lit(new THREE.MeshStandardMaterial({ name: 'fascia-ads', map: signs.texture, roughness: 0.55, emissive: 0xffffff, emissiveMap: signs.texture, emissiveIntensity: 0.12, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), null, 'fascia-ads');
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'fascia-ads'; mesh.receiveShadow = true; mesh.userData.noStaticShadow = true;
  scene.add(mesh);
}

// tinted reflective curtain-wall glass with mullions (uv in metres/4 from the sweep)
let _suiteGlass = null;
function suiteGlassMaterial(mats) {
  if (_suiteGlass && _suiteGlass.userData.mats === mats) return _suiteGlass;
  const m = new THREE.MeshStandardMaterial({ name: 'suite-glass', color: 0x2a3540, roughness: 0.08, metalness: 0.0, envMapIntensity: 1.4 });
  mats.lit(m, (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vUvG;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec2 g = vUvG * 4.0;                // metres
          vec2 f = abs( fract( g / vec2( 1.6, 2.2 ) ) - 0.5 );
          float aa = fwidth( g.x ) + 0.01;
          float mull = 1.0 - smoothstep( 0.475 - aa, 0.49, max( f.x, f.y ) * 1.0 );
          float mullion = 1.0 - mull;
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.32, 0.33, 0.35 ), mullion );
          glassMask = mull;
          // occasional lit / curtained suites
          float h = fract( sin( dot( floor( g / vec2( 4.8, 4.4 ) ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
          diffuseColor.rgb += mull * vec3( 0.25, 0.22, 0.17 ) * step( 0.82, h );
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( 0.6, 0.06, glassMask );');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() {\n float glassMask = 1.0;');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vUvG;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvUvG = uv;');
  }, 'suite-glass');
  m.userData.mats = mats;
  _suiteGlass = m;
  return m;
}

// ------------------------------------------------------------------ flags on the grandstand rims (vertex-shader flutter)
export function buildFlags(ctx) {
  const { track, mats, scene } = ctx;
  const { sections, n0, wallTop } = ctx.stands;
  // flag atlas 4 x 2 cells
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const c = cv.getContext('2d');
  const cell = (i, fn) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 256; c.save(); c.translate(x, y); fn(); c.restore(); };
  const txt = (t, col, size, y = 128) => { c.fillStyle = col; c.font = `italic 900 ${size}px Impact, Arial Black, Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 128, y); };
  cell(0, () => { c.fillStyle = '#0f2a6b'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#c8102e'; c.fillRect(0, 200, 256, 56); txt('PISTON', '#f2b705', 62, 90); txt('CUP', '#f2b705', 74, 150); });
  cell(1, () => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 256); txt('LAIS', '#c8102e', 96); });
  cell(2, () => { c.fillStyle = '#1b3f94'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#f6c400'; c.fillRect(0, 30, 256, 14); c.fillRect(0, 212, 256, 14); txt('LIGHTYEAR', '#f6c400', 44); });
  cell(3, () => { c.fillStyle = '#0a6fc2'; c.fillRect(0, 0, 256, 256); txt('DINOCO', '#ffffff', 58); });
  cell(4, () => { c.fillStyle = '#c8102e'; c.fillRect(0, 0, 256, 256); txt('RUST-EZE', '#f5b700', 52); });
  cell(5, () => { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { c.fillStyle = (i + j) % 2 ? '#111111' : '#f4f4f4'; c.fillRect(i * 32, j * 32, 32, 32); } });
  cell(6, () => { c.fillStyle = '#2f9e44'; c.fillRect(0, 0, 256, 256); txt('htB', '#ffd43b', 90); });
  cell(7, () => { c.fillStyle = '#f2b705'; c.fillRect(0, 0, 256, 256); txt('95', '#c8102e', 120); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  ctx.disposables.push(tex);
  const windYaw = Math.atan2(1, 0.25); // flags stream towards +x (east), sun/wind from the west
  const pos = [], uv = [], nor = [], fl = [];
  const poles = [];
  let k = 0;
  const addFlag = (x, y, z, scale = 1) => {
    const len = 3.2 * scale, h = 2.0 * scale, NX = 8, NY = 2;
    const ci = k % 8, cu = (ci % 4) / 4, cvv = 1 - Math.floor(ci / 4) / 2;
    const cs = Math.cos(windYaw), sn = Math.sin(windYaw);
    const ph = k * 1.7;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
      const quad = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]];
      for (const [a, b] of quad) {
        const lx = (a / NX) * len, ly = (b / NY) * h;
        // local x along wind (yaw), y up
        pos.push(x + lx * sn, y - ly, z + lx * cs);
        uv.push(cu + (a / NX) * 0.25, cvv - 0.5 + (1 - b / NY) * 0.5 * 1.0);
        nor.push(cs, 0, -sn);
        fl.push(a / NX, ph, len);
      }
    }
    poles.push(boxGeo(0.08, 7 * scale, 0.08, mat(x, y - 7 * scale + 0.3 + 2.2 * scale - 2.2 * scale, z, 0), [0.75, 0.75, 0.75], 0));
    k++;
  };
  for (const S of sections) {
    if (!S.prof) continue;
    const step = S.c.kind === 'main' ? 22 : 44;
    for (let s = S.sa + 3; s < S.sb; s += step) {
      const nn = n0 + S.prof.back + 0.6;
      const c0 = track.sample(s);
      const top = wallTop(s) + S.prof.top + 7.2;
      addFlag(c0.x + c0.lx * nn, top, c0.z + c0.lz * nn, S.c.kind === 'main' ? 1.0 : 0.85);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aFlag', new THREE.Float32BufferAttribute(fl, 3));
  const U = { uTime: { value: 0 } };
  ctx.updaters.push((dt, t) => { U.uTime.value = t; });
  const m = mats.lit(new THREE.MeshStandardMaterial({ name: 'flags', map: tex, side: THREE.DoubleSide, roughness: 0.75 }), (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute vec3 aFlag;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float u = aFlag.x, ph = aFlag.y, len = aFlag.z;
          float w = sin( u * 7.0 - uTime * 7.5 + ph ) * 0.28 + sin( u * 13.0 - uTime * 11.0 + ph * 1.3 ) * 0.08;
          float amp = u * len * 0.35;
          vec3 side = normalize( vec3( objectNormal.x, 0.0, objectNormal.z ) );
          transformed += side * w * amp;
          transformed.y -= u * u * 0.25 * len * ( 0.6 + 0.4 * sin( uTime * 0.7 + ph ) );
        }`);
  }, 'flags');
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'flags'; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData.noStaticShadow = true;
  g.computeBoundingSphere();
  scene.add(mesh);
  const pm = new THREE.Mesh(merge(poles), mats.metal);
  pm.name = 'flag-poles'; pm.castShadow = true;
  scene.add(pm);
  ctx.stats.flags = k;
}
