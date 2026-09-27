// Reusable aircraft parts built on geom.js: lifting surfaces with control-surface cut-outs,
// wheels/tyres, struts, blades. All take a ModelBuilder and write into its material buckets.
// Orientation is automatic (normals are checked against the expected outward direction), so the
// same code builds left and right wings, fins and blades.
import * as THREE from 'three';
import {
  emitSurface,
  emitCap,
  wingFn,
  wingSparFn,
  wingSectionOutline,
  stationSampler,
  newStation,
  revolveFn,
  profilePath,
  tubeFn,
  linspace,
  cosspace,
  mergeSamples,
} from './geom.js';

const _st = newStation();
const _st2 = newStation();

function upAt(sampler, s) {
  sampler(s, _st);
  return _st.up.toArray();
}

function dirAt(sampler, s) {
  sampler(s, _st);
  return _st.dir.toArray();
}

/** Unit span tangent (direction of increasing s) at s. */
function spanAt(sampler, s) {
  const e = 1e-3;
  sampler(Math.min(1, s + e), _st);
  sampler(Math.max(0, s - e), _st2);
  return _st.le.clone().sub(_st2.le).normalize().toArray();
}

const neg = (v) => v.map((x) => -x);

/**
 * Lifting surface (wing, stabiliser, fin) made of spanwise panels.
 *
 * spec = {
 *   stations: [...]   see geom.stationSampler (le, chord, tc, twist, camber, up, dir)
 *   camberP,          camber position
 *   mat: 'body', uv: mapper for the skin, uvEdge: mapper/swatch for spar faces + caps,
 *   spanSamples: samples per unit s (default 40), chordSamples (default 28),
 *   cuts: [{ s0, s1, x, bone, edge: 'te' (default) | 'le', uv?, mat? }]
 *          'te': control surface aft of chord fraction x (rounded nose at the hinge)
 *          'le': slat / leading-edge flap ahead of x (the fixed wing gets a rounded nose at x)
 *   capRoot (default false), capTip (default true)
 * }
 */
