// Terrain (infield + outside ground following the track's berm), parking lots, roads/freeway, palms, light
// towers, power lines, blimp.
import * as THREE from 'three';
import { GRASS_GLSL, TERRAIN_GLSL, LANDUSE_GLSL } from './shaderlib.js';

export function buildSurroundings(ctx) {
  buildTerrain(ctx);
  buildExterior(ctx);
}

// ------------------------------------------------------------------------------------------- terrain
export function buildTerrain(ctx) {
  const { track, mats, scene } = ctx;
  const T = mats.T;
  const L = track.length;
  const nIn = ctx.surface.nInnerEnd;
  const P = {};

  // infield: fan from the centre to the inner edge of the track ribbon (shared boundary positions)
  const S = Math.round(L / track.ds);
  {
    const pos = [], idx = [];
    pos.push(0, 0, 0);
    for (let i = 0; i <= S; i++) { track.worldFromTrack((i / S) * L, nIn, P); pos.push(P.x, P.y, P.z); }
    for (let i = 0; i < S; i++) idx.push(0, i + 2, i + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    fixUp(g);
    const m = new THREE.Mesh(g, infieldMaterial(ctx));
    m.name = 'infield-ground'; m.receiveShadow = true;
    scene.add(m);
  }
  // outside: (s, n) grid from the wall outwards, height from the track's berm model then flat
  {
    const ns = [-0.6, -1.5, -3, -5, -7.5, -10.5, -14, -18, -24, -32, -45, -65, -95, -140, -200, -290, -420, -600, -850, -1200, -1650];
    const step = 2; // every 2nd track sample (4 m)
    const SS = Math.floor(S / step);
    const pos = [], idx = [];
    for (let i = 0; i <= SS; i++) {
      const s = (i / SS) * L;
      for (let j = 0; j < ns.length; j++) {
        const n = track.outerN + ns[j];
        track.worldFromTrack(s, n, P);
        pos.push(P.x, Math.max(0, P.y) - (j === 0 ? 0.02 : 0), P.z);
      }
    }
    const W = ns.length;
    for (let i = 0; i < SS; i++) for (let j = 0; j < W - 1; j++) {
      const a = i * W + j, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    fixUp(g);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, outsideMaterial(ctx));
    m.name = 'outside-ground'; m.receiveShadow = true;
    scene.add(m);
    ctx.outerGroundN = track.outerN + ns[ns.length - 1];
  }
}

// make all triangles face up; set flat normals
function fixUp(g) {
  const p = g.attributes.position.array, ix = g.index.array;
  for (let k = 0; k < ix.length; k += 3) {
    const a = ix[k] * 3, b = ix[k + 1] * 3, c = ix[k + 2] * 3;
    const ux = p[b] - p[a], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vz = p[c + 2] - p[a + 2];
    const ny = uz * vx - ux * vz;
    if (ny < 0) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
  }
  if (!g.attributes.normal) {
    const n = new Float32Array(p.length);
    for (let i = 1; i < n.length; i += 3) n[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  }
  g.computeBoundingSphere();
}

function groundMaterial(ctx, name, body) {
  const T = ctx.mats.T;
  const mat = new THREE.MeshStandardMaterial({ name, roughness: 0.95, metalness: 0, normalMap: T.grass.normal, normalScale: new THREE.Vector2(0.8, 0.8) });
  const uniforms = { uGrass: { value: T.grass.map }, uDirt: { value: T.dirt.map }, uNoise: { value: T.noise }, uDirtN: { value: T.dirt.normal } };
  const extra = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;')
      // world-space uv for the normal map
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_NORMALMAP\nvNormalMapUv = ( modelMatrix * vec4( position, 1.0 ) ).xz / 2.5;\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform sampler2D uGrass, uDirt, uNoise, uDirtN;\n' + GRASS_GLSL + TERRAIN_GLSL + LANDUSE_GLSL)
      .replace('#include <map_fragment>', body)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;');
  };
  return ctx.mats.lit(mat, extra, name);
}

function infieldMaterial(ctx) {
  return groundMaterial(ctx, 'infield-ground', /* glsl */`
    vec3 gc; float gRough;
    grassSample( vWPos, gc, gRough );
    diffuseColor.rgb *= gc;
  `);
}

function outsideMaterial(ctx) {
  return groundMaterial(ctx, 'outside-ground', /* glsl */`
    vec3 gc; float gRough;
    landUse( vWPos, length( vWPos.xz ), gc, gRough );
    diffuseColor.rgb *= gc;
  `);
}

// =====================================================================================================
// Parking lots (+ parked cars), access roads, freeway, palms, Lightyear blimp 'Al Oft'
// =====================================================================================================
import { rng as _rng, merge as _merge, boxGeo as _box, mat as _mat, colorArr as _col, makeCanvas as _mc, canvasTexture as _ct } from './util.js';

export function buildExterior(ctx) {
  const lots = buildParking(ctx);
  buildRoads(ctx, lots);
  buildPalms(ctx, lots);
  buildBlimp(ctx);
}

// back edge (n, most negative) of the grandstand at s
function standBackN(ctx, s) {
  const st = ctx.stands;
  if (!st) return ctx.track.outerN - 30;
  const L = ctx.track.length;
  s = ((s % L) + L) % L;
  const sec = st.sections.find((S) => s >= S.sa && s < S.sb);
  return sec && sec.prof ? st.n0 + sec.prof.back : ctx.track.outerN - 30;
}

function buildParking(ctx) {
  const { track, mats, scene, Q } = ctx;
  const r = _rng(2024);
  const lots = [];
  // axis-aligned lots on a 150 x 96 m grid around the venue
  const GX = 150, GZ = 96;
  for (let gx = -9; gx <= 9; gx++) for (let gz = -7; gz <= 7; gz++) {
    const cx = gx * GX, cz = gz * GZ;
    const w = GX - 14, d = GZ - 12;
    // keep lots between the stands' back + 45 m and ~420 m outside the wall
    let ok = true, minOut = 1e9;
    for (const [dx, dz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) {
      const p = track.project(cx + dx, cz + dz);
      const back = standBackN(ctx, p.s);
      if (p.n > back - 45) { ok = false; break; }
      minOut = Math.min(minOut, back - p.n);
    }
    if (!ok || minOut > 430) continue;
    if (r() < 0.12) continue; // a few grass fields
    lots.push({ cx, cz, w, d, fill: Math.min(0.9, (0.2 + 0.5 * r()) * (minOut < 180 ? 1.3 : 0.55)) * Math.min(1, Q.detail) });
  }
  // lot surfaces: one merged mesh, uv = lot-local metres
  const pos = [], uv = [], nor = [], idx = [];
  for (const l of lots) {
    const b = pos.length / 3;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(l.cx + (dx * l.w) / 2, 0.05, l.cz + (dz * l.d) / 2); uv.push((dx * l.w) / 2 + l.w / 2, (dz * l.d) / 2 + l.d / 2); nor.push(0, 1, 0); }
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  const T = mats.T;
  const lm = new THREE.MeshStandardMaterial({ name: 'parking', map: T.asphalt.map, normalMap: T.asphalt.normal, roughness: 0.9, color: new THREE.Color(1.15, 1.13, 1.1) });
  mats.lit(lm, (sh) => {
    sh.uniforms.uNoise = { value: T.noise };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLot;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvLot = uv; vMapUv = uv / 2.0; vNormalMapUv = uv / 2.0;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLot;\nuniform sampler2D uNoise;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          // rows of 90-degree stalls: 2.7 m wide, 5.5 m deep, 7 m aisles  (module = 18 m: stall|aisle|stall)
          vec2 l = vLot;
          float aa = max( fwidth( l.x ), 1e-3 );
          float m = mod( l.y - 4.0, 18.0 );
          float inStall = step( 0.0, m ) * step( m, 5.5 ) + step( 12.5, m ) * step( m, 18.0 );
          float sx = mod( l.x, 2.7 );
          float line = ( 1.0 - smoothstep( 0.06 - aa, 0.06 + aa, min( sx, 2.7 - sx ) ) ) * inStall;
          float edge = ( 1.0 - smoothstep( 0.08 - aa, 0.08 + aa, abs( m - 5.5 ) ) ) + ( 1.0 - smoothstep( 0.08 - aa, 0.08 + aa, abs( m - 12.5 ) ) );
          vec4 nz = texture2D( uNoise, vLot * 0.004 + 0.3 );
          diffuseColor.rgb *= 0.85 + 0.35 * nz.r;
          diffuseColor.rgb *= 1.0 - 0.25 * smoothstep( 0.6, 0.9, texture2D( uNoise, vLot * 0.05 ).b ) * inStall;   // oil stains
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.75 ), clamp( line + edge, 0.0, 1.0 ) * 0.85 );
          // kerb / median
          float kb = min( min( l.x, l.y ), 1.0 );
        }`);
  }, 'parking');
  const mesh = new THREE.Mesh(g, lm);
  mesh.name = 'parking-lots'; mesh.receiveShadow = true; mesh.userData.noStaticShadow = true;
  g.computeBoundingSphere();
  scene.add(mesh);

  // parked cars: low-poly 6-quad shape (instanced)
  const cars = [];
  for (const l of lots) {
    for (let y0 = 4; y0 + 18 <= l.d + 0.1; y0 += 18) {
      for (const [row, dir] of [[y0 + 2.75, -1], [y0 + 15.25, 1]]) {
        for (let x = 1.35; x < l.w - 1; x += 2.7) {
          if (r() > l.fill) continue;
          cars.push({ x: l.cx - l.w / 2 + x, z: l.cz - l.d / 2 + row, yaw: dir > 0 ? 0 : Math.PI, j: (r() - 0.5) * 0.3 });
        }
      }
    }
  }
  const pal = ['#f2f2ee', '#151618', '#a9adb2', '#6d7277', '#b3121c', '#1d4ed8', '#13325c', '#f6c400', '#2f9e44', '#e8d9b0', '#8b5a2b', '#c8102e'];
  const wts = [9, 7, 8, 5, 3, 3, 3, 1, 1, 2, 1, 2];
  const geo = parkedCarGeo();
  const pm = mats.lit(new THREE.MeshStandardMaterial({ name: 'parked-car', vertexColors: true, roughness: 0.3, metalness: 0.3 }), null, 'parked-car');
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  const tot = wts.reduce((a, b) => a + b, 0);
  // 8 angular sectors -> separate instanced meshes so frustum culling works
  const sectors = Array.from({ length: 8 }, () => []);
  for (const p of cars) sectors[Math.min(7, Math.floor(((Math.atan2(p.z, p.x) + Math.PI) / (2 * Math.PI)) * 8))].push(p);
  sectors.forEach((list, si) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, pm, list.length);
    list.forEach((p, i) => {
      e.set(0, p.yaw + p.j * 0.2, 0); q.setFromEuler(e); v.set(p.x, 0.05, p.z);
      im.setMatrixAt(i, m4.compose(v, q, sc));
      let x = r() * tot, k = 0; while ((x -= wts[k]) > 0) k++;
      im.setColorAt(i, c.set(pal[k]));
    });
    im.castShadow = false; im.receiveShadow = true; im.name = 'parked-cars-' + si;
    im.userData.noStaticShadow = true;
    im.computeBoundingSphere();
    scene.add(im);
  });
  ctx.stats.parkedCars = cars.length;
  return lots;
}

function parkedCarGeo() {
  // 14 triangles: top (hood | glass cabin | trunk) + 4 sides, no bottom
  const pos = [], col = [], nor = [];
  const w = 0.88, l = 2.25, h = 1.3, hb = 0.75;
  const q = (a, b, c, d, n, cc) => { for (const p of [a, b, c, a, c, d]) { pos.push(...p); nor.push(...n); col.push(...cc); } };
  const B = [1, 1, 1], G = [0.08, 0.09, 0.1];
  q([-w, hb, l], [w, hb, l], [w, hb, 0.9], [-w, hb, 0.9], [0, 1, 0], B);            // hood
  q([-w * 0.85, h, 0.6], [w * 0.85, h, 0.6], [w * 0.85, h, -1.3], [-w * 0.85, h, -1.3], [0, 1, 0], G); // roof/glass
  q([-w, hb, -1.6], [w, hb, -1.6], [w, hb, -l], [-w, hb, -l], [0, 1, 0], B);         // trunk
  q([w, 0.25, l], [w, 0.25, -l], [w, hb, -l], [w, hb, l], [1, 0, 0], B);
  q([-w, 0.25, -l], [-w, 0.25, l], [-w, hb, l], [-w, hb, -l], [-1, 0, 0], B);
  q([-w, 0.25, l], [w, 0.25, l], [w, hb, l], [-w, hb, l], [0, 0, 1], B);
  q([w, 0.25, -l], [-w, 0.25, -l], [-w, hb, -l], [w, hb, -l], [0, 0, -1], B);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return fixWindingG(g);
}
function fixWindingG(g) {
  const p = g.attributes.position.array, nr = g.attributes.normal.array, cl = g.attributes.color.array;
  for (let t = 0; t < p.length / 9; t++) {
    const a = t * 9;
    const ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2], vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    if (fx * nr[a] + fy * nr[a + 1] + fz * nr[a + 2] < 0) for (const arr of [p, nr, cl]) for (let k = 0; k < 3; k++) { const i1 = a + 3 + k, i2 = a + 6 + k; const tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp; }
  }
  return g;
}

function buildRoads(ctx, lots) {
  const { mats, scene, track } = ctx;
  const T = mats.T;
  const quads = [];
  const road = (x0, z0, x1, z1, w) => quads.push({ x0, z0, x1, z1, w });
  // freeway (I-10 style) 8 lanes to the north, arterial ring + approaches
  road(-6000, -1150, 6000, -1150, 38);
  road(-6000, 1250, 6000, 1250, 22);
  road(-1150, -6000, -1150, 6000, 22);
  road(1180, -6000, 1180, 6000, 22);
  for (const x of [-450, 0, 450]) road(x, 1250, x, track.bounds.maxZ + 240, 14);
  for (const z of [-200, 150]) { road(-1150, z, track.bounds.minX - 260, z, 14); road(1180, z, track.bounds.maxX + 260, z, 14); }
  road(-600, -1150, -600, track.bounds.minZ - 220, 14); road(600, -1150, 600, track.bounds.minZ - 220, 14);
  const pos = [], uv = [], nor = [], idx = [];
  for (const q of quads) {
    const dx = q.x1 - q.x0, dz = q.z1 - q.z0, len = Math.hypot(dx, dz);
    const nx = -dz / len * q.w / 2, nz = dx / len * q.w / 2;
    const b = pos.length / 3, y = 0.07;
    pos.push(q.x0 + nx, y, q.z0 + nz, q.x1 + nx, y, q.z1 + nz, q.x1 - nx, y, q.z1 - nz, q.x0 - nx, y, q.z0 - nz);
    uv.push(0, q.w, len, q.w, len, 0, 0, 0);
    for (let k = 0; k < 4; k++) nor.push(0, 1, 0);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  // fix winding
  const ix = g.index.array;
  for (let k = 0; k < ix.length; k += 3) {
    const a = ix[k] * 3, b = ix[k + 1] * 3, c = ix[k + 2] * 3;
    const ny = (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]);
    if (ny < 0) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
  }
  const m = new THREE.MeshStandardMaterial({ name: 'roads', map: T.asphalt.map, normalMap: T.asphalt.normal, roughness: 0.88, color: new THREE.Color(0.9, 0.9, 0.9), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  mats.lit(m, (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRd;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvRd = uv; vMapUv = uv / 2.0; vNormalMapUv = uv / 2.0;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRd;').replace('#include <map_fragment>', `#include <map_fragment>
      {
        float aa = max( fwidth( vRd.y ), 1e-3 );
        float W = 0.0; // lane lines every 3.7 m, dashed
        float lane = mod( vRd.y, 3.7 );
        float dash = step( mod( vRd.x, 12.0 ), 3.0 );
        float l = ( 1.0 - smoothstep( 0.07 - aa, 0.07 + aa, min( lane, 3.7 - lane ) ) ) * dash;
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.7 ), l * 0.8 );
      }`);
  }, 'roads');
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'roads'; mesh.receiveShadow = true; mesh.userData.noStaticShadow = true;
  g.computeBoundingSphere();
  scene.add(mesh);
  // freeway traffic (animated in the vertex shader)
  const nCars = 260;
  const tg = parkedCarGeo();
  const tm = new THREE.MeshStandardMaterial({ name: 'traffic', vertexColors: true, roughness: 0.3, metalness: 0.3 });
  const U = { uTime: { value: 0 } };
  ctx.updaters.push((dt, t) => { U.uTime.value = t; });
  mats.lit(tm, (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <project_vertex>', `
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mat4 imT = instanceMatrix;
        float dir = sign( imT[3][2] + 1150.0 );
        float spd = 26.0 + mod( float( gl_InstanceID ) * 7.3, 9.0 );
        imT[3][0] = mod( imT[3][0] + dir * uTime * spd + 6000.0, 12000.0 ) - 6000.0;
        mvPosition = imT * mvPosition;
      #endif
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  }, 'traffic');
  const tim = new THREE.InstancedMesh(tg, tm, nCars);
  const r = _rng(55);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  for (let i = 0; i < nCars; i++) {
    const lane = Math.floor(r() * 8);
    const dir = lane < 4 ? 1 : -1;
    const z = -1150 + (lane < 4 ? 2.5 + lane * 3.7 : -2.5 - (lane - 4) * 3.7);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    v.set(-6000 + r() * 12000, 0.07, z);
    tim.setMatrixAt(i, m4.compose(v, q, s));
    tim.setColorAt(i, c.setHSL(r(), r() * 0.5, 0.2 + r() * 0.6));
  }
  tim.frustumCulled = false; tim.name = 'freeway-traffic';
  tim.userData.noStaticShadow = true;
  scene.add(tim);
}

