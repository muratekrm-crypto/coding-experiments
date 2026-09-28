// FlightGear animation runtime (agent M).
// anim.json (tools/M/convert.py) -> pre-compiled closures that drive THREE.Bone transforms and material
// states from the FG property emulation (props.js). Zero allocations per frame.
//
// Expression JSON: number | ["p", path] | ["s", str] | [op, ...]   (see tools/M/animcompile.py)
// Condition JSON:  true | false | ["and", ...] | ["or", ...] | ["not", c] | ["p", path] | [cmp, a, b, prec?]
// Bone animation types (body frame, bone origin = pivot):
//   rot {v: deg, ax}  spin {v: rpm, ax}  tr {v: m, ax}  sc {v: [x,y,z]}  sel {c}  rng {min,max}
//   bb {sph}  flash {...}  dsc {tab,...}  timed {d, d0, n}  tk {i}      (+ optional c = condition)
// State (material) animation types: mat {em, df, amb, sp, al, tex}  tt {v, ax}  trot {v, ctr}  blend {v}
import * as THREE from 'three';

const D2R = Math.PI / 180;

// ------------------------------------------------------------------------------------------
// expressions / conditions

export function compileExpr(e, props) {
  if (typeof e === 'number') return () => e;
  if (typeof e === 'boolean') { const v = e ? 1 : 0; return () => v; }
  if (!Array.isArray(e)) return () => 0;
  const op = e[0];
  if (op === 'p') return props.getter(e[1]);
  if (op === 's') { const v = Number(e[1]); const n = Number.isFinite(v) ? v : 0; return () => n; }
  const a = [];
  for (let i = 1; i < e.length; i++) {
    if ((op === 'table' && i === 2) || (op === '?' && i === 1)) { a.push(null); continue; }
    a.push(compileExpr(e[i], props));
  }
  const [f0, f1, f2] = a;
  switch (op) {
    case '+': if (a.length === 2) return () => f0() + f1();
      return () => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i](); return s; };
    case '-': if (a.length === 1) return () => -f0();
      if (a.length === 2) return () => f0() - f1();
      return () => { let s = f0(); for (let i = 1; i < a.length; i++) s -= a[i](); return s; };
    case '*': if (a.length === 2) return () => f0() * f1();
      return () => { let s = 1; for (let i = 0; i < a.length; i++) s *= a[i](); return s; };
    case '/': return () => { const d = f1(); return d ? f0() / d : 0; };
    case 'neg': return () => -f0();
    case 'abs': return () => Math.abs(f0());
    case 'min': return () => { let s = Infinity; for (let i = 0; i < a.length; i++) s = Math.min(s, a[i]()); return s; };
    case 'max': return () => { let s = -Infinity; for (let i = 0; i < a.length; i++) s = Math.max(s, a[i]()); return s; };
    case 'clip': { const lo = e[2], hi = e[3]; return () => { const v = f0(); return v < lo ? lo : v > hi ? hi : v; }; }
    case 'sin': return () => Math.sin(f0());
    case 'cos': return () => Math.cos(f0());
    case 'tan': return () => Math.tan(f0());
    case 'asin': return () => Math.asin(Math.max(-1, Math.min(1, f0())));
    case 'acos': return () => Math.acos(Math.max(-1, Math.min(1, f0())));
    case 'atan': return () => Math.atan(f0());
    case 'atan2': return () => Math.atan2(f0(), f1());
    case 'pow': return () => Math.pow(f0(), f1());
    case 'sqrt': return () => Math.sqrt(Math.max(0, f0()));
    case 'sqr': return () => { const v = f0(); return v * v; };
    case 'floor': return () => Math.floor(f0());
    case 'ceil': return () => Math.ceil(f0());
    case 'round': return () => Math.round(f0());
    case 'mod': return () => { const d = f1(); return d ? f0() % d : 0; };
    case 'd2r': return () => f0() * D2R;
    case 'r2d': return () => f0() / D2R;
    case 'exp': return () => Math.exp(f0());
    case 'ln': return () => { const v = f0(); return v > 0 ? Math.log(v) : 0; };
    case 'log10': return () => { const v = f0(); return v > 0 ? Math.log10(v) : 0; };
    case 'table': return tableFn(f0, e[2]);
    case 'step': { const step = e[3], scroll = e[4] || 0;
      return () => stepMod(f0(), step, scroll); }
    case '?': { const c = compileCond(e[1], props); return () => (c() ? f1() : f2()); }
    default: return () => 0;
  }
}

