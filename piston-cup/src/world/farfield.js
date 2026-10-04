// Far field: land out to 55 km (LA basin land use), San Gabriel-style range to the north, Santa Ana hills to the
// south-east, low hills to the west, and a downtown-LA skyline cluster ~15 km to the WSW.
// Geometry is stored in real metres but drawn camera-relative scaled by K (so it fits any far plane >= 5 km)
// with depth test/write off and a painter's order (outer rings first). Everything nearer is drawn over it.
// Haze uses the true distance, so it matches the sky at the horizon and the near ground at ~1.9 km.
import * as THREE from 'three';
import { aerialGLSL } from './atmosphere.js';
import { TERRAIN_GLSL, LANDUSE_GLSL } from './shaderlib.js';
import { vnoise, rng, smoothstep } from './util.js';

const K = 0.075;
const RMAX = 55000;

export function buildFarField(ctx) {
  const { scene, sky, sunDir, mats } = ctx;
  const T = mats.T;
  const E = sky.skyIrradiance;
  const sunRad = sky.sunColor.clone().multiplyScalar(sky.sunIntensity);
  const uniforms = {
    uK: { value: K },
    uSunDir: { value: sunDir.clone() },
    uSunRad: { value: new THREE.Vector3(sunRad.r, sunRad.g, sunRad.b) },
    uSkyE: { value: new THREE.Vector3(E[0], E[1], E[2]) },
    uGrass: { value: T.grass.map }, uDirt: { value: T.dirt.map }, uNoise: { value: T.noise },
  };
  const aerial = aerialGLSL(sky.aerial, sunDir);
  const common = /* glsl */`
    uniform float uK;
    uniform vec3 uSunDir, uSunRad, uSkyE;
    uniform sampler2D uGrass, uDirt, uNoise;
    ${aerial}
  `;
  const vtx = /* glsl */`
    uniform float uK;
    attribute vec3 color;
    varying vec3 vRel; varying vec3 vW; varying vec3 vN; varying vec3 vCol;
    void main() {
      vec3 rel = position - cameraPosition;
      vRel = rel; vW = position; vN = normal; vCol = color;
      gl_Position = projectionMatrix * viewMatrix * vec4( cameraPosition + rel * uK, 1.0 );
    }`;

  // ------------------------------------------------------------------ terrain + mountains (one polar mesh)
  const terrainGeo = buildPolarTerrain();
  const tmat = new THREE.ShaderMaterial({
    name: 'farfield-terrain', uniforms, depthTest: false, depthWrite: false, fog: false,
    vertexShader: vtx,
    fragmentShader: /* glsl */`
      ${common}
      varying vec3 vRel; varying vec3 vW; varying vec3 vN; varying vec3 vCol;
      ${TERRAIN_GLSL}
      ${LANDUSE_GLSL}
      void main() {
        vec3 N = normalize( vN );
        float r = length( vW.xz );
        vec3 alb; float rough;
        landUse( vW, r, alb, rough );
        // mountains: chaparral / rock / dry grass by slope & height (vCol.r = mountain weight)
        float mw = vCol.r;
        if ( mw > 0.0 ) {
          vec4 nz = texture2D( uNoise, vW.xz * 0.00009 );
          vec4 nz2 = texture2D( uNoise, vW.xz * 0.0011 );
          float slope = 1.0 - N.y;
          vec3 chap = vec3( 0.085, 0.09, 0.06 ) * ( 0.75 + 0.5 * nz2.g );
          vec3 dryg = vec3( 0.32, 0.26, 0.17 ) * ( 0.8 + 0.4 * nz.b );
          vec3 rock = vec3( 0.30, 0.28, 0.26 );
          vec3 m = mix( dryg, chap, smoothstep( 0.35, 0.65, nz2.r + vW.y / 3000.0 ) );
          m = mix( m, rock, smoothstep( 0.55, 0.85, slope + nz.a * 0.3 ) );
          alb = mix( alb, m, mw );
        }
        float ndl = max( dot( N, uSunDir ), 0.0 );
        // soft terrain self-shadow approximation for low sun on steep back-faces
        vec3 sky = uSkyE * ( 0.5 + 0.5 * N.y );
        vec3 col = alb * ( uSunRad * ndl + sky ) / 3.14159265;
        col = applyAerial( col, vRel, cameraPosition.y );
        // fade the outer rim into the horizon sky
        float dist = length( vRel );
        col = mix( col, aerialInscatter( normalize( vRel ) ), smoothstep( RMAXF * 0.7, RMAXF, dist ) );
        gl_FragColor = vec4( col, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace(/RMAXF/g, RMAX.toFixed(1)),
  });
  const terrain = new THREE.Mesh(terrainGeo, tmat);
  terrain.frustumCulled = false; terrain.renderOrder = -999; terrain.name = 'farfield-terrain';
  terrain.matrixAutoUpdate = false;
  scene.add(terrain);

  // ------------------------------------------------------------------ skyline
  const skyGeo = buildSkyline();
  const smat = new THREE.ShaderMaterial({
    name: 'farfield-skyline', uniforms, depthTest: false, depthWrite: false, fog: false,
    vertexShader: vtx,
    fragmentShader: /* glsl */`
      ${common}
      varying vec3 vRel; varying vec3 vW; varying vec3 vN; varying vec3 vCol;
      void main() {
        vec3 N = normalize( vN );
        // vCol: r = base albedo, g = glassiness, b = window band phase
        float floors = fract( vW.y / 3.9 + vCol.b * 7.0 );
        float band = smoothstep( 0.35, 0.45, floors ) * ( 1.0 - smoothstep( 0.85, 0.95, floors ) );
        vec3 alb = vec3( vCol.r ) * vec3( 0.95, 0.97, 1.0 );
        vec3 refl = mix( uSkyE / 3.14159265 * 0.9, uSunRad / 3.14159265 * 0.1, 0.1 ) * vCol.g * band * ( 1.0 - N.y );
        float ndl = max( dot( N, uSunDir ), 0.0 );
        vec3 col = alb * ( uSunRad * ndl + uSkyE * ( 0.55 + 0.45 * N.y ) ) / 3.14159265 * ( 1.0 - 0.45 * band * vCol.g ) + refl;
        col = applyAerial( col, vRel, cameraPosition.y );
        gl_FragColor = vec4( col, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const skyline = new THREE.Mesh(skyGeo, smat);
  skyline.frustumCulled = false; skyline.renderOrder = -998; skyline.name = 'farfield-skyline';
  skyline.matrixAutoUpdate = false;
  scene.add(skyline);
  return { terrain, skyline, K };
}

// ------------------------------------------------------------------ geometry builders
function ridged(x, z, seed) {
  // ridged multifractal from tileable value noise (huge period => effectively non-tiling)
  let s = 0, a = 0.5, f = 1, w = 1;
  for (let o = 0; o < 6; o++) {
    const n = 1 - Math.abs(vnoise(x * f, z * f, 4096, 4096, seed + o) * 2 - 1);
    const v = n * n * w;
    s += v * a; w = Math.min(1, v * 1.8); a *= 0.5; f *= 2.03;
  }
  return s;
}
function fbm2(x, z, seed, oct = 5) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let o = 0; o < oct; o++) { s += vnoise(x * f, z * f, 4096, 4096, seed + o) * a; n += a; a *= 0.5; f *= 2.1; }
  return s / n;
}

// bearing (deg, 0 = north = -z, 90 = east = +x) -> unit xz
const dirOf = (bDeg) => { const b = (bDeg * Math.PI) / 180; return [Math.sin(b), -Math.cos(b)]; };
const angDiff = (a, b) => { let d = ((a - b) % 360 + 540) % 360 - 180; return d; };

function mountainHeight(x, z) {
  const r = Math.hypot(x, z);
  const bearing = ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360;
  let h = 0;
  const ranges = [
    // [centre bearing, half-width deg, front distance m, depth m, peak height m, seed]
    [355, 80, 17000, 16000, 2350, 11],   // San Gabriel range (north)
    [70, 25, 24000, 14000, 1500, 23],    // San Bernardino foothills (NE)
    [150, 40, 30000, 12000, 1450, 37],   // Santa Ana mountains (SE)
    [215, 30, 21000, 9000, 420, 51],     // Puente / Chino hills (SW)
    [285, 32, 30000, 12000, 650, 63],    // Hollywood / Santa Monica hills (W)
  ];
  for (const [cb, hw, d0, depth, peak, seed] of ranges) {
    const db = Math.abs(angDiff(bearing, cb));
    if (db > hw + 15) continue;
    const wb = smoothstep(hw + 15, hw - 10, db);
    const front = d0 * (1 + 0.15 * (fbm2(bearing / 40, seed, seed) - 0.5));
    if (r < front - 3000) continue;
    const t = (r - front) / depth;
    const prof = smoothstep(-0.12, 0.25, t) * (1 - smoothstep(0.7, 1.4, t));
    const rd = ridged(x / 9000, z / 9000, seed);
    const large = 0.55 + 0.45 * fbm2(x / 30000, z / 30000, seed + 5);
    h = Math.max(h, peak * wb * prof * large * (0.35 + 0.95 * rd));
  }
  return h;
}

function buildPolarTerrain() {
  const NA = 480;
  const radii = [];
  for (let r = 250; r < RMAX; r *= 1.1) radii.push(r);
  radii.push(RMAX);
  const NR = radii.length;
  const pos = new Float32Array((NA + 1) * NR * 3), col = new Float32Array((NA + 1) * NR * 3);
  for (let j = 0; j < NR; j++) for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * Math.PI * 2, r = radii[j];
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = mountainHeight(x, z);
    const k = (j * (NA + 1) + i) * 3;
    pos[k] = x; pos[k + 1] = h - 0.3; pos[k + 2] = z;
    col[k] = smoothstep(15, 180, h); col[k + 1] = 0; col[k + 2] = 0;
  }
  // painter's order: outer rings first
  const idx = [];
  for (let j = NR - 2; j >= 0; j--) for (let i = 0; i < NA; i++) {
    const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  // centre cap
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // ensure upward normals
  const nr = g.attributes.normal.array;
  for (let i = 1; i < nr.length; i += 3) if (nr[i] < 0) { nr[i - 1] *= -1; nr[i] *= -1; nr[i + 1] *= -1; }
  return g;
}

function buildSkyline() {
  const r = rng(909);
  const towers = [];
  // downtown cluster at bearing ~255 deg, 15 km
  const [dx, dz] = dirOf(258);
  const cx = dx * 15500, cz = dz * 15500;
  for (let i = 0; i < 55; i++) {
    const rad = Math.pow(r(), 0.7) * 1100;
    const a = r() * Math.PI * 2;
    const x = cx + Math.cos(a) * rad * 0.8, z = cz + Math.sin(a) * rad;
    const core = 1 - rad / 1100;
    const h = 40 + Math.pow(r(), 1.6) * 230 * (0.4 + core) + (i < 3 ? 120 : 0);
    towers.push({ x, z, w: 28 + r() * 32, d: 28 + r() * 30, h, alb: 0.18 + r() * 0.3, glass: r() < 0.6 ? 0.8 : 0.15, ph: r() });
  }
  // scattered mid-rises (Century City / Glendale / Ontario) at other bearings
  for (const [b, dist, n, maxH] of [[272, 21000, 14, 150], [292, 17000, 8, 90], [235, 12000, 6, 60], [95, 9000, 6, 45], [182, 8000, 5, 40]]) {
    const [ux, uz] = dirOf(b);
    for (let i = 0; i < n; i++) {
      const x = ux * dist + (r() - 0.5) * 1600, z = uz * dist + (r() - 0.5) * 1600;
      towers.push({ x, z, w: 25 + r() * 30, d: 25 + r() * 30, h: 20 + r() * maxH, alb: 0.25 + r() * 0.3, glass: r() < 0.4 ? 0.7 : 0.1, ph: r() });
    }
  }
  towers.sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z));
  const pos = [], nor = [], col = [];
  const push = (p, n, c) => { pos.push(...p); nor.push(...n); col.push(...c); };
  for (const t of towers) {
    const yaw = Math.atan2(t.x, t.z) + (r() - 0.5) * 0.6;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const corner = (u, v, y) => [t.x + c * u + s * v, y, t.z - s * u + c * v];
    const faces = [
      [[-1, 0], [t.w / 2, 0]], [[1, 0], [-t.w / 2, 0]],
    ];
    const hw = t.w / 2, hd = t.d / 2;
    const quads = [
      { n: [s, 0, c], v: [corner(-hw, hd, 0), corner(hw, hd, 0), corner(hw, hd, t.h), corner(-hw, hd, t.h)] },
      { n: [-s, 0, -c], v: [corner(hw, -hd, 0), corner(-hw, -hd, 0), corner(-hw, -hd, t.h), corner(hw, -hd, t.h)] },
      { n: [c, 0, -s], v: [corner(hw, hd, 0), corner(hw, -hd, 0), corner(hw, -hd, t.h), corner(hw, hd, t.h)] },
      { n: [-c, 0, s], v: [corner(-hw, -hd, 0), corner(-hw, hd, 0), corner(-hw, hd, t.h), corner(-hw, -hd, t.h)] },
      { n: [0, 1, 0], v: [corner(-hw, -hd, t.h), corner(-hw, hd, t.h), corner(hw, hd, t.h), corner(hw, -hd, t.h)] },
    ];
    // only faces facing the venue (origin) – painter's order: sides, then top
    const cc = [t.alb, t.glass, t.ph];
    for (const q of quads) {
      const mx = q.v.reduce((a, p) => a + p[0], 0) / 4, mz = q.v.reduce((a, p) => a + p[2], 0) / 4;
      const toO = [-mx, -mz];
      if (q.n[1] < 0.5 && q.n[0] * toO[0] + q.n[2] * toO[1] <= 0) continue;
      const [a, b, cq, d] = q.v;
      for (const p of [a, b, cq, a, cq, d]) push(p, q.n, cc);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