// Mexican fan palms: instanced trunk + instanced alpha-tested frond crown
function buildPalms(ctx, lots) {
  const { scene, mats, track, Q } = ctx;
  const r = _rng(808);
  const spots = [];
  // along the approach roads and the ring road; plaza behind the main grandstand
  for (let x = -1100; x <= 1100; x += 34) spots.push([x + (r() - 0.5) * 4, 1250 - 16]);
  for (let x = -1100; x <= 1100; x += 34) spots.push([x + (r() - 0.5) * 4, 1250 + 16]);
  for (const x of [-450, 0, 450]) for (let z = track.bounds.maxZ + 250; z < 1240; z += 30) { spots.push([x - 11, z]); spots.push([x + 11, z]); }
  for (let z = -1100; z <= 1200; z += 40) { spots.push([-1150 + 15, z]); spots.push([1180 - 15, z]); }
  // entrance plaza (behind the press box)
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI; spots.push([Math.cos(a) * 120, track.bounds.maxZ + 200 + Math.sin(a) * 30]); }
  const count = Math.round(spots.length * Math.min(1, Q.detail));
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 1, 6, 4, true).translate(0, 0.5, 0);
  // slight lean is applied per instance via rotation
  const trunkMat = mats.lit(new THREE.MeshStandardMaterial({ name: 'palm-trunk', color: 0x6b5a48, roughness: 0.95 }), null, 'palm-trunk');
  const crownGeo = palmCrownGeo();
  const crownMat = mats.lit(new THREE.MeshStandardMaterial({ name: 'palm-crown', map: palmFrondTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 }), null, 'palm-crown');
  const ti = new THREE.InstancedMesh(trunkGeo, trunkMat, count), ci = new THREE.InstancedMesh(crownGeo, crownMat, count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const [x, z] = spots[i];
    const h = 14 + r() * 12, lean = (r() - 0.5) * 0.08, yaw = r() * 6.28;
    e.set(lean, yaw, (r() - 0.5) * 0.08, 'YXZ'); q.setFromEuler(e);
    v.set(x, 0, z); s.set(1, h, 1);
    ti.setMatrixAt(i, m4.compose(v, q, s));
    const top = new THREE.Vector3(0, h, 0).applyQuaternion(q).add(v);
    const cs = 0.85 + r() * 0.3;
    s.set(cs, cs, cs);
    ci.setMatrixAt(i, m4.compose(top, q, s));
  }
  for (const im of [ti, ci]) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
  ti.name = 'palm-trunks'; ci.name = 'palm-crowns';
  ctx.stats.palms = count;
}

