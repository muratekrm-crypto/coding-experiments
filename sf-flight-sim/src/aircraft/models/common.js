// Shared helpers for the procedural aircraft models: planforms, materials, design-frame fitting
// against the flight config, and rig animation helpers.
import * as THREE from 'three';
import { lerp, wingGeometry } from '../geom.js';

/**
 * Linear planform through key stations sorted by span coordinate `s` (meters along the span).
 * key: { s, le:[x,y,z], chord, t, twist?, up?:[x,y,z], dir?:[x,y,z] }
 */
export function planform(keys) {
  const s0 = keys[0].s;
  const s1 = keys[keys.length - 1].s;
  const at = (s) => {
    let i = 0;
    while (i < keys.length - 2 && s > keys[i + 1].s) i++;
    const a = keys[i];
    const b = keys[i + 1];
    const t = Math.min(Math.max((s - a.s) / (b.s - a.s || 1), 0), 1);
    const L = (u, v) => lerp(u, v, t);
    const LA = (u, v) => (u && v ? [L(u[0], v[0]), L(u[1], v[1]), L(u[2], v[2])] : u ?? v);
    return {
      le: LA(a.le, b.le),
      chord: L(a.chord, b.chord),
      t: L(a.t, b.t),
      twist: L(a.twist ?? 0, b.twist ?? 0),
      up: LA(a.up, b.up),
      dir: LA(a.dir, b.dir),
      s: (s - s0) / (s1 - s0),
    };
  };
  return {
    s0,
    s1,
    at,
    /** stations from sa to sb (n segments); always includes key stations inside the range */
    stations(sa, sb, n = 4) {
      const ss = new Set();
      for (let i = 0; i <= n; i++) ss.add(+(sa + ((sb - sa) * i) / n).toFixed(5));
      for (const k of keys) if (k.s > sa && k.s < sb) ss.add(k.s);
      return [...ss].sort((x, y) => x - y).map(at);
    },
    /** point on the chord line at span s, chord fraction c */
    point(s, c) {
      const st = at(s);
      const dir = st.dir ?? [0, 0, 1];
      return [st.le[0] + dir[0] * c * st.chord, st.le[1] + dir[1] * c * st.chord, st.le[2] + dir[2] * c * st.chord];
    },
  };
}

/** Wing piece between span coordinates with chord slice; options forwarded to wingGeometry. */
export function wingPiece(pf, sa, sb, { c0 = 0, c1 = 1, n = 4, ...opts } = {}) {
  const st = pf.stations(sa, sb, n);
  return wingGeometry({ stations: st, c0, c1, ...opts });
}

/** Hinge axis (unit, model space) along chord fraction c between span sa and sb. */
export function hingeAxis(pf, sa, sb, c) {
  const a = pf.point(sa, c);
  const b = pf.point(sb, c);
  return new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
}

/** Body PBR material using the atlas (map + ORM: R bump, G roughness, B metalness). */
export function bodyMaterial(tex, { envMapIntensity = 1.0, bumpScale = 0.6 } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.map,
    roughnessMap: tex.orm,
    metalnessMap: tex.orm,
    bumpMap: tex.orm,
    bumpScale,
    roughness: 1,
    metalness: 1,
    envMapIntensity,
  });
  if (!tex.map) {
    m.roughness = 0.45;
    m.metalness = 0.1;
    m.color.set(0xdddddd);
  }
  m.name = 'aircraft-body';
  return m;
}

/** Transparent tinted glass (canopies). */
export function glassMaterial({ color = 0x9fb3c4, opacity = 0.28, envMapIntensity = 1.6 } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.04,
    metalness: 0.1,
    transparent: true,
    opacity,
    depthWrite: false,
    envMapIntensity,
    side: THREE.FrontSide,
  });
  m.name = 'aircraft-glass';
  return m;
}

/**
 * Fits the design frame (ground y = 0, z aft from the nose) to the physics body frame
 * (CG at origin, ground at y = -gearHeight). The main-gear axle station of the design is aligned with
 * the config's main wheels so the wheels sit exactly where the physics puts them.
 * @returns {{cgZ:number, gearHeight:number, toDesign(p):number[], wheels: {x,y,z,role}[]}}
 */
