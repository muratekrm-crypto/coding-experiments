// Airport lighting as GPU points (2 draw calls): runway edge / centreline / threshold / end / TDZ
// lights, ALSF-2 & MALSR approach lights with sequenced flashers ("rabbit"), blue taxiway edge
// lights, apron high-mast lamps, obstruction lights — plus a small dynamic set (PAPI units whose
// red/white state follows the camera's glide angle, rotating beacon) updated on the CPU.
//
// Each light has a FRONT colour (seen from the side its `dir` points to) and a BACK colour (seen
// from the other side; black = unidirectional), so e.g. threshold/end fixtures show green to
// arriving aircraft and red to aircraft rolling out, and edge lights turn yellow in the last
// 2,000 ft for the direction of travel.
import * as THREE from 'three';
import { papiUnitAngles, papiUnitWhite, eyeAngleDeg } from './papi.js';

export const COLORS = {
  edge: [1.0, 0.86, 0.62],
  white: [1.0, 0.93, 0.82],
  approach: [1.0, 0.9, 0.72],
  red: [1.0, 0.05, 0.02],
  green: [0.12, 1.0, 0.42],
  yellow: [1.0, 0.62, 0.08],
  blue: [0.1, 0.22, 1.0],
  strobe: [1.0, 1.0, 1.0],
  mast: [1.0, 0.78, 0.5],
  none: [0, 0, 0],
};
const FT = 0.3048;

/** Growable light list → BufferGeometry with position / colorF / colorB / params. */
export class LightList {
  constructor() {
    this.pos = [];
    this.cf = [];
    this.cb = [];
    this.par = [];
  }

  get count() {
    return this.pos.length / 3;
  }

  /**
   * @param {number[]} p [x, y, z]
   * @param {number[]} front colour seen from the `dir` side (or everywhere if dir is null)
   * @param {number[]} back colour seen from the other side (COLORS.none = invisible)
   * @param {{x:number,z:number}|null} dir unit horizontal vector the light faces
   * @param {number} size apparent glow size (m); negative = stays bright in daylight (PAPI, strobes)
   * @param {number} intensity multiplier
   * @param {number} flash 0 = steady, (0,1] = strobe phase within the 0.5 s sequence
   */
  add(p, front, back, dir, size, intensity = 1, flash = 0) {
    this.pos.push(p[0], p[1], p[2]);
    this.cf.push(front[0] * intensity, front[1] * intensity, front[2] * intensity);
    this.cb.push(back[0] * intensity, back[1] * intensity, back[2] * intensity);
    this.par.push(dir ? dir.x : 0, dir ? dir.z : 0, size, flash);
    return this.count - 1;
  }

  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('colorF', new THREE.Float32BufferAttribute(this.cf, 3));
    g.setAttribute('colorB', new THREE.Float32BufferAttribute(this.cb, 3));
    g.setAttribute('params', new THREE.Float32BufferAttribute(this.par, 4));
    g.computeBoundingSphere();
    return g;
  }
}

/** Shared ShaderMaterial for light points (log depth + scene fog aware, additive). */
export function createLightMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: shared.time,
      uNight: shared.night,
      uScale: shared.pointScale,
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      #ifdef USE_FOG
        #ifdef FOG_EXP2
          uniform float fogDensity;
        #else
          uniform float fogNear;
          uniform float fogFar;
        #endif
      #endif
      attribute vec3 colorF;
      attribute vec3 colorB;
      attribute vec4 params;
      uniform float uTime;
      uniform float uNight;
      uniform float uScale;
      varying vec3 vColor;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
        vec3 toCam = cameraPosition - wp;
        float dist = max(length(toCam), 0.5);
        vec3 col = colorF;
        float vis = 1.0;
        if (dot(params.xy, params.xy) > 0.01) {
          vec2 h = toCam.xz;
          float c = dot(h / max(length(h), 1e-3), params.xy);
          col = c >= 0.0 ? colorF : colorB;
          vis = smoothstep(0.0, 0.25, abs(c));
        }
        float dayBright = step(params.z, 0.0);
        float size = abs(params.z);
        if (params.w > 0.0) {
          float ph = fract(uTime * 2.0 - params.w);
          float f = exp(-ph * 38.0);
          col *= f * 2.2;
          vis *= step(0.03, f);
        }
        float px = size * uScale / dist;
        float minPx = mix(1.6, 2.6, uNight);
        float bright = mix(mix(0.09, 1.0, uNight), 1.0, dayBright);
        bright *= max(sqrt(clamp(px / minPx, 0.0, 1.0)), 0.16);
        float fogFactor = 0.0;
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            fogFactor = 1.0 - exp(-fogDensity * fogDensity * dist * dist * 0.55);
          #else
            fogFactor = smoothstep(fogNear, fogFar * 1.6, dist);
          #endif
        #endif
        vColor = col * vis * bright * (1.0 - 0.97 * fogFactor);
        gl_PointSize = clamp(max(px, minPx) * mix(0.6, 1.0, max(uNight, dayBright)), 0.0, 96.0);
        if (dot(vColor, vColor) < 1e-5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vColor;
      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float core = exp(-r2 * 14.0);
        float halo = exp(-r2 * 4.0) * (1.0 - r2);
        gl_FragColor = vec4(vColor * (core * 1.8 + halo * 0.45), 1.0);
        #include <logdepthbuf_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
}

