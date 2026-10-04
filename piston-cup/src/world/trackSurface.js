// Track surface: banked racing surface + outer shoulder + apron + infield transition + pit road, built as one
// ribbon mesh sampled exactly from Track.worldFromTrack (mesh vertices lie on the physics surface; separate
// strips at every cross-section kink so the creases stay sharp). One shader decides the surface per (s, n):
// rubbered asphalt with groove/marbles/seams/patches, painted lines, checkered start/finish, pit lane
// asphalt, concrete stalls, grass. A runtime-writable rubber texture in (s, n) space darkens the surface.
import * as THREE from 'three';
import { GRASS_GLSL } from './shaderlib.js';

export function buildTrackSurface(ctx) {
  const { track, mats, scene, Q } = ctx;
  const def = track.def;
  const hw = track.hw, apronEdge = hw + def.apronWidth, outerN = track.outerN;
  const pit = track.pit;
  const L = track.length;

  // ---- cross-section strips (n values); duplicated boundary vertices give sharp creases
  const strips = [
    [outerN, (outerN - hw) / 2 - hw / 2 + 0 * hw, -hw].filter((v, i, a) => a.indexOf(v) === i),
    linspace(-hw, hw, 13),
    linspace(hw, apronEdge, 3),
    [apronEdge, apronEdge + 1, apronEdge + 2, apronEdge + 3, apronEdge + 4, apronEdge + 6.5, apronEdge + 9.5, apronEdge + 13, apronEdge + 17, apronEdge + 21.4],
  ];
  strips[0] = [outerN, -hw];
  const nInnerEnd = strips[3][strips[3].length - 1];
  const dsMesh = track.ds; // 2 m (1 m would double vertex count; error at 2 m < 3 mm)
  const S = Math.round(L / dsMesh);
  let vcount = 0;
  for (const st of strips) vcount += st.length * (S + 1);
  const pos = new Float32Array(vcount * 3), nor = new Float32Array(vcount * 3), uv = new Float32Array(vcount * 2), atr = new Float32Array(vcount * 4);
  const idx = [];
  const P = {}, Pa = {}, Pb = {};
  const turnAt = (s) => Math.min(1, Math.abs(track.sample(s).curv) * def.turnRadius);
  let v = 0;
  for (const st of strips) {
    const base = v;
    for (let i = 0; i <= S; i++) {
      const s = (i / S) * L;
      const sc = track.sample(s);
      const pc = track.pitCenterN(s);
      const tf = Math.min(1, Math.abs(sc.curv) * def.turnRadius);
      for (let j = 0; j < st.length; j++) {
        const n = st[j];
        track.worldFromTrack(s, n, P);
        pos[v * 3] = P.x; pos[v * 3 + 1] = P.y; pos[v * 3 + 2] = P.z;
        // one-sided derivative inside the strip for the normal
        const dn = j < st.length - 1 ? Math.min(0.25, (st[j + 1] - n) * 0.5) : -Math.min(0.25, (n - st[j - 1]) * 0.5);
        track.worldFromTrack(s, n + dn, Pa);
        track.worldFromTrack(s + 0.5, n, Pb);
        const ax = (Pa.x - P.x) * Math.sign(dn), ay = (Pa.y - P.y) * Math.sign(dn), az = (Pa.z - P.z) * Math.sign(dn); // +n direction (left)
        const bx = Pb.x - P.x, by = Pb.y - P.y, bz = Pb.z - P.z; // forward
        // normal = forward x left  (right-handed: forward(z) x left(x) = up)
        let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax;
        const il = 1 / Math.hypot(nx, ny, nz);
        nor[v * 3] = nx * il; nor[v * 3 + 1] = ny * il; nor[v * 3 + 2] = nz * il;
        uv[v * 2] = n / 2; uv[v * 2 + 1] = s / 2;
        atr[v * 4] = s; atr[v * 4 + 1] = n; atr[v * 4 + 2] = Number.isNaN(pc) ? -100 : pc; atr[v * 4 + 3] = tf;
        v++;
      }
    }
    const W = st.length;
    for (let i = 0; i < S; i++) for (let j = 0; j < W - 1; j++) {
      const a = base + i * W + j, b = a + 1, c = a + W, d = c + 1;
      // forward = +s (rows), left = +n (cols); CCW seen from above: a, c, b / b, c, d  (a->c forward, a->b left)
      idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aTrack', new THREE.BufferAttribute(atr, 4));
  geo.setIndex(vcount > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  // fix winding if needed (check first triangle normal against stored normal)
  {
    const i0 = idx[0], i1 = idx[1], i2 = idx[2];
    const e1 = new THREE.Vector3(pos[i1 * 3] - pos[i0 * 3], pos[i1 * 3 + 1] - pos[i0 * 3 + 1], pos[i1 * 3 + 2] - pos[i0 * 3 + 2]);
    const e2 = new THREE.Vector3(pos[i2 * 3] - pos[i0 * 3], pos[i2 * 3 + 1] - pos[i0 * 3 + 1], pos[i2 * 3 + 2] - pos[i0 * 3 + 2]);
    const fn = e1.cross(e2);
    if (fn.y < 0) { const ia = geo.index.array; for (let k = 0; k < ia.length; k += 3) { const t = ia[k + 1]; ia[k + 1] = ia[k + 2]; ia[k + 2] = t; } }
  }

  // ---- runtime rubber texture: RGBA, (n across, s down), two s-bands side by side
  const RN = 256, RS = 2048 * (Q.rubberRes || 1), bands = 2;
  const rW = RN * bands, rH = RS;
  const rNmin = outerN - 0.5, rNmax = apronEdge + 2;
  const rData = new Uint8Array(rW * rH * 4);
  const rTex = new THREE.DataTexture(rData, rW, rH, THREE.RGBAFormat, THREE.UnsignedByteType);
  rTex.minFilter = THREE.LinearMipmapLinearFilter; rTex.magFilter = THREE.LinearFilter; rTex.generateMipmaps = true;
  rTex.wrapS = rTex.wrapT = THREE.ClampToEdgeWrapping; rTex.anisotropy = mats.aniso; rTex.needsUpdate = true;
  const bandLen = L / bands, rowLen = bandLen / RS, colW = (rNmax - rNmin) / RN;
  let dirty = false;
  const rubber = {
    texture: rTex,
    // darken (and polish) the surface around (s, n): halfWidth in metres across, strength 0..1 per call
    stamp(s, n, halfWidth = 0.15, strength = 0.2, length = 0) {
      s = track.wrapS(s);
      const band = Math.min(bands - 1, Math.floor(s / bandLen));
      const rowA = Math.floor((s - band * bandLen - length * 0.5) / rowLen), rowB = Math.floor((s - band * bandLen + length * 0.5) / rowLen);
      const c0 = Math.max(1, Math.floor((n - halfWidth - rNmin) / colW)), c1 = Math.min(RN - 2, Math.ceil((n + halfWidth - rNmin) / colW));
      if (c1 < c0) return;
      for (let row = Math.max(0, rowA); row <= Math.min(rH - 1, rowB); row++) {
        const rowBase = row * rW + band * RN;
        for (let c = c0; c <= c1; c++) {
          const nc = rNmin + (c + 0.5) * colW;
          const f = Math.max(0, 1 - Math.abs(nc - n) / Math.max(halfWidth, colW));
          const k = (rowBase + c) * 4;
          rData[k] = Math.min(255, rData[k] + strength * f * 255);
        }
        rTex.addUpdateRange((row * rW + band * RN + c0) * 4, (c1 - c0 + 1) * 4);
      }
      dirty = true;
    },
    clear() { rData.fill(0); rTex.clearUpdateRanges(); rTex.needsUpdate = true; },
    flush() { if (dirty) { rTex.needsUpdate = true; dirty = false; } },
  };
  // pre-season rubber: long faint skid streaks at turn entries/exits (deterministic)
  {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 140; k++) {
      const sc = track.sample(rnd() * L);
      const tf = Math.min(1, Math.abs(sc.curv) * def.turnRadius);
      if (tf < 0.2 && rnd() < 0.7) continue;
      const s0 = sc.s, n0 = -9 + rnd() * 16, len = 20 + rnd() * 60, dn = (rnd() - 0.5) * 3, str = 0.08 + rnd() * 0.2;
      for (let d = 0; d < len; d += rowLen * 0.7) { const tt = d / len; rubber.stamp(s0 + d, n0 + dn * tt, 0.13, str * Math.sin(Math.PI * tt), 0); rubber.stamp(s0 + d, n0 + 1.83 + dn * tt, 0.13, str * Math.sin(Math.PI * tt), 0); }
    }
    rTex.clearUpdateRanges();
    rTex.needsUpdate = true; dirty = false;
  }
  ctx.updaters.push(() => rubber.flush());

  // ---- material
  const T = mats.T;
  const uniforms = {
    uNoise: { value: T.noise },
    uGrass: { value: T.grass.map }, uGrassN: { value: T.grass.normal },
    uConc: { value: T.concrete.map }, uConcN: { value: T.concrete.normal },
    uRough: { value: T.asphalt.rough },
    uRubber: { value: rTex },
    uRub: { value: new THREE.Vector4(rNmin, rNmax, bandLen, RN / rW) },
    uTrk: { value: new THREE.Vector4(L, hw, apronEdge, outerN) },
    uPit: { value: new THREE.Vector4(pit.rel.laneStart, pit.rel.laneEnd, pit.nLane, pit.laneWidth * 0.5) },
    uPit2: { value: new THREE.Vector4(pit.nStallCentre, pit.stallDepth * 0.5, pit.nWall, pit.rel.entryStart) },
    uPit3: { value: new THREE.Vector4(def.pit.stallFirstS, def.pit.stallSpacing, def.pit.stallCount, pit.rel.exitEnd) },
  };
  const mat = new THREE.MeshStandardMaterial({
    name: 'track-surface', map: T.asphalt.map, normalMap: T.asphalt.normal, normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 1, metalness: 0,
  });
  const extra = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aTrack;\nvarying vec4 vTrack;\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrack = aTrack;\nvWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + TRACK_PARS)
      .replace('#include <map_fragment>', TRACK_MAP)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = surfRough;')
      .replace('#include <normal_fragment_maps>', TRACK_NORMAL);
  };
  mats.lit(mat, extra, 'track-surface');
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'track-surface';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.userData.staticShadowCaster = false;
  scene.add(mesh);
  ctx.stats.trackTris = idx.length / 3;
  ctx.surface = { mesh, nInnerEnd, strips };
  return { mesh, rubber, nInnerEnd };
}