function palmCrownGeo() {
  const parts = [];
  const n = 14;
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(4.2, 1.8, 3, 1);
    // bend the frond down along its length
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k) + 2.1; p.setX(k, x); p.setZ(k, -0.12 * x * x); }
    g.rotateX(-Math.PI / 2);
    g.rotateZ(i % 2 ? 0.35 : 0.1);
    g.rotateY((i / n) * Math.PI * 2 + (i % 3) * 0.2);
    parts.push(g);
  }
  // skirt of dead fronds (dark) under the crown
  const sk = new THREE.CylinderGeometry(0.5, 0.35, 1.6, 6, 1, true).translate(0, -0.9, 0);
  sk.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(sk.attributes.position.count * 2).fill(0.02), 2));
  parts.push(sk);
  const g = _merge(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  g.computeVertexNormals();
  return g;
}

function palmFrondTexture() {
  const c = _mc(256, 128), x = c.getContext('2d');
  x.clearRect(0, 0, 256, 128);
  // u along frond (0 = trunk), v across; fan of leaflets
  x.strokeStyle = '#4c5a2a'; x.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const t = i / 46, bx = 20 + t * 220;
    x.lineWidth = 3 - t * 1.5;
    x.strokeStyle = i % 4 ? '#55652e' : '#6d7a3a';
    x.beginPath(); x.moveTo(bx, 64); x.lineTo(bx + 18, 64 - (60 - t * 40)); x.stroke();
    x.beginPath(); x.moveTo(bx, 64); x.lineTo(bx + 18, 64 + (60 - t * 40)); x.stroke();
  }
  x.strokeStyle = '#5b4a2e'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 64); x.lineTo(250, 64); x.stroke();
  // corner pixel opaque brown for the skirt uv
  x.fillStyle = '#4a3c2a'; x.fillRect(0, 120, 8, 8);
  return _ct(c, { srgb: true, aniso: 4 });
}