export function liftingSurface(mb, spec) {
  const sampler = stationSampler(spec.stations);
  const buf = mb.buf(spec.mat ?? 'body');
  const bone = typeof spec.bone === 'string' ? mb.boneIndex(spec.bone) : spec.bone ?? 0;
  const camberP = spec.camberP ?? 0.4;
  const nChord = spec.chordSamples ?? 28;
  const perS = spec.spanSamples ?? 40;
  const cuts = (spec.cuts ?? []).map((c) => ({ edge: 'te', ...c }));
  const uv = spec.uv;
  const uvEdge = spec.uvEdge ?? spec.uv;
  const knots = sampler.knots;
  const ts = spec.thicknessScale ?? 1;
  const boneOf = (b) => (typeof b === 'string' ? mb.boneIndex(b) : b ?? bone);

  const bps = [0, 1, ...cuts.flatMap((c) => [c.s0, c.s1])].filter((v) => v >= 0 && v <= 1).sort((a, b) => a - b);
  const breaks = bps.filter((v, i) => i === 0 || v - bps[i - 1] > 1e-6);
  const spanSamples = (s0, s1) => {
    const n = Math.max(2, Math.ceil((s1 - s0) * perS) + 1);
    return mergeSamples(linspace(n, s0, s1), knots.filter((k) => k > s0 && k < s1));
  };
  const covering = (edge, a, b) => cuts.find((c) => c.edge === edge && c.s0 <= a + 1e-6 && c.s1 >= b - 1e-6) ?? null;

  for (let i = 0; i < breaks.length - 1; i++) {
    const a = breaks[i];
    const b = breaks[i + 1];
    const ss = spanSamples(a, b);
    const sm = (a + b) / 2;
    const up = upAt(sampler, sm);
    const le = covering('le', a, b);
    const te = covering('te', a, b);
    const x0 = le ? le.x : 0;
    const x1 = te ? te.x : 1;
    // fixed skin
    const fixedFn = wingFn(sampler, { x0, x1, part: le ? 'surface' : 'full', camberP, thicknessScale: ts });
    emitSurface(buf, fixedFn, ss, cosspace(Math.max(10, Math.round(nChord * (x1 - x0 * 0.5)))), { uv, bone, expect: { s: sm, t: le ? 0.2 : 0.25, dir: up } });
    if (te) {
      // cove wall + control surface
      emitSurface(buf, wingSparFn(sampler, te.x, { camberP }), ss, linspace(3), { uv: uvEdge, bone, expect: { s: sm, t: 0.5, dir: dirAt(sampler, sm) } });
      const cb = boneOf(te.bone);
      const cbuf = te.mat ? mb.buf(te.mat) : buf;
      emitSurface(cbuf, wingFn(sampler, { x0: te.x, x1: 1, part: 'surface', camberP, thicknessScale: ts }), ss, cosspace(Math.max(10, Math.round(nChord * 0.6))), {
        uv: te.uv ?? uv,
        bone: cb,
        expect: { s: sm, t: 0.2, dir: up },
      });
      for (const [sc, sign] of [[a, -1], [b, 1]]) {
        if (Math.abs(sc - (sign < 0 ? te.s0 : te.s1)) > 1e-6) continue;
        const out = spanAt(sampler, sc);
        emitCap(cbuf, wingSectionOutline(sampler, sc, { x0: te.x, x1: 1, n: 14, camberP, part: 'surface', thicknessScale: ts }), { uv: te.uvCap ?? uvEdge, bone: cb, outward: sign > 0 ? out : neg(out) });
      }
    }
    if (le) {
      // slat: nose piece [0, x] closed at its back
      const lb = boneOf(le.bone);
      const lbuf = le.mat ? mb.buf(le.mat) : buf;
      emitSurface(lbuf, wingFn(sampler, { x0: 0, x1: le.x, camberP, thicknessScale: ts }), ss, cosspace(Math.max(10, Math.round(nChord * 0.5))), { uv: le.uv ?? uv, bone: lb, expect: { s: sm, t: 0.25, dir: up } });
      emitSurface(lbuf, wingSparFn(sampler, le.x, { camberP }), ss, linspace(3), { uv: uvEdge, bone: lb, expect: { s: sm, t: 0.5, dir: dirAt(sampler, sm) } });
      for (const [sc, sign] of [[a, -1], [b, 1]]) {
        if (Math.abs(sc - (sign < 0 ? le.s0 : le.s1)) > 1e-6) continue;
        const out = spanAt(sampler, sc);
        emitCap(lbuf, wingSectionOutline(sampler, sc, { x0: 0, x1: le.x, n: 12, camberP, thicknessScale: ts }), { uv: uvEdge, bone: lb, outward: sign > 0 ? out : neg(out) });
      }
    }
    // walls where a cut starts/ends next to plain skin (x ∈ [te.x, 1] or [0, le.x] of the neighbour)
    for (const [sc, sign] of [[a, 1], [b, -1]]) {
      if (sc <= 1e-6 || sc >= 1 - 1e-6) continue;
      const na = sign > 0 ? breaks[i - 1] : b;
      const nb = sign > 0 ? a : breaks[i + 2];
      if (na === undefined || nb === undefined) continue;
      const out = spanAt(sampler, sc);
      const dir = sign > 0 ? out : neg(out);
      if (te && !covering('te', na, nb)) {
        emitCap(buf, wingSectionOutline(sampler, sc, { x0: te.x, x1: 1, n: 12, camberP, thicknessScale: ts }), { uv: uvEdge, bone, outward: dir });
      }
      if (le && !covering('le', na, nb)) {
        emitCap(buf, wingSectionOutline(sampler, sc, { x0: 0, x1: le.x, n: 10, camberP, thicknessScale: ts }), { uv: uvEdge, bone, outward: dir });
      }
    }
  }
  if (spec.capRoot) {
    emitCap(buf, wingSectionOutline(sampler, 0, { n: 24, camberP, thicknessScale: ts }), { uv: uvEdge, bone, outward: neg(spanAt(sampler, 0)) });
  }
  if (spec.capTip !== false) {
    emitCap(buf, wingSectionOutline(sampler, 1, { n: 24, camberP, thicknessScale: ts }), { uv: uvEdge, bone, outward: spanAt(sampler, 1) });
  }
  return sampler;
}

