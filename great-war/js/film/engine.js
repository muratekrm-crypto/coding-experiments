// FilmEngine: loads a film script, pre-builds sculpted characters in workers,
// builds shots on demand and renders any moment t deterministically.
import * as THREE from "../vendor/three.module.min.js";
import { Post } from "./post.js";
import { makeTAM, inkUniforms } from "./ink.js";
import * as A from "./anatomy.js";
import { figureShapeRequests } from "./figures.js";
import { buildShot } from "./director.js";
import { crowdLooks } from "./crowd.js";
import { loadGeo, filmUsesMaps } from "./maps.js";
import { applyCasting, nameCards } from "./cast.js";

// ---------------------------------------------------------------- shape workers
class ShapeService {
  constructor(n) {
    this.n = n;
    this.workers = [];
    this.pending = new Map();
    this.seq = 0;
    this.ok = typeof Worker !== "undefined";
  }
  ensure() {
    if (!this.ok || this.workers.length) return;
    try {
      for (let i = 0; i < this.n; i++) {
        const w = new Worker(new URL("./shapeWorker.js", import.meta.url), { type: "module" });
        w.onmessage = (e) => { const cb = this.pending.get(e.data.id); if (cb) { this.pending.delete(e.data.id); cb(e.data); } };
        // a worker that cannot load (e.g. blocked by the page's security policy) must not leave
        // jobs waiting forever: finish every pending job on the main thread instead
        w.onerror = () => { this.ok = false; const cbs = [...this.pending.values()]; this.pending.clear(); for (const cb of cbs) cb({}); };
        this.workers.push(w);
      }
    } catch (err) { this.ok = false; }
  }
  // requests: [[fn, args], ...]; resolves when all are in the shared cache
  async prefetch(requests, onProgress) {
    const todo = [];
    const seen = new Set();
    for (const [fn, args] of requests) {
      const key = A.keyFor(fn, args);
      if (!key || seen.has(key) || A.shapeCache.has(key)) continue;
      seen.add(key);
      todo.push({ fn, args, key });
    }
    if (!todo.length) return;
    this.ensure();
    let done = 0;
    const total = todo.length;
    if (!this.ok) {
      for (const job of todo) { A.buildRaw(job.fn, job.args); done++; onProgress && onProgress(done / total); await new Promise((r) => setTimeout(r, 0)); }
      return;
    }
    await Promise.all(todo.map((job, i) => new Promise((resolve) => {
      const id = ++this.seq;
      this.pending.set(id, (msg) => {
        if (msg.data) A.injectShape(job.key, msg.data);
        else A.buildRaw(job.fn, job.args); // fall back to main thread
        done++; onProgress && onProgress(done / total);
        resolve();
      });
      this.workers[i % this.workers.length].postMessage({ id, fn: job.fn, args: job.args });
    })));
  }
}
// Casting directory: cast entries may be { ref: "enver", ...overrides } (data/films/_casting.json).
let castingP = null;
export async function resolveCast(film) {
  const cast = film.cast || {};
  if (!Object.values(cast).some((c) => c && c.ref)) return film;
  castingP ||= fetch(new URL("../../data/films/_casting.json", import.meta.url)).then((r) => r.json()).catch(() => ({}));
  return applyCasting(film, await castingP);
}
export const shapes = new ShapeService(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)));