// ------------------------------------------------------------------------------------------------
// Builders
// ------------------------------------------------------------------------------------------------

/** Edge, centreline, threshold/end and TDZ lights for one runway strip. */
function addRunwayLights(L, strip, endsById) {
  const { a, u, lengthM: len, widthM: W, elevation: h } = strip;
  const right = { x: -u.z, z: u.x };
  const at = (s, off, dy = 0.35) => [a.x + u.x * s + right.x * off, h + dy, a.z + u.z * s + right.z * off];
  const towardA = { x: -u.x, z: -u.z }; // viewers on the A side (travelling A→B) see FRONT
  const [eA, eB] = strip.ends;
  const precision = W > 40;

  // edge lights (≤ 200 ft spacing), yellow in the last 2,000 ft for the direction of travel,
  // red toward the approach inside a displaced area
  const nEdge = Math.ceil(len / (200 * FT));
  for (let i = 0; i <= nEdge; i++) {
    const s = (len * i) / nEdge;
    const remAB = len - s;
    const remBA = s;
    let cAB = remAB < 2000 * FT ? COLORS.yellow : COLORS.edge;
    let cBA = remBA < 2000 * FT ? COLORS.yellow : COLORS.edge;
    if (s < eA.displaced - 1) cAB = COLORS.red;
    if (len - s < eB.displaced - 1) cBA = COLORS.red;
    for (const side of [-1, 1]) L.add(at(s, side * (W / 2 + 0.8), 0.45), cAB, cBA, towardA, 1.5, 1.1);
  }
  // centreline lights (50 ft): white; alternating red/white 3,000–1,000 ft remaining; red last 1,000 ft
  if (precision) {
    const step = 50 * FT;
    const n = Math.floor((len - 20) / step);
    const cl = (rem, i) => (rem < 1000 * FT ? COLORS.red : rem < 3000 * FT ? (i % 2 ? COLORS.red : COLORS.white) : COLORS.white);
    for (let i = 0; i <= n; i++) {
      const s = 10 + i * step;
      L.add(at(s, 0, 0.06), cl(len - s, i), cl(s, i), towardA, 0.9, 0.8);
    }
  }
  // threshold / end bars
  const bar = (s, front, back, dir, dy) => {
    const n = Math.floor(W / 3);
    for (let i = 0; i <= n; i++) L.add(at(s, -W / 2 + (W * i) / n, dy), front, back, dir, 1.3, 1.2);
  };
  const towardB = { x: u.x, z: u.z };
  // end A: threshold faces arrivals from the A side (towardA); end lights face the runway (towardB)
  if (eA.displaced > 1) {
    bar(eA.displaced, COLORS.green, COLORS.none, towardA, 0.1);
    bar(0.5, COLORS.red, COLORS.none, towardB, 0.3);
  } else bar(0.5, COLORS.green, COLORS.red, towardA, 0.3);
  if (eB.displaced > 1) {
    bar(len - eB.displaced, COLORS.green, COLORS.none, towardB, 0.1);
    bar(len - 0.5, COLORS.red, COLORS.none, towardA, 0.3);
  } else bar(len - 0.5, COLORS.green, COLORS.red, towardB, 0.3);

  // touchdown zone lights (ALSF-2 runways): 3-light barrettes each side every 100 ft to 3,000 ft
  for (const [end, sgn] of [[eA, 1], [eB, -1]]) {
    const rwy = endsById[end.id];
    if (!rwy || rwy.als !== 'ALSF-2') continue;
    const s0 = sgn > 0 ? end.displaced : len - end.displaced;
    const face = sgn > 0 ? towardA : towardB;
    for (let k = 1; k <= 30; k++) {
      const s = s0 + sgn * k * 100 * FT;
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) L.add(at(s, side * (11 + j * 1.5), 0.06), COLORS.white, COLORS.none, face, 0.9, 0.7);
      }
    }
  }
}