export function stepMod(v, step, scroll) {
  if (!(step > 0)) return v;
  let mod = Math.floor(v / step) * step;
  const rem = v - mod;
  if (scroll > 0 && rem > step - scroll) mod += (rem - (step - scroll)) * step / scroll;
  return mod;
}

function tableFn(fx, tab) {
  const n = tab.length, xs = new Float64Array(n), ys = new Float64Array(n);
  for (let i = 0; i < n; i++) { xs[i] = tab[i][0]; ys[i] = tab[i][1]; }
  return () => interp(xs, ys, fx());
}
export function interp(xs, ys, x) {
  const n = xs.length;
  if (!n) return 0;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
  const d = xs[hi] - xs[lo];
  return d ? ys[lo] + (ys[hi] - ys[lo]) * (x - xs[lo]) / d : ys[lo];
}

const isStr = (x) => Array.isArray(x) && x[0] === 's' && !Number.isFinite(Number(x[1]));

export function compileCond(c, props) {
  if (c === true || c === undefined || c === null) return () => true;
  if (c === false) return () => false;
  if (!Array.isArray(c)) return () => !!c;
  const op = c[0];
  if (op === 'and') { const a = c.slice(1).map((x) => compileCond(x, props)); return () => { for (let i = 0; i < a.length; i++) if (!a[i]()) return false; return true; }; }
  if (op === 'or') { const a = c.slice(1).map((x) => compileCond(x, props)); return () => { for (let i = 0; i < a.length; i++) if (a[i]()) return true; return false; }; }
  if (op === 'not') { const f = compileCond(c[1], props); return () => !f(); }
  if (op === 'p') { const g = props.getter(c[1]); return () => g() !== 0; }
  if (op === '==' || op === '!=' || op === '<' || op === '<=' || op === '>' || op === '>=') {
    const A = c[1], B = c[2];
    if (isStr(A) || isStr(B)) {                       // string comparison
      const sa = strGetter(A, props), sb = strGetter(B, props);
      if (op === '==') return () => sa() === sb();
      if (op === '!=') return () => sa() !== sb();
      if (op === '<') return () => sa() < sb();
      if (op === '<=') return () => sa() <= sb();
      if (op === '>') return () => sa() > sb();
      return () => sa() >= sb();
    }
    const fa = compileExpr(A, props), fb = compileExpr(B, props);
    const prec = c[3];
    switch (op) {
      case '==': return prec !== undefined ? () => Math.abs(fa() - fb()) <= prec : () => Math.abs(fa() - fb()) < 1e-9;
      case '!=': return () => Math.abs(fa() - fb()) >= 1e-9;
      case '<': return () => fa() < fb();
      case '<=': return () => fa() <= fb();
      case '>': return () => fa() > fb();
      default: return () => fa() >= fb();
    }
  }
  return () => true;
}

function strGetter(x, props) {
  if (Array.isArray(x) && x[0] === 's') { const s = String(x[1]); return () => s; }
  if (Array.isArray(x) && x[0] === 'p') return props.stringGetter(x[1]);
  const f = compileExpr(x, props);
  return () => String(f());
}

// ------------------------------------------------------------------------------------------
// bones

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _m = new THREE.Matrix4();

/**
 * Build the THREE.Bone hierarchy from anim.json and compile one updater per animated bone.
 * Returns { bones, root, update(ctx) } where ctx = { dt, t, camLocal (Vector3, camera position in the
 * model's local body frame), camDist }.
 */
export function buildBones(anim, props) {
  const bones = [];
  const ups = [];
  for (let i = 0; i < anim.bones.length; i++) {
    const b = anim.bones[i];
    const bone = new THREE.Bone();
    bone.name = b.n || `b${i}`;
    const pv = b.pv || [0, 0, 0];
    if (b.p >= 0) {
      const pp = anim.bones[b.p].pv || [0, 0, 0];
      bone.position.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]);
      bones[b.p].add(bone);
    } else bone.position.set(pv[0], pv[1], pv[2]);
    bone.userData.rest = bone.position.clone();
    bone.userData.pivot = new THREE.Vector3(pv[0], pv[1], pv[2]);
    bones.push(bone);
    if (b.a) { const u = compileBone(bone, b.a, props, bones, anim); if (u) ups.push(u); }
  }
  // timed children -> their parent timed controller
  const root = bones[0];
  return {
    bones, root,
    update(ctx) { for (let i = 0; i < ups.length; i++) ups[i](ctx); },
  };
}