/**
 * Thin panel lying on the upper (side = 1) or lower (-1) skin between chord fractions x0..x1 and
 * span s0..s1 (spoilers, speed brakes, doors): outer skin + an inner face, bound to `bone`.
 */
export function skinPanel(mb, sampler, { s0, s1, x0, x1, side = 1, bone = 0, uv, uvInner, lift = 0.012, thickness = 0.02, camberP = 0.4, mat = 'body' }) {
  const buf = mb.buf(mat);
  const b = typeof bone === 'string' ? mb.boneIndex(bone) : bone;
  const st = newStation();
  const base = wingFn(sampler, { x0, x1, part: side > 0 ? 'upper' : 'lower', camberP });
  const mk = (off) => (s, t, out) => {
    const ss = s0 + (s1 - s0) * s;
    base(ss, t, out);
    sampler(ss, st);
    out.addScaledVector(st.up, side * off);
  };
  const sm = 0.5;
  const upv = upAt(sampler, s0 + (s1 - s0) * sm).map((v) => v * side);
  emitSurface(buf, mk(lift), linspace(Math.max(3, Math.ceil((s1 - s0) * 30))), linspace(6), { uv, bone: b, expect: { s: sm, t: 0.5, dir: upv } });
  emitSurface(buf, mk(lift - thickness), linspace(Math.max(3, Math.ceil((s1 - s0) * 30))), linspace(6), { uv: uvInner ?? uv, bone: b, expect: { s: sm, t: 0.5, dir: upv.map((v) => -v) } });
}

/** Position on a lifting surface: s (span), x (chord fraction), side (+1 upper, -1 lower, 0 camber line). */
export function surfacePoint(sampler, s, x, side = 0, out = new THREE.Vector3()) {
  const fn = wingFn(sampler, { x0: x, x1: x });
  if (side > 0) fn(s, 0.25, out);
  else if (side < 0) fn(s, 0.75, out);
  else {
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    fn(s, 0.25, a);
    fn(s, 0.75, b);
    out.addVectors(a, b).multiplyScalar(0.5);
  }
  return out;
}

/**
 * Wheel with tyre + hubs, axle along X, centred at c.
 * opts: radius, width, hubRadius, bone, uvTyre, uvHub (swatch/mapper), segments
 */
export function wheel(mb, c, { radius, width, hubRadius = radius * 0.55, bone = 0, uvTyre, uvHub, segments = 28, mat = 'body', hubDepth = 0.3, sides = [-1, 1] }) {
  const buf = mb.buf(mat);
  const w = width / 2;
  const r = radius;
  const shoulder = Math.min(w * 0.55, r * 0.25);
  const tyre = profilePath(
    [
      [-w * 0.78, hubRadius],
      [-w, hubRadius + (r - hubRadius) * 0.35],
      [-w, r - shoulder],
      [-w * 0.72, r - shoulder * 0.12],
      [0, r],
      [w * 0.72, r - shoulder * 0.12],
      [w, r - shoulder],
      [w, hubRadius + (r - hubRadius) * 0.35],
      [w * 0.78, hubRadius],
    ],
    true,
  );
  const fn = revolveFn(tyre, { center: c, axis: [1, 0, 0], ref: [0, 1, 0] });
  emitSurface(buf, fn, linspace(16), linspace(segments + 1), { uv: uvTyre, bone, periodicT: true, expect: { s: 0.5, t: 0, dir: [0, 1, 0] } });
  for (const side of sides) {
    const x0 = side * w * 0.78;
    const hub = profilePath(
      [
        [x0, hubRadius],
        [x0 - side * w * hubDepth, hubRadius * 0.8],
        [x0 - side * w * hubDepth, hubRadius * 0.35],
        [x0 + side * w * 0.05, hubRadius * 0.25],
        [x0 + side * w * 0.05, 0.0001],
      ],
      false,
    );
    const hf = revolveFn(hub, { center: c, axis: [1, 0, 0], ref: [0, 1, 0] });
    emitSurface(buf, hf, linspace(6), linspace(segments + 1), {
      uv: typeof uvHub === 'function' && uvHub.length === 1 ? uvHub(side) : uvHub,
      bone,
      periodicT: true,
      expect: { s: 0.9, t: 0.1, dir: [side, 0, 0] },
    });
  }
}

