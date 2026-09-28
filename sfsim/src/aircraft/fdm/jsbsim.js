// JSBSim (WebAssembly) wrapper — runs in the browser and in Node (tests). No DOM / three.js here.
//
//   const mod = await loadJSBSimModule({ wasmBytes });          // one module per page
//   const fdm = new JSBSimFDM(mod, { onGround });               // one FGFDMExec
//   fdm.writeFiles('/fdm', { 'aircraft/c172p/c172p.xml': text, ... });
//   fdm.load('/fdm', 'c172p');
//   const h = fdm.handle('fcs/elevator-cmd-norm'); fdm.setH(h, 0.1); fdm.run(1); fdm.readState();
//
// Ground callback: onGround(latDeg, lonDeg, altM, out: Float64Array, i) writes
//   out[i] ground height (m MSL), out[i+1..i+3] world normal (x east, y up, z south),
//   out[i+4] static friction factor, out[i+5] rolling friction factor, out[i+6] bumpiness,
//   out[i+7] solid (1|0), out[i+8] local x, out[i+9] local z.
import createJSBSim from './jsbsim.mjs';

const LOG_LEVELS = ['bulk', 'debug', 'info', 'warn', 'error', 'fatal', 'stdout'];

/**
 * Instantiate JSBSim. WebAssembly build: pass `wasmBytes` (never fetched by URL). Pure-JS fallback build (fdm/jsbsim-asm.js,
 * for pages whose CSP forbids WebAssembly): pass its `factory` (the module's default export). Same API either way.
 * Rejects (instead of hanging) when WebAssembly compilation is refused.
 */
export async function loadJSBSimModule({ wasmBytes, factory, onLog } = {}) {
  if (!wasmBytes && !factory) throw new Error('loadJSBSimModule: wasmBytes or factory required');
  const instances = new Map();
  const log = onLog || ((level, text) => { if (level >= 4) console.warn('[jsbsim]', text.trim()); });
  const opts = { print: (s) => log(6, String(s)), printErr: (s) => log(3, String(s)) };
  let fail = null;
  const failed = new Promise((_, reject) => { fail = reject; });
  failed.catch(() => {});                                // late aborts after init must not become unhandled rejections
  if (!factory) {
    if (typeof WebAssembly !== 'object' || typeof WebAssembly.instantiate !== 'function') throw new Error('WebAssembly is not available');
    opts.instantiateWasm = (imports, success) => {
      let p;
      try { p = WebAssembly.instantiate(wasmBytes, imports); } catch (e) { fail(e); return {}; }
      p.then((r) => success(r.instance, r.module), (e) => fail(e));
      return {};
    };
    opts.onAbort = (what) => fail(new Error(`JSBSim wasm aborted: ${what}`));
  }
  const ready = (factory || createJSBSim)(opts);
  ready.catch(() => {});
  const mod = await Promise.race([ready, failed]);
  mod.kind = factory ? 'js' : 'wasm';
  mod.onGround = (inst, lat, lon, alt, heap, idx) => {
    const fdm = instances.get(inst);
    if (fdm && fdm.onGround) fdm.onGround(lat, lon, alt, heap, idx);
    else { heap[idx] = 0; heap[idx + 1] = 0; heap[idx + 2] = 1; heap[idx + 3] = 0; heap[idx + 4] = 1; heap[idx + 5] = 1; heap[idx + 6] = 0; heap[idx + 7] = 1; heap[idx + 8] = 0; heap[idx + 9] = 0; }
  };
  mod.onLog = (level, text) => log(level, text);
  mod._instances = instances;
  mod._jsb_log_level(3);
  mod.version = mod.UTF8ToString(mod._jsb_version());
  mod.logLevels = LOG_LEVELS;
  return mod;
}

// Scratch memory for string arguments and snapshots, per module.
function scratch(mod) {
  if (!mod._scratch) {
    mod._scratch = { str: mod._malloc(4096), strLen: 4096, state: mod._malloc(32 * 8), gear: mod._malloc(64 * 12 * 8), ref: mod._malloc(8 * 8), ints: mod._malloc(512 * 4), intsLen: 512, many: mod._malloc(512 * 8) };
  }
  return mod._scratch;
}
function cstr(mod, s) {
  const sc = scratch(mod);
  const n = mod.lengthBytesUTF8(s) + 1;
  if (n > sc.strLen) { mod._free(sc.str); sc.str = mod._malloc(n); sc.strLen = n; }
  mod.stringToUTF8(s, sc.str, n);
  return sc.str;
}

export class JSBSimFDM {
  constructor(mod, { onGround = null } = {}) {
    this.mod = mod;
    this.id = mod._jsb_create();
    if (this.id < 0) throw new Error('JSBSim create failed: ' + this.lastError());
    this.onGround = onGround;
    mod._instances.set(this.id, this);
    this.handles = new Map();
    this.state = new Float64Array(32);
    this.gearRaw = new Float64Array(64 * 12);
    this.gearCount = 0;
    this.loaded = false;
  }
  lastError() { return this.mod.UTF8ToString(this.mod._jsb_error()); }