/** Approach lighting system in front of a landing threshold (over the bay on SFO's piers). */
function addApproachLights(L, rwy, isPaved) {
  if (!rwy.als) return;
  const o = { x: -rwy.dir.x, z: -rwy.dir.z }; // outbound from threshold
  const right = { x: -rwy.dir.z, z: rwy.dir.x }; // right as seen on approach
  const face = o; // lights face arriving aircraft
  const T = rwy.threshold;
  const at = (dist, off) => {
    const x = T.x + o.x * dist + right.x * off;
    const z = T.z + o.z * dist + right.z * off;
    // inset (flush) fixtures on pavement, elevated on the piers / over grass
    return [x, rwy.elevation + (isPaved(x, z) ? 0.12 : 1.2), z];
  };
  const barrette = (dist, n = 5, spacing = 1.05, color = COLORS.approach, center = 0) => {
    for (let i = 0; i < n; i++) L.add(at(dist, center + (i - (n - 1) / 2) * spacing), color, COLORS.none, face, 1.4, 1.2);
  };
  if (rwy.als === 'ALSF-2') {
    for (let k = 1; k <= 24; k++) barrette(k * 100 * FT);
    // sequenced flashers 1,000 - 2,400 ft (fire from the far end toward the threshold, 2×/s)
    for (let k = 24; k >= 10; k--) {
      const phase = ((24 - k) / 15) * 0.55 + 0.001;
      L.add(at(k * 100 * FT, 0), COLORS.strobe, COLORS.none, face, -3.2, 2.2, phase);
    }
    // 1,000 ft crossbar and 500 ft crossbar
    for (const side of [-1, 1]) {
      barrette(1000 * FT, 8, 1.52, COLORS.approach, side * (4 + 3.5 * 1.52));
      barrette(500 * FT, 4, 1.52, COLORS.approach, side * (3 + 1.5 * 1.52));
    }
    // red side-row barrettes 100 - 900 ft
    for (let k = 1; k <= 9; k++) {
      for (const side of [-1, 1]) barrette(k * 100 * FT, 3, 1.5, COLORS.red, side * 12.5);
    }
  } else if (rwy.als === 'MALSR') {
    for (let k = 2; k <= 14; k += 2) barrette(k * 100 * FT);
    for (const side of [-1, 1]) barrette(1000 * FT, 5, 1.52, COLORS.approach, side * (4 + 2 * 1.52));
    // runway alignment indicator lights (RAIL) 1,600 - 2,400 ft
    for (let k = 24, i = 0; k >= 16; k -= 2, i++) {
      L.add(at(k * 100 * FT, 0), COLORS.strobe, COLORS.none, face, -3.2, 2.2, (i / 5) * 0.4 + 0.001);
    }
  }
}

/**
 * Blue taxiway edge lights along the outer boundary of taxiway polygons (skipping edges that
 * border other pavement), every ~`spacing` meters.
 */
function addTaxiwayEdgeLights(L, polys, height, isPaved, spacing = 42) {
  for (const poly of polys) {
    for (const ring of poly) {
      const n = ring.length / 2;
      let carry = spacing * 0.5;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const x0 = ring[i * 2];
        const z0 = ring[i * 2 + 1];
        const x1 = ring[j * 2];
        const z1 = ring[j * 2 + 1];
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 1e-6) continue;
        const nx = -(z1 - z0) / len;
        const nz = (x1 - x0) / len;
        let t = carry;
        while (t < len) {
          const px = x0 + ((x1 - x0) * t) / len;
          const pz = z0 + ((z1 - z0) * t) / len;
          const aPaved = isPaved(px + nx * 2.5, pz + nz * 2.5);
          const bPaved = isPaved(px - nx * 2.5, pz - nz * 2.5);
          if (aPaved !== bPaved) {
            const s = aPaved ? -1 : 1;
            L.add([px + nx * 1.2 * s, height + 0.35, pz + nz * 1.2 * s], COLORS.blue, COLORS.blue, null, 0.9, 0.75);
          }
          t += spacing;
        }
        carry = t - len;
      }
    }
  }
}

/**
 * Canvas "light pool" texture (additive apron illumination at night from the high masts).
 * @returns {{texture: THREE.Texture, rect: THREE.Vector4}}
 */
export function makeLightPool(masts, renderer) {
  const rect = new THREE.Vector4(0, 0, 1, 1);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 512, 512);
  if (masts.length) {
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < masts.length; i += 2) {
      minX = Math.min(minX, masts[i]);
      maxX = Math.max(maxX, masts[i]);
      minZ = Math.min(minZ, masts[i + 1]);
      maxZ = Math.max(maxZ, masts[i + 1]);
    }
    const pad = 150;
    const size = Math.max(maxX - minX, maxZ - minZ) + pad * 2;
    rect.set(minX - pad, minZ - pad, size, size);
    const sc = 512 / size;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < masts.length; i += 2) {
      const x = (masts[i] - rect.x) * sc;
      const y = (masts[i + 1] - rect.y) * sc;
      const r = 85 * sc;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,200,140,0.55)');
      grd.addColorStop(0.5, 'rgba(255,190,120,0.22)');
      grd.addColorStop(1, 'rgba(255,180,110,0)');
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return { texture: tex, rect };
}