/** Straight strut between two points. r: number or [a, b] (a along `side`), taper = tip/root. */
export function strut(mb, from, to, r, { bone = 0, uv, side = [0, 0, 1], segments = 10, mat = 'body', taper = 1, caps = true }) {
  const fn = tubeFn(
    [from, to],
    (s) => {
      const k = 1 + (taper - 1) * s;
      return Array.isArray(r) ? [r[0] * k, r[1] * k] : r * k;
    },
    { side },
  );
  tubeEmit(mb, fn, 2, segments, { bone, uv, mat, caps, from, to });
}

/** Polyline tube (pipes, antennas, gear legs with bends). r: number | [a,b] | (s) => … */
export function pipe(mb, path, r, { bone = 0, uv, segments = 8, mat = 'body', side = [1, 0, 0], caps = true }) {
  const fn = tubeFn(path, r, { side });
  tubeEmit(mb, fn, Math.max(2, path.length * 2), segments, { bone, uv, mat, caps, from: path[0], to: path[path.length - 1] });
}

function tubeEmit(mb, fn, rows, segments, { bone, uv, mat, caps, from, to }) {
  const buf = mb.buf(mat);
  const center = new THREE.Vector3();
  emitSurface(buf, fn, linspace(rows), linspace(segments + 1), {
    uv,
    bone,
    periodicT: true,
    expect: {
      s: 0.5,
      t: 0.1,
      dir: (p) => {
        // outward = away from the axis point at s = .5
        const a = new THREE.Vector3();
        const b = new THREE.Vector3();
        fn(0.5, 0, a);
        fn(0.5, 0.5, b);
        center.addVectors(a, b).multiplyScalar(0.5);
        return p.clone().sub(center);
      },
    },
  });
  if (!caps) return;
  const axis = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize().toArray();
  for (const [s, out] of [
    [0, neg(axis)],
    [1, axis],
  ]) {
    const pts = [];
    for (let i = 0; i < segments; i++) {
      const p = new THREE.Vector3();
      fn(s, i / segments, p);
      pts.push(p);
    }
    emitCap(buf, pts, { uv, bone, outward: out });
  }
}

/**
 * Propeller / fan blade: twisted, tapered thin airfoil from rRoot to rTip along `radial`, rotating
 * about `axis` (thrust direction; rotation is right-handed about it). chord(u), pitch(u) (rad).
 */
export function blade(mb, { hub, axis, radial, rRoot, rTip, chord, pitch, tc = 0.08, bone = 0, uv, mat = 'body', spanSamples = 10, chordSamples = 10, sweep = null, rake = null }) {
  const H = new THREE.Vector3(...hub);
  const A = new THREE.Vector3(...axis).normalize();
  const R = new THREE.Vector3(...radial).normalize();
  const T = new THREE.Vector3().crossVectors(A, R).normalize(); // direction of motion
  const stations = [];
  const N = 6;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const r = rRoot + (rTip - rRoot) * u;
    const c = chord(u);
    const p = pitch(u);
    const dir = T.clone().multiplyScalar(-Math.cos(p)).addScaledVector(A, -Math.sin(p)); // LE → TE
    const up = new THREE.Vector3().crossVectors(R, dir).normalize().negate(); // suction side ≈ forward
    const sw = sweep ? sweep(u) : 0;
    const le = H.clone()
      .addScaledVector(R, r)
      .addScaledVector(dir, -c * 0.35 + sw)
      .addScaledVector(A, rake ? rake(u) : 0);
    stations.push({ le: le.toArray(), chord: c, tc, dir: dir.toArray(), up: up.toArray() });
  }
  const sampler = stationSampler(stations);
  const buf = mb.buf(mat);
  emitSurface(buf, wingFn(sampler, {}), linspace(spanSamples), cosspace(chordSamples), {
    uv,
    bone,
    expect: { s: 0.5, t: 0.25, dir: upAt(sampler, 0.5) },
  });
  emitCap(buf, wingSectionOutline(sampler, 1, { n: 10 }), { uv, bone, outward: R.toArray() });
  emitCap(buf, wingSectionOutline(sampler, 0, { n: 10 }), { uv, bone, outward: R.clone().negate().toArray() });
  return sampler;
}