  /** Write { 'relative/path.xml': text } under root in MEMFS. */
  writeFiles(root, files) {
    const FS = this.mod.FS;
    for (const [rel, text] of Object.entries(files)) {
      const full = `${root}/${rel}`;
      const dir = full.slice(0, full.lastIndexOf('/'));
      try { FS.mkdirTree(dir); } catch { /* exists */ }
      FS.writeFile(full, text);
    }
  }

  load(root, model) {
    const m = this.mod;
    const rootPtr = m._malloc(m.lengthBytesUTF8(root) + 1); m.stringToUTF8(root, rootPtr, m.lengthBytesUTF8(root) + 1);
    const ok = m._jsb_load(this.id, rootPtr, cstr(m, model));
    m._free(rootPtr);
    if (!ok) throw new Error(`JSBSim LoadModel(${model}) failed: ${this.lastError()}`);
    this.loaded = true;
    this.handles.clear();
    return true;
  }

  /** Cached property handle (int) or -1. create=true makes the node if missing. */
  handle(path, create = false) {
    const key = create ? path + '\u0001' : path;
    let h = this.handles.get(key);
    if (h !== undefined && h >= 0) return h;
    h = this.mod._jsb_handle(this.id, cstr(this.mod, path), create ? 1 : 0);
    if (h >= 0) { this.handles.set(key, h); if (create) this.handles.set(path, h); }
    return h;
  }
  has(path) { return this.handle(path) >= 0; }
  getH(h) { return this.mod._jsb_get(this.id, h); }
  setH(h, v) { this.mod._jsb_set(this.id, h, v); }
  /** Property value by path (NaN if missing). Cached handle, so repeated calls are cheap. */
  get(path) { const h = this.handle(path); return h >= 0 ? this.mod._jsb_get(this.id, h) : NaN; }
  /** Set a property (creates it if missing). */
  set(path, v) { const h = this.handle(path, true); if (h >= 0) this.mod._jsb_set(this.id, h, +v); return h >= 0; }

  run(n = 1) {
    const k = this.mod._jsb_run(this.id, n);
    if (k < 0) throw new Error('JSBSim Run failed: ' + this.lastError());
    return k;
  }
  runIC() { if (!this.mod._jsb_run_ic(this.id)) throw new Error('JSBSim RunIC failed: ' + this.lastError()); }
  /** mode: 0 longitudinal, 1 full, 2 ground, 3 pullup, 5 turn. Returns true on success. */
  trim(mode) {
    for (let k = 0; k < 32; k++) {
      if (this.mod._jsb_trim(this.id, mode) === 1) return true;
      const m = /The property (\S+) does not exist/.exec(this.lastError());
      if (!m) return false;
      this.set(m[1], 0);   // created on demand (normally provided by FlightGear); retry
    }
    return false;
  }
  /** Properties that were missing at run time and got created with value 0. */
  missing() { return this.mod.UTF8ToString(this.mod._jsb_missing(this.id)).split('\n').filter(Boolean); }
  reset(mode = 0) { if (!this.mod._jsb_reset(this.id, mode)) throw new Error('JSBSim reset failed: ' + this.lastError()); }
  setDt(dt) { this.mod._jsb_set_dt(this.id, dt); }
  holdDown(on) { this.mod._jsb_hold_down(this.id, on ? 1 : 0); }
  groundCalls() { return this.mod._jsb_ground_calls(this.id); }

  /** Snapshot (see jsbsim_bind.cpp jsb_state): Float64Array(32). */
  readState() {
    const sc = scratch(this.mod);
    this.mod._jsb_state(this.id, sc.state);
    this.state.set(this.mod.HEAPF64.subarray(sc.state >> 3, (sc.state >> 3) + 32));
    return this.state;
  }
  /** Gear/contact snapshot: returns count; data in this.gearRaw (12 per unit). */
  readGear() {
    const sc = scratch(this.mod);
    const n = this.mod._jsb_gear(this.id, sc.gear, 64);
    const cnt = Math.min(n, 64);
    this.gearRaw.set(this.mod.HEAPF64.subarray(sc.gear >> 3, (sc.gear >> 3) + cnt * 12));
    this.gearCount = cnt;
    return cnt;
  }
  refPoints() {
    const sc = scratch(this.mod);
    this.mod._jsb_refpoints(this.id, sc.ref);
    const a = this.mod.HEAPF64.subarray(sc.ref >> 3, (sc.ref >> 3) + 6);
    return { vrp: [a[0], a[1], a[2]], cg: [a[3], a[4], a[5]] };
  }
  catalog() { return this.mod.UTF8ToString(this.mod._jsb_catalog(this.id)).split('\n').filter(Boolean); }

  dispose() {
    if (this.id < 0) return;
    this.mod._jsb_destroy(this.id);
    this.mod._instances.delete(this.id);
    this.id = -1;
  }
}