export function fitToConfig(design, config) {
  const gearHeight = config?.gearHeight ?? design.gearHeight;
  const cfgWheels = config?.gear?.wheels;
  let cgZ = design.cgZ;
  let wheels = null;
  if (Array.isArray(cfgWheels) && cfgWheels.length >= 3) {
    const mains = cfgWheels.filter((w) => Math.abs(w.x ?? 0) > 0.3);
    const fronts = cfgWheels.filter((w) => Math.abs(w.x ?? 0) <= 0.3);
    if (mains.length && fronts.length) {
      const mainZ = mains.reduce((a, w) => a + w.z, 0) / mains.length;
      cgZ = design.mainZ - mainZ;
      // Wheels are modelled AT REST (static compression: tyre bottom on the ground, y = 0 in the
      // design frame = -gearHeight in the body frame). The config's w.y is the fully extended
      // position -(gearHeight + staticCompression); animate() offsets by (compression - rest).
      wheels = cfgWheels.map((w) => ({
        x: w.x,
        y: 0,
        z: w.z + cgZ,
        rest: Number.isFinite(w.y) ? Math.max(0, -w.y - gearHeight) : w.staticCompression ?? 0,
        role: Math.abs(w.x) <= 0.3 ? 'nose' : w.x > 0 ? 'mainR' : 'mainL',
        cfg: w,
      }));
    }
  }
  if (!wheels) {
    wheels = design.wheels.map((w) => ({ ...w, y: 0, rest: 0 }));
  }
  return {
    cgZ,
    gearHeight,
    wheels,
    /** body-frame point -> design frame */
    toDesign: (p) => [p[0], p[1] + gearHeight, p[2] + cgZ],
    /** design-frame point -> body frame */
    toBody: (p) => [p[0], p[1] - gearHeight, p[2] - cgZ],
  };
}

/**
 * Converts the design-frame lights/anchors of a model to the body frame and derives the wheel
 * contact points (body frame) the effects and tests use.
 */
export function toBodyFrame(fit, { lights = [], anchors = {} }) {
  const tb = (p) => fit.toBody(p);
  const conv = (v) => (Array.isArray(v) && Array.isArray(v[0]) ? v.map(tb) : Array.isArray(v) ? tb(v) : v);
  return {
    lights: lights.map((l) => ({ ...l, pos: tb(l.pos) })),
    anchors: Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, conv(v)])),
    wheelContacts: fit.wheels.map((w, i) => ({ i, role: w.role, pos: tb([w.x, w.y, w.z]), rest: w.rest ?? 0 })),
  };
}

/**
 * Motion-blurred propeller disc (transparent, 1 draw call). Radial alpha follows the blade chord,
 * faint blade "ghosts" sweep around; opacity is lowered from the cockpit. Takes the env-owned fog
 * (altitude haze + Karl the Fog) like the airframe: pass ctx.env.fogUniforms (kept by reference).
 */
export function propDisc(radius, hubR, { blades = 2, color = 0x1a1b1d, tip = 0xe9e9e2, fogUniforms = null } = {}) {
  const g = new THREE.RingGeometry(hubR, radius, 64, 1);
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...(fogUniforms ?? {}),
    uAngle: { value: 0 },
    uOpacity: { value: 0 },
    uLight: { value: 1 }, // unlit shader: dimmed with the scene light (night)
    uBlades: { value: blades },
    uR0: { value: hubR / radius },
    uColor: { value: new THREE.Color(color) },
    uTip: { value: new THREE.Color(tip) },
  };
  const m = new THREE.ShaderMaterial({
    name: 'prop-disc',
    uniforms,
    transparent: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vP;
      void main() {
        vP = position.xy;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      uniform float uAngle, uOpacity, uBlades, uR0, uLight;
      uniform vec3 uColor, uTip;
      varying vec2 vP;
      void main() {
        #include <logdepthbuf_fragment>
        float R = ${radius.toFixed(4)};
        float r = length(vP) / R;
        float a = atan(vP.y, vP.x);
        // blade chord distribution -> time-averaged coverage
        float chord = mix(0.55, 1.0, smoothstep(uR0, 0.55, r)) * mix(1.0, 0.45, smoothstep(0.8, 1.0, r));
        float ghost = 0.5 + 0.5 * cos(uBlades * (a - uAngle));
        float cover = chord * (0.55 + 0.45 * pow(ghost, 5.0));
        float tipBand = smoothstep(0.9, 0.93, r) * (1.0 - smoothstep(0.985, 1.0, r));
        vec3 col = mix(uColor, uTip, tipBand) * uLight;
        float edge = 1.0 - smoothstep(0.97, 1.0, r);
        gl_FragColor = vec4(col, uOpacity * cover * edge);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'prop-disc';
  mesh.renderOrder = 5;
  return { mesh, uniforms };
}

// --- rig helpers (zero allocation) ------------------------------------------------------------
const _q = new THREE.Quaternion();

/** bone rotation about a rest-frame axis */
export function rot(bone, axis, angle) {
  if (bone) bone.quaternion.setFromAxisAngle(axis, angle);
}

/** bone offset from its rest position */
export function offset(bone, dir, amount) {
  if (bone) bone.position.copy(bone.userData.rest).addScaledVector(dir, amount);
}

/** compose: rotation a about axisA then b about axisB (both rest frame) */
export function rot2(bone, axisA, a, axisB, b) {
  if (!bone) return;
  bone.quaternion.setFromAxisAngle(axisA, a);
  _q.setFromAxisAngle(axisB, b);
  bone.quaternion.multiply(_q);
}

/** hide (scale 0) / show a bone's geometry */
export function show(bone, visible, s = 1) {
  if (bone) bone.scale.setScalar(visible ? s : 1e-4);
}

export const DEG = Math.PI / 180;
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