function linspace(a, b, n) { const r = []; for (let i = 0; i < n; i++) r.push(a + ((b - a) * i) / (n - 1)); return r; }

const TRACK_PARS = /* glsl */`
varying vec4 vTrack;
varying vec3 vWPos;
uniform sampler2D uNoise, uGrass, uGrassN, uConc, uConcN, uRough, uRubber;
uniform vec4 uRub, uTrk, uPit, uPit2, uPit3;
${GRASS_GLSL}
float h21( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
// anti-aliased band |x - c| < w
float band( float x, float c, float w, float aa ) { return 1.0 - smoothstep( w - aa, w + aa, abs( x - c ) ); }
float boxMask( vec2 p, vec2 lo, vec2 hi, vec2 aa ) {
  vec2 a = smoothstep( lo - aa, lo + aa, p ) * ( 1.0 - smoothstep( hi - aa, hi + aa, p ) );
  return a.x * a.y;
}
`;

const TRACK_MAP = /* glsl */`
  float s = vTrack.x, n = vTrack.y, pitC = vTrack.z, turn = vTrack.w;
  float L = uTrk.x, HW = uTrk.y, AE = uTrk.z, ON = uTrk.w;
  float sRel = s > L * 0.5 ? s - L : s;
  float aaN = max( fwidth( n ), 1e-4 ) * 0.8, aaS = max( fwidth( s ), 1e-4 ) * 0.8;
  vec2 aa2 = vec2( aaS, aaN );
  // ---------------- base asphalt (two decorrelated samples to break tiling)
  vec3 a1 = texture2D( map, vMapUv ).rgb;
  vec3 a2 = texture2D( map, vMapUv * 0.73 + vec2( 0.41, 0.17 ) ).rgb;
  vec4 r1 = texture2D( uRough, vMapUv );
  vec4 nz = texture2D( uNoise, vec2( s * 0.0021, n * 0.013 ) );
  vec4 nz2 = texture2D( uNoise, vec2( s * 0.011, n * 0.06 ) );
  vec3 asph = mix( a1, a2, 0.4 );
  float macro = 0.86 + 0.28 * nz.r + 0.12 * ( nz2.g - 0.5 );
  asph *= macro;
  float rough = r1.r;
  // racing groove: lower in the turns, middle on the straights; secondary high line in the turns
  float gc = mix( 1.0, 3.5, turn );
  float groove = exp( -pow( ( n - gc ) / 4.2, 2.0 ) ) * ( 0.75 + 0.35 * turn ) + turn * 0.45 * exp( -pow( ( n + 7.0 ) / 2.4, 2.0 ) ) + ( 1.0 - turn ) * 0.35 * exp( -pow( ( n + 4.5 ) / 3.0, 2.0 ) );
  // long tyre streaks along s
  float streak = texture2D( uNoise, vec2( n * 0.55, s * 0.0016 ) ).b;
  float streak2 = texture2D( uNoise, vec2( n * 1.7 + 0.3, s * 0.0041 ) ).g;
  float rub = groove * ( 0.55 + 0.45 * smoothstep( 0.3, 0.8, streak ) ) + 0.18 * smoothstep( 0.62, 0.9, streak2 );
  // runtime rubber (stamped skid marks / build-up)
  {
    float sb = s / uRub.z;
    float bandI = min( floor( sb ), 1.0 );
    float u = ( bandI + clamp( ( n - uRub.x ) / ( uRub.y - uRub.x ), 0.002, 0.998 ) ) * uRub.w;
    float vv = clamp( sb - bandI, 0.0, 1.0 );
    float rr = texture2D( uRubber, vec2( u, vv ) ).r;
    rub = rub + rr * 2.2;
  }
  rub *= step( n, HW + 0.3 ) * step( ON - 0.2, n );
  asph *= 1.0 - 0.55 * clamp( rub, 0.0, 1.4 ) / 1.4;
  rough -= 0.16 * clamp( rub, 0.0, 1.0 );
  // marbles + dust near the wall (outside the groove), cleaner but dustier edges
  float marbleZone = smoothstep( -HW + 3.5, -HW + 1.0, n ) * ( 0.35 + 0.65 * turn );
  float speck = h21( floor( vec2( s * 22.0, n * 22.0 ) ) );
  float marble = marbleZone * step( 0.86 - 0.12 * marbleZone, speck );
  asph = mix( asph, vec3( 0.022 ), marble * 0.85 );
  asph *= 1.0 + 0.22 * smoothstep( -HW + 1.4, -HW, n ) + 0.08 * smoothstep( HW - 1.5, HW, n );
  rough += marble * 0.1;
  // paving joints (longitudinal, sealed) + transverse joints every ~12 m + repair patches
  float seamL = 0.0;
  for ( int k = -2; k <= 2; k ++ ) seamL = max( seamL, band( n, float( k ) * 4.8 + 0.6 * sin( s * 0.0021 + float( k ) ), 0.035, aaN ) );
  float segI = floor( s / 12.2 );
  float sj = s - ( segI * 12.2 + ( h21( vec2( segI, 3.0 ) ) - 0.5 ) * 0.4 );
  float seamT = band( sj, 0.0, 0.03, aaS ) * step( 0.55, h21( vec2( segI, floor( ( n + 20.0 ) / 4.8 ) ) ) );
  vec2 pcell = floor( vec2( s / 9.0, ( n + 30.0 ) / 4.0 ) );
  float ph = h21( pcell + 17.0 );
  float patchM = 0.0, patchEdge = 0.0;
  if ( ph < 0.075 && n < HW && n > ON ) {
    vec2 pl = vec2( s / 9.0, ( n + 30.0 ) / 4.0 ) - pcell;
    vec2 lo = vec2( 0.1 + 0.3 * h21( pcell + 3.0 ), 0.1 + 0.25 * h21( pcell + 5.0 ) );
    vec2 hi = lo + vec2( 0.25 + 0.3 * h21( pcell + 7.0 ), 0.3 + 0.3 * h21( pcell + 9.0 ) );
    vec2 paa = vec2( aaS / 9.0, aaN / 4.0 );
    patchM = boxMask( pl, lo, hi, paa );
    patchEdge = patchM - boxMask( pl, lo + vec2( 0.006, 0.01 ), hi - vec2( 0.006, 0.01 ), paa );
  }
  asph *= mix( 1.0, 0.78 + 0.1 * ph * 10.0, patchM );
  asph *= 1.0 - 0.28 * max( max( seamL * 0.7, seamT ), patchEdge );
  rough -= 0.08 * max( seamL, patchEdge );
  // ---------------- apron: older, lighter, less rubber
  vec3 apron = mix( a1, a2, 0.5 ) * ( 1.18 + 0.2 * nz.g ) * vec3( 1.0, 0.99, 0.97 );
  float apronRough = r1.r + 0.03;
  // ---------------- pit lane asphalt + concrete stalls
  vec3 conc = texture2D( uConc, vec2( n, s ) * 0.25 ).rgb * vec3( 0.86, 0.85, 0.82 ) * ( 0.9 + 0.2 * nz2.r );
  float concRough = 0.86;
  // concrete slab joints in stalls
  float slabJ = max( band( fract( ( s - uPit3.x + 0.5 * uPit3.y ) / ( uPit3.y * 0.5 ) ), 0.0, 0.006, aaS / ( uPit3.y * 0.5 ) ) , band( n, uPit2.x, 0.02, aaN ) );
  conc *= 1.0 - 0.45 * slabJ;
  // ---------------- zone weights
  float wShoulder = 1.0 - smoothstep( -HW - aaN, -HW + aaN, n );
  float wApron = smoothstep( HW - aaN, HW + aaN, n ) * ( 1.0 - smoothstep( AE - aaN, AE + aaN, n ) );
  float wInfield = smoothstep( AE - aaN, AE + aaN, n );
  float inPitRange = step( uPit2.w, sRel ) * step( sRel, uPit3.w );
  float inLaneRange = step( uPit.x, sRel ) * step( sRel, uPit.y );
  float wLane = ( pitC > -50.0 ) ? 1.0 - smoothstep( uPit.w - aaN, uPit.w + aaN, abs( n - pitC ) ) : 0.0;
  float wStall = inLaneRange * ( 1.0 - smoothstep( uPit2.y - aaN, uPit2.y + aaN, abs( n - uPit2.x ) ) );
  // service strip under the pit wall + crew area behind the stalls: concrete
  float wWallStrip = inLaneRange * smoothstep( AE - aaN, AE + aaN, n ) * ( 1.0 - smoothstep( uPit.z - uPit.w - aaN, uPit.z - uPit.w + aaN, n ) );
  float wCrew = inLaneRange * smoothstep( uPit2.x + uPit2.y - aaN, uPit2.x + uPit2.y + aaN, n ) * ( 1.0 - smoothstep( uPit2.x + uPit2.y + 4.2, uPit2.x + uPit2.y + 4.4, n ) );
  float wPitConc = max( max( wStall, wWallStrip ), wCrew );
  // compose
  vec3 col = asph;
  rough = clamp( rough, 0.35, 1.0 );
  float r = rough;
  col = mix( col, apron, wApron ); r = mix( r, apronRough, wApron );
  vec3 lane = mix( a1, a2, 0.3 ) * 0.82 * macro;
  // oil drips + tyre marks in the pit lane
  float drip = smoothstep( 0.78, 0.92, texture2D( uNoise, vec2( s * 0.09, n * 0.2 ) ).b ) * 0.5;
  lane *= 1.0 - drip * 0.5;
  // grass beyond the apron
  vec3 gcol; float grough; vec3 gN;
  grassSample( vWPos, gcol, grough );
  float wGrass = wInfield * ( 1.0 - max( wLane * inPitRange, wPitConc ) );
  col = mix( col, gcol, wGrass ); r = mix( r, grough, wGrass );
  col = mix( col, lane, wLane * inPitRange * wInfield + wLane * inPitRange * ( 1.0 - wInfield ) * step( HW, n ) * 0.0 );
  col = mix( col, conc, wPitConc * ( 1.0 - wLane ) ); r = mix( r, concRough, wPitConc * ( 1.0 - wLane ) );
  // ---------------- paint
  vec3 white = vec3( 0.72, 0.72, 0.70 ) * ( 0.92 + 0.08 * nz2.b );
  vec3 yellow = vec3( 0.78, 0.50, 0.03 );
  float paintW = 0.0, paintY = 0.0;
  paintW = max( paintW, band( n, HW - 0.12, 0.11, aaN ) );            // inside edge line
  paintW = max( paintW, band( n, -HW + 0.10, 0.08, aaN ) );           // outside edge line
  paintY = max( paintY, band( n, HW + 0.42, 0.07, aaN ) );             // double yellow on the apron
  paintY = max( paintY, band( n, HW + 0.72, 0.07, aaN ) );
  // pit entry / exit commitment lines (track-side edge of the connectors)
  float inConn = inPitRange * ( 1.0 - inLaneRange );
  if ( pitC > -50.0 ) paintW = max( paintW, inConn * band( n, pitC - uPit.w + 0.12, 0.1, aaN ) * step( HW + 0.5, n ) );
  // pit lane edge lines + speed-limit lines
  paintW = max( paintW, inLaneRange * band( n, uPit.z - uPit.w + 0.15, 0.1, aaN ) );
  paintW = max( paintW, inLaneRange * band( n, uPit.z + uPit.w - 0.12, 0.1, aaN ) );
  float sl = band( sRel, uPit.x + 12.0, 0.25, aaS ) + band( sRel, uPit.y - 12.0, 0.25, aaS );
  paintY = max( paintY, sl * wLane );
  // stall boxes: outline of each box (white) + yellow front marks
  if ( wStall > 0.0 ) {
    float sp = uPit3.y;
    float k = floor( ( sRel - uPit3.x + sp * 0.5 ) / sp );
    if ( k >= 0.0 && k < uPit3.z ) {
      float ls = sRel - ( uPit3.x + k * sp );
      float ln = n - uPit2.x;
      float outline = max( band( abs( ls ), sp * 0.5 - 0.6, 0.08, aaS ), band( abs( ln ), uPit2.y - 0.3, 0.08, aaN ) * step( abs( ls ), sp * 0.5 - 0.52 ) );
      paintW = max( paintW, outline );
      paintY = max( paintY, band( ls, 1.6, 0.12, aaS ) * step( abs( ln ), uPit2.y - 0.4 ) );
    }
  }
  // checkered start/finish band across the racing surface + white line on pit lane
  {
    float inBand = 1.0 - smoothstep( 0.9 - aaS, 0.9 + aaS, abs( sRel ) );
    float chk = mod( floor( sRel / 0.45 + 2.0 ) + floor( n / 0.45 + 100.0 ), 2.0 );
    float onSurf = step( n, HW ) * step( -HW, n );
    vec3 checkC = mix( vec3( 0.02 ), white, chk );
    col = mix( col, checkC, inBand * onSurf );
    r = mix( r, 0.62, inBand * onSurf );
    paintW = max( paintW, band( sRel, 0.0, 0.15, aaS ) * wLane * inLaneRange );
  }
  // paint is worn where tyres run
  float wear = clamp( rub * 0.6 + 0.15 * nz2.a, 0.0, 0.6 );
  col = mix( col, white, paintW * ( 1.0 - wear ) );
  col = mix( col, yellow, paintY * ( 1.0 - wear * 0.7 ) );
  r = mix( r, 0.6, max( paintW, paintY ) );
  diffuseColor.rgb *= col;
  float surfRough = r;
  float surfGrass = wGrass;
  float surfConc = wPitConc * ( 1.0 - wLane );
  float surfPaint = max( paintW, paintY );
`;

const TRACK_NORMAL = /* glsl */`
#ifdef USE_NORMALMAP_TANGENTSPACE
  {
    vec3 nA = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
    nA.xy *= normalScale * ( 1.0 - 0.7 * surfPaint );
    vec3 nG = texture2D( uGrassN, vWPos.xz / 2.5 ).xyz * 2.0 - 1.0;
    vec3 nC = texture2D( uConcN, vec2( vTrack.y, vTrack.x ) * 0.25 ).xyz * 2.0 - 1.0;
    nC.xy *= 0.5;
    vec3 mapN = normalize( mix( mix( nA, nC, surfConc ), nG, surfGrass ) );
    normal = normalize( tbn * mapN );
  }
#endif
`;