// ---------------------------------------------------------------- engine
const smooth01 = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export class FilmEngine {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.preserve });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(1);
    this.post = new Post(this.renderer);
    if (!inkUniforms.uTAM.value) makeTAM();
    this.lang = opts.lang || "en";
    this.quality = opts.quality ?? 1;
    this.film = null;
    this.built = new Map();
    this.aspect = 2.39;
  }

  setSize(w, h) {
    const q = this.quality;
    this.w = Math.max(64, Math.floor(w * q));
    this.h = Math.max(32, Math.floor(h * q));
    this.renderer.setSize(this.w, this.h, false);
    this.post.setSize(this.w, this.h);
    this.aspect = this.w / this.h;
    for (const b of this.built.values()) { b.camera.aspect = this.aspect; b.camera.updateProjectionMatrix(); }
  }

  async load(film, onProgress) {
    this.dispose();
    film = await resolveCast(film);
    this.film = film;
    this.starts = [];
    let t = 0;
    for (const s of film.shots) { this.starts.push(t); t += s.dur || 6; }
    this.duration = t;
    if (filmUsesMaps(film)) await loadGeo();
    // canvas textures (maps, documents, signs) need their fonts loaded first
    if (typeof document !== "undefined" && document.fonts?.load) {
      try { await Promise.all(["30px 'IM Fell English'", "italic 30px 'IM Fell English'", "30px 'Special Elite'", "30px 'Bodoni Moda'", "30px 'Source Serif 4'", "italic 30px 'Source Serif 4'"].map((f) => document.fonts.load(f))); } catch { /* fall back to system fonts */ }
    }
    this.cards = nameCards(film);
    // pre-build every sculpted character used by the film
    const reqs = [];
    const looks = [];
    for (const shot of film.shots) for (const a of shot.actors || []) looks.push({ ...(film.cast?.[a.id] || {}), ...(a.as ? film.cast?.[a.as] : {}), ...(a.look || {}) });
    for (const shot of film.shots) for (const p of shot.props || []) if (p.type === "crowd") for (const st of p.styles || [p.style || "civilian"]) looks.push(...crowdLooks(st));
    for (const l of looks) reqs.push(...figureShapeRequests(l));
    await shapes.prefetch(reqs, (p) => onProgress && onProgress(p * 0.9));
    // build the first shot now
    this.shotIndexAt(0);
    this.ensureBuilt(0);
    onProgress && onProgress(1);
  }

  shotIndexAt(t) {
    let i = 0;
    while (i < this.starts.length - 1 && this.starts[i + 1] <= t) i++;
    return i;
  }

  ensureBuilt(i) {
    if (this.built.has(i)) return this.built.get(i);
    let shot;
    try {
      shot = buildShot(this.film, this.film.shots[i], { aspect: this.aspect, lang: this.lang });
    } catch (err) {
      // a shot that cannot be built must not stop the film: show a dark frame with its titles
      console.error(`shot ${i + 1} failed to build:`, err);
      shot = this.fallbackShot(i);
    }
    shot.ctx.viewH = this.h;
    this.built.set(i, shot);
    // keep at most three shots alive
    for (const k of [...this.built.keys()]) if (Math.abs(k - i) > 1) { this.built.get(k).dispose(); this.built.delete(k); }
    return shot;
  }

  // Current subtitle cues, title card and name cards, for the UI layer.
  cuesAt(t) {
    const i = this.shotIndexAt(t);
    const spec = this.film.shots[i];
    const local = t - this.starts[i];
    const subs = (spec.subs || []).filter((s) => local >= s.t && local <= s.t + s.d);
    const title = spec.title && local >= (spec.title.t ?? 0) && local <= (spec.title.t ?? 0) + (spec.title.d ?? 4) ? spec.title : null;
    const cast = this.film.cast || {};
    const names = (this.cards || []).filter((c) => c.shot === i && local >= c.t0 && local <= c.t1)
      .map((c) => ({ id: c.id, name: c.name || cast[c.id].name, role: c.role || cast[c.id].role, aka: c.name ? null : cast[c.id].aka }));
    return { index: i, local, subs, title, names, spec };
  }

  fallbackShot(i) {
    const spec = this.film.shots[i];
    return buildShot(this.film, { dur: spec.dur, title: spec.title, subs: spec.subs, in: spec.in, out: spec.out, set: { type: "void" }, cam: { type: "keys", keys: [{ t: 0, pos: [0, 1.6, 6], look: [0, 1.4, 0] }] } }, { aspect: this.aspect, lang: this.lang });
  }

  renderAt(t) {
    if (!this.film) return;
    t = Math.max(0, Math.min(this.duration - 1e-3, t));
    const i = this.shotIndexAt(t);
    const spec = this.film.shots[i];
    const local = t - this.starts[i];
    const dur = spec.dur || 6;
    let shot = this.ensureBuilt(i);
    shot.ctx.viewH = this.h;
    try { shot.update(local); } catch (err) {
      console.error(`shot ${i + 1} failed to update:`, err);
      shot.dispose();
      shot = this.fallbackShot(i);
      shot.ctx.viewH = this.h;
      this.built.set(i, shot);
      shot.update(local);
    }
    // transitions
    const fin = spec.in || (i === 0 ? "fade" : "cut");
    const fout = spec.out || (i === this.film.shots.length - 1 ? "fade" : "cut");
    const fd = spec.fadeDur ?? 0.7;
    let fade = 0, flash = [0, 0, 0];
    if (fin === "fade") fade = Math.max(fade, 1 - clamp01(local / fd));
    if (fout === "fade") fade = Math.max(fade, 1 - clamp01((dur - local) / fd));
    if (fin === "flash") { const k = Math.max(0, 1 - local / 0.5); flash = [k * 1.2, k * 1.1, k * 1.0]; }
    if (fin === "redflash") { const k = Math.max(0, 1 - local / 0.6); flash = [k * 1.2, k * 0.3, k * 0.2]; }
    // cross-dissolve: the outgoing shot keeps playing past its end and is mixed out over dd seconds
    let prevMix = 0;
    const prevSpec = i > 0 ? this.film.shots[i - 1] : null;
    const dd = spec.dissolveDur ?? prevSpec?.dissolveDur ?? 1.0;
    if (prevSpec && (fin === "dissolve" || prevSpec.out === "dissolve") && local < dd) {
      try {
        const prev = this.ensureBuilt(i - 1);
        prev.ctx.viewH = this.h;
        prev.update((prevSpec.dur || 6) + local);
        this.post.capture(prev.scene, prev.camera, prev.grade, t);
        shot.update(local);   // restore this shot's shared ink uniforms
        prevMix = 1 - smooth01(local / dd);
      } catch (err) { prevMix = 0; }
    }
    this.post.render(shot.scene, shot.camera, shot.grade, t, { fade, flash, prevMix });
    // warm up the next shot while this one plays
    if (local > dur * 0.4 && i + 1 < this.film.shots.length && !this.built.has(i + 1)) this.pendingBuild = i + 1;
  }

  // Called from the player's idle time to build the next shot without hitching mid-frame.
  buildPending() {
    if (this.pendingBuild != null) {
      const i = this.pendingBuild; this.pendingBuild = null;
      const shot = this.ensureBuilt(i);
      // compile the next shot's shaders in the background so the cut does not stutter
      if (this.renderer.compileAsync) this.renderer.compileAsync(shot.scene, shot.camera).catch(() => {});
    }
  }

  dispose() {
    for (const b of this.built.values()) b.dispose();
    this.built.clear();
  }
}
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