/**
 * Build static + dynamic light sets.
 * @returns {{ static: THREE.Points, dynamic: THREE.Points, update(camera, time) }}
 */
export function buildLights({ strips, runways, data, surfaces, shared, extraStatic = [], beacon }) {
  const S = new LightList();
  for (const strip of strips) {
    const ends = {};
    for (const r of runways) if (r.airport === strip.airport && r.pair === strip.ref) ends[r.id] = r;
    addRunwayLights(S, strip, ends);
  }
  for (const r of runways) addApproachLights(S, r, (x, z) => !!surfaces[r.airport].sample(x, z));
  for (const [name, ap] of Object.entries(data)) {
    const surf = surfaces[name];
    addTaxiwayEdgeLights(S, ap.taxiways, ap.elevation, (x, z) => !!surf.sample(x, z));
    for (let i = 0; i < ap.masts.length; i += 2) {
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2;
        S.add([ap.masts[i] + Math.cos(ang) * 1.2, ap.elevation + 27, ap.masts[i + 1] + Math.sin(ang) * 1.2], COLORS.mast, COLORS.mast, null, 3.0, 1.3);
      }
    }
  }
  for (const e of extraStatic) S.add(e.p, e.color, e.color, null, e.size ?? 1.5, e.intensity ?? 1.5);

  const material = createLightMaterial(shared);
  const staticPts = new THREE.Points(S.toGeometry(), material);
  staticPts.name = 'airport-lights';
  staticPts.frustumCulled = false;

  // --- dynamic: PAPI units + beacon -----------------------------------------------------------
  const D = new LightList();
  const papis = [];
  for (const r of runways) {
    if (!r.papi) continue;
    const left = { x: r.dir.z, z: -r.dir.x };
    const face = { x: -r.dir.x, z: -r.dir.z };
    const angles = papiUnitAngles(r.ils.glideslopeDeg);
    for (let i = 0; i < 4; i++) {
      // i = 0 outermost (lowest angle) … 3 innermost (nearest the runway)
      const off = (3 - i) * 9;
      const p = [r.papi.x + left.x * off, r.elevation + 0.9, r.papi.z + left.z * off];
      const idx = D.add(p, COLORS.red, COLORS.none, face, -2.6, 1.6);
      papis.push({ idx, p, angle: angles[i] });
    }
  }
  let beaconIdx = -1;
  if (beacon) beaconIdx = D.add(beacon, COLORS.white, COLORS.white, null, -6, 0);
  const dynGeo = D.toGeometry();
  const dynamicPts = new THREE.Points(dynGeo, material);
  dynamicPts.name = 'airport-lights-dynamic';
  dynamicPts.frustumCulled = false;
  const colorAttr = dynGeo.getAttribute('colorF');
  colorAttr.setUsage(THREE.DynamicDrawUsage);
  const RED = COLORS.red;
  const WHITE = [1.0, 0.95, 0.9];

  return {
    static: staticPts,
    dynamic: dynamicPts,
    count: S.count + D.count,
    papis,
    /** Recolour PAPI units for the camera's eye position; rotate the beacon. */
    update(camPos, time) {
      const arr = colorAttr.array;
      for (const u of papis) {
        const ang = eyeAngleDeg(u.p[0], u.p[1], u.p[2], camPos.x, camPos.y, camPos.z);
        const w = papiUnitWhite(ang, u.angle);
        const k = u.idx * 3;
        const I = 1.6;
        arr[k] = (RED[0] + (WHITE[0] - RED[0]) * w) * I;
        arr[k + 1] = (RED[1] + (WHITE[1] - RED[1]) * w) * I;
        arr[k + 2] = (RED[2] + (WHITE[2] - RED[2]) * w) * I;
      }
      if (beaconIdx >= 0) {
        // two beams 180° apart (white / green), 12 rpm → 24 flashes per minute
        const az = Math.atan2(camPos.x - beacon[0], -(camPos.z - beacon[2]));
        const rot = time * Math.PI * 2 * 0.2;
        const beam = (off) => {
          let d = (az - rot - off) % (Math.PI * 2);
          if (d < -Math.PI) d += Math.PI * 2;
          if (d > Math.PI) d -= Math.PI * 2;
          return Math.exp(-((d / 0.12) ** 2));
        };
        const bw = beam(0) * 4;
        const bg = beam(Math.PI) * 4;
        const k = beaconIdx * 3;
        arr[k] = WHITE[0] * bw + COLORS.green[0] * bg;
        arr[k + 1] = WHITE[1] * bw + COLORS.green[1] * bg;
        arr[k + 2] = WHITE[2] * bw + COLORS.green[2] * bg;
      }
      colorAttr.needsUpdate = true;
    },
  };
}