function hide(bone) { bone.scale.setScalar(1e-6); bone.userData.hidden = true; }
function show(bone) { if (bone.userData.hidden) { bone.scale.setScalar(1); bone.userData.hidden = false; } }

function compileBone(bone, a, props, bones, anim) {
  const cond = a.c !== undefined ? compileCond(a.c, props) : null;
  const rest = bone.userData.rest;
  switch (a.t) {
    case 'rot': {
      const v = compileExpr(a.v, props), ax = new THREE.Vector3(...a.ax).normalize();
      let last = NaN;
      return () => {
        if (cond && !cond()) return;
        const deg = v();
        if (deg === last) return;
        last = deg;
        bone.quaternion.setFromAxisAngle(ax, deg * D2R);
      };
    }
    case 'spin': {
      const v = compileExpr(a.v, props), ax = new THREE.Vector3(...a.ax).normalize();
      let ang = 0;
      return (ctx) => {
        if (cond && !cond()) return;
        ang = (ang + v() / 60 * 360 * ctx.dt) % 360;
        bone.quaternion.setFromAxisAngle(ax, ang * D2R);
        bone.userData.spinRpm = v();
      };
    }
    case 'tr': {
      const v = compileExpr(a.v, props), ax = new THREE.Vector3(...a.ax).normalize();
      return () => {
        if (cond && !cond()) return;
        const d = v();
        bone.position.copy(rest).addScaledVector(ax, d);
      };
    }
    case 'sc': {
      const fx = compileExpr(a.v[0], props), fy = compileExpr(a.v[1], props), fz = compileExpr(a.v[2], props);
      return () => {
        if (cond && !cond()) return;
        if (bone.userData.hidden) return;
        bone.scale.set(fx() || 1e-6, fy() || 1e-6, fz() || 1e-6);
      };
    }
    case 'sel': {
      const c = compileCond(a.c, props);
      return () => { if (c()) show(bone); else hide(bone); };
    }
    case 'rng': {
      const lo = a.min, hi = a.max;
      return (ctx) => { const d = ctx.camDist; if (d >= lo && d < hi) show(bone); else hide(bone); };
    }
    case 'bb': {
      // FG billboards face the viewer with their model +X axis (= body +Z). World-space solution so
      // animated parents are handled: Qworld(+Z) = dir(camera - bone); local = parentWorld^-1 * Qworld.
      const sph = a.sph !== false;
      return (ctx) => {
        if (!ctx.camWorld) return;
        bone.getWorldPosition(_v);
        _v.subVectors(ctx.camWorld, _v);
        if (_v.lengthSq() < 1e-8) return;
        _v.normalize();
        _q.setFromUnitVectors(_v2.set(0, 0, 1), _v);
        if (!sph && ctx.modelUp) { /* cylindrical: keep upright (approximation: spherical) */ }
        if (bone.parent) { bone.parent.getWorldQuaternion(_q2).invert(); bone.quaternion.copy(_q2.multiply(_q)); }
        else bone.quaternion.copy(_q);
      };
    }
    case 'flash': {
      const ax = new THREE.Vector3(...a.ax).normalize();
      return (ctx) => {
        _v.copy(ctx.camLocal).sub(bone.userData.pivot).normalize();
        let c = ax.dot(_v);
        if (a.two) c = Math.abs(c);
        let s = c > 0 ? Math.pow(c, a.pow) * a.f + a.o : a.o;
        s = Math.max(a.min, Math.min(a.max, s));
        if (s < 1e-4) hide(bone); else { bone.userData.hidden = false; bone.scale.setScalar(s); }
      };
    }
    case 'dsc': {
      const tab = a.tab || [[0, 1], [1e6, 1]];
      const xs = new Float64Array(tab.map((r) => r[0])), ys = new Float64Array(tab.map((r) => r[1]));
      return (ctx) => {
        _v.copy(ctx.camLocal).sub(bone.userData.pivot);
        let s = interp(xs, ys, _v.length()) * a.f + a.o;
        s = Math.max(a.min, Math.min(a.max, s));
        bone.scale.setScalar(Math.max(1e-6, s));
      };
    }
    case 'timed': {
      const n = a.n || 0, d = a.d || [], d0 = a.d0 || 1;
      const dur = []; let total = 0;
      for (let i = 0; i < n; i++) { dur.push(d[i] ?? d0); total += d[i] ?? d0; }
      bone.userData.timed = { n, dur, total, idx: 0 };
      return (ctx) => {
        if (!n || !(total > 0)) return;
        let t = ctx.t % total, k = 0;
        while (k < n - 1 && t >= dur[k]) { t -= dur[k]; k++; }
        bone.userData.timed.idx = k;
      };
    }
    case 'tk': {
      const i = a.i;
      return () => {
        const p = bone.parent?.userData?.timed;
        if (!p) return;
        if (p.idx === i) show(bone); else hide(bone);
      };
    }
    default: return null;
  }
}