// 'Al Oft' – the Lightyear blimp: grey hull with blue/yellow lining and LIGHTYEAR on both sides
function buildBlimp(ctx) {
  const { scene, mats } = ctx;
  const group = new THREE.Group();
  group.name = 'blimp-al-oft';
  const Lb = 62, R = 9.5;
  const hull = new THREE.SphereGeometry(1, 48, 24);
  hull.rotateZ(Math.PI / 2); // poles along X
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const taper = x < 0 ? 1 - 0.12 * x * x : 1; // fuller nose (+x), slimmer tail
    p.setXYZ(i, x * Lb / 2, p.getY(i) * R * taper, p.getZ(i) * R * taper);
  }
  hull.computeVertexNormals();
  // vertex colours: grey with blue (lower) + yellow pin-stripe band
  const col = new Float32Array(p.count * 3);
  const grey = _col('#b7bbc0'), blue = _col('#1b3f94'), yel = _col('#f6c400');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / R;
    const c = y < -0.62 ? blue : Math.abs(y + 0.55) < 0.05 ? yel : grey;
    col.set(c, i * 3);
  }
  hull.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const hm = mats.lit(new THREE.MeshStandardMaterial({ name: 'blimp-hull', vertexColors: true, roughness: 0.45, metalness: 0.1 }), null, 'blimp-hull');
  const hullMesh = new THREE.Mesh(hull, hm);
  hullMesh.castShadow = true;
  group.add(hullMesh);
  // fins + gondola
  const parts = [];
  for (let k = 0; k < 4; k++) {
    const f = _box(9, 0.3, 6, null, k % 2 ? grey : blue, 0);
    f.translate(-Lb / 2 + 6, 0, 0);
    f.translate(0, 0, 0);
    const m = new THREE.Matrix4().makeRotationX((k * Math.PI) / 2 + Math.PI / 4);
    const ff = _box(8, 6.5, 0.35, null, blue, 0).translate(-Lb / 2 + 7, R * 0.55 + 3, 0);
    ff.applyMatrix4(m);
    parts.push(ff);
  }
  parts.push(_box(9, 2.6, 3, _mat(4, -R - 1.0, 0), _col('#e8e8e8'), 0));
  parts.push(_box(8.2, 1.0, 3.05, _mat(4, -R - 0.6, 0), [0.05, 0.06, 0.07], 0));
  const pm = new THREE.Mesh(_merge(parts), mats.painted);
  pm.castShadow = true;
  group.add(pm);
  // LIGHTYEAR panels on both sides (curved strips on the hull)
  const cv = _mc(1024, 192), c2 = cv.getContext('2d');
  c2.clearRect(0, 0, 1024, 192);
  c2.fillStyle = '#1b3f94'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
  c2.font = 'italic 900 150px Impact, "Arial Black", Arial';
  c2.lineWidth = 12; c2.strokeStyle = '#f6c400'; c2.strokeText('LIGHTYEAR', 512, 100); c2.fillText('LIGHTYEAR', 512, 100);
  const tex = _ct(cv, { srgb: true, aniso: 8 });
  ctx.disposables.push(tex);
  for (const side of [1, -1]) {
    const pos = [], uv = [], nor = [], idx = [];
    const NX = 24, NA = 6;
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NA; j++) {
      const t = i / NX, x = (-0.32 + 0.64 * t) * Lb;
      const a = (-0.32 + 0.64 * (j / NA)); // angle around (radians) from the side
      const rr = R * 1.004 * Math.sqrt(Math.max(0, 1 - (x / (Lb / 2)) ** 2));
      const y = Math.sin(a) * rr + 0.5, z = Math.cos(a) * rr * side;
      pos.push(x, y, z); nor.push(0, Math.sin(a), Math.cos(a) * side);
      // viewer looking at +z side faces -z: right = +x -> u increases with x. On the -z side u decreases with x.
      uv.push(side > 0 ? t : 1 - t, j / NA);
    }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1;
      if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = mats.lit(new THREE.MeshStandardMaterial({ name: 'blimp-logo', map: tex, transparent: true, roughness: 0.5, depthWrite: false }), null, 'blimp-logo');
    const mesh = new THREE.Mesh(g, m);
    group.add(mesh);
  }
  scene.add(group);
  // slow orbit over the venue
  const R0 = 700, alt = 330;
  const place = (t) => {
    const a = t * 0.004 + 2.2;
    group.position.set(Math.cos(a) * R0 * 1.1, alt, Math.sin(a) * R0 * 0.75);
    const dx = -Math.sin(a) * 1.1, dz = Math.cos(a) * 0.75;
    group.rotation.set(0, Math.atan2(-dz, dx), 0);
  };
  place(0);
  ctx.blimp = group;
  ctx.updaters.push((dt, t) => place(t));
}