// ------------------------------------------------------------------------------------------
// material states

const _c = new THREE.Color();

/**
 * Compile state animations for a material. `mat` is the (unique) material of the meshes that carry
 * the state. Returns an updater or null.
 */
export function compileState(state, mat, props, opts = {}) {
  const fns = [];
  const base = {
    color: mat.color ? mat.color.clone() : null,
    emissive: mat.emissive ? mat.emissive.clone() : null,
    opacity: mat.opacity,
  };
  const emScale = opts.emissiveScale ?? 4.0;
  for (const a of state.a) {
    const cond = a.c !== undefined ? compileCond(a.c, props) : null;
    if (a.t === 'mat') {
      const col = (c) => {
        if (!c) return null;
        const r = compileExpr(c.rgb[0], props), g = compileExpr(c.rgb[1], props), b = compileExpr(c.rgb[2], props);
        const f = compileExpr(c.f ?? 1, props), o = compileExpr(c.o ?? 0, props);
        return { r, g, b, f, o };
      };
      const em = col(a.em), df = col(a.df);
      const al = a.al ? { v: compileExpr(a.al.v, props), f: compileExpr(a.al.f ?? 1, props), o: compileExpr(a.al.o ?? 0, props), min: a.al.min ?? 0, max: a.al.max ?? 1 } : null;
      if (em && !mat.emissiveMap && mat.map) mat.emissiveMap = mat.map;
      fns.push(() => {
        if (cond && !cond()) return;
        if (em) {
          const f = em.f(), o = em.o();
          const r = em.r(), g = em.g(), b = em.b();
          _c.setRGB(r < 0 ? 0 : clamp01(r * f + o), g < 0 ? 0 : clamp01(g * f + o), b < 0 ? 0 : clamp01(b * f + o), THREE.SRGBColorSpace);
          mat.emissive.copy(_c);
          mat.emissiveIntensity = emScale;
        }
        if (df && base.color) {
          const f = df.f(), o = df.o();
          const r = df.r(), g = df.g(), b = df.b();
          _c.copy(base.color);
          if (r >= 0) _c.r = srgbToLin(clamp01(r * f + o));
          if (g >= 0) _c.g = srgbToLin(clamp01(g * f + o));
          if (b >= 0) _c.b = srgbToLin(clamp01(b * f + o));
          mat.color.copy(_c);
        }
        if (al) {
          const v = Math.max(al.min, Math.min(al.max, al.v() * al.f() + al.o()));
          mat.opacity = v;
          mat.visible = v > 0.003;
        }
      });
    } else if (a.t === 'tt') {
      const v = compileExpr(a.v, props), ax = a.ax;
      const tex = [mat.map, mat.emissiveMap, mat.normalMap].filter(Boolean);
      for (const t of tex) { t.matrixAutoUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; }
      fns.push(() => {
        if (cond && !cond()) return;
        const d = v();
        for (let i = 0; i < tex.length; i++) tex[i].offset.set(ax[0] * d, ax[1] * d);
      });
    } else if (a.t === 'trot') {
      const v = compileExpr(a.v, props);
      const tex = [mat.map, mat.emissiveMap].filter(Boolean);
      for (const t of tex) { t.center.set(a.ctr[0], a.ctr[1]); t.matrixAutoUpdate = true; }
      fns.push(() => { if (cond && !cond()) return; const r = v() * D2R; for (let i = 0; i < tex.length; i++) tex[i].rotation = r; });
    } else if (a.t === 'blend') {
      const v = compileExpr(a.v, props);
      mat.transparent = true;
      fns.push(() => { if (cond && !cond()) return; const o = clamp01(1 - v()); mat.opacity = o; mat.visible = o > 0.003; });  // FG BlendVisitor sets alpha = 1 - value
    }
  }
  if (!fns.length) return null;
  return () => { for (let i = 0; i < fns.length; i++) fns[i](); };
}

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const srgbToLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export { _m as _scratchMatrix };
