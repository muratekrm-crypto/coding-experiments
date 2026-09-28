// FlightModel: one JSBSim aircraft in the SF Flight world (agent P). DOM-free (runs in Node tests).
//
//   const fm = new FlightModel(mod, 'c172p', bundle, world);   // bundle = { model, files } from fdm/aircraft-<id>.json
//   fm.spawn(spawn)                                             // resolveSpawn() object (core/spawns.js)
//   fm.cmd.pitch = 0.2; fm.step();                              // one 1/120 s step
//   fm.pose.position / quaternion (VRP, world), fm.state (contract §7), fm.crash
//
// World frame: +X east, +Y up (m MSL), +Z south; body frame: +X right wing, +Y up, -Z forward.
// JSBSim geodetic lat/lon/alt <-> world through core/geo.js (lonLatToLocal / localToLonLat; y = altitude).
import * as THREE from 'three';
import { ORIGIN, M_PER_DEG_LAT, M_PER_DEG_LON, localToLonLat, KT, FT } from '../../core/geo.js';
import { JSBSimFDM } from './jsbsim.js';
import { FDM_CONFIGS } from './configs.js';

export const LBF = 4.448222, LB = 0.45359237, IN = 0.0254;
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Surface physics per world.getGround() type: static/rolling friction factors (x gear coefficients), bumpiness.
export const SURFACE = {
  runway: { st: 1.0, roll: 1.0, bump: 0.0 }, taxiway: { st: 1.0, roll: 1.0, bump: 0.0 }, apron: { st: 1.0, roll: 1.1, bump: 0.0 },
  helipad: { st: 1.0, roll: 1.0, bump: 0.0 }, deck: { st: 0.95, roll: 1.1, bump: 0.02 }, pier: { st: 0.9, roll: 1.4, bump: 0.05 },
  ground: { st: 0.8, roll: 4.0, bump: 0.12 }, water: { st: 0.15, roll: 40, bump: 0.02 },
};
const SURFACE_CODES = { runway: 1, taxiway: 1, apron: 1, helipad: 1, deck: 2, pier: 2, ground: 3, water: 4 };

const _m4 = new THREE.Matrix4();

// FlightGear interface emulation (subset of FlightGear's JSBSim.cxx copy_from_JSBsim + environment): FG aircraft FDMs read
// these. Only properties that exist in the FDM's property tree (declared by the FDM or its glue file) are written, once
// per step before Run. '#' = engine/gear index. Getter receives (fm, i).
const FG_IFACE = [
  ['/position/altitude-ft', (m) => m.state.altitudeMSL / FT],
  ['/position/altitude-agl-ft', (m) => m._aglVrpFt],
  ['/position/altitude-agl-m', (m) => m._aglVrpFt * FT],
  ['/position/ground-elev-ft', (m) => m.state.altitudeMSL / FT - m._aglVrpFt],
  ['/position/ground-elev-m', (m) => m.state.altitudeMSL - m._aglVrpFt * FT],
  ['/position/latitude-deg', (m) => m.fdm.state[0]], ['/position/longitude-deg', (m) => m.fdm.state[1]],
  ['/orientation/roll-deg', (m) => m.state.roll], ['/orientation/pitch-deg', (m) => m.state.pitch],
  ['/orientation/heading-deg', (m) => m.state.heading], ['/orientation/heading-magnetic-deg', (m) => (m.state.heading - 12.9 + 360) % 360],
  ['/orientation/roll-rate-degps', (m) => m.fdm.state[18] * R2D], ['/orientation/pitch-rate-degps', (m) => m.fdm.state[19] * R2D],
  ['/orientation/yaw-rate-degps', (m) => m.fdm.state[20] * R2D],
  ['/orientation/alpha-deg', (m) => m.state.alpha], ['/orientation/side-slip-deg', (m) => m.state.beta],
  ['/velocities/airspeed-kt', (m) => m.state.ias / KT], ['/velocities/groundspeed-kt', (m) => m.state.gs / KT],
  ['/velocities/vertical-speed-fps', (m) => m.state.verticalSpeed / FT], ['/velocities/speed-down-fps', (m) => -m.state.verticalSpeed / FT],
  ['/velocities/mach', (m) => m.state.mach], ['/velocities/true-airspeed-kt', (m) => m.state.tas / KT],
  ['/instrumentation/airspeed-indicator/indicated-speed-kt', (m) => m.state.ias / KT],
  ['/instrumentation/altimeter/indicated-altitude-ft', (m) => m.state.altitudeMSL / FT],
  ['/instrumentation/vertical-speed-indicator/indicated-speed-fpm', (m) => m.state.verticalSpeed / FT * 60],
  ['/accelerations/pilot-g', (m) => -m.fdm.getH(m.h.nPilotZ)],
  ['/environment/wind-from-heading-deg', (m) => m.state.windFrom], ['/environment/wind-speed-kt', (m) => m.state.windSpeed / KT],
  ['/sim/time/elapsed-sec', (m) => m.state.simTime],
  ['/gear/gear[#]/wow', (m, i) => m.fdm.gearRaw[i * 12] > 0.5 ? 1 : 0, 'gear'],
  ['/gear/gear[#]/position-norm', (m, i) => m.fdm.gearRaw[i * 12 + 7], 'gear'],
  ['/gear/gear[#]/rollspeed-ms', (m, i) => m.fdm.gearRaw[i * 12 + 10] * FT, 'gear'],
  ['/engines/engine[#]/n1', (m, i) => m.state.n1[i], 'engine'], ['/engines/engine[#]/n2', (m, i) => m.state.n2[i], 'engine'],
  ['/engines/engine[#]/rpm', (m, i) => m.state.rpm[i], 'engine'], ['/engines/engine[#]/running', (m, i) => (m.state.engineRunning[i] ? 1 : 0), 'engine'],
  ['/engines/engine[#]/thrust_lb', (m, i) => m.state.thrustN[i] / LBF, 'engine'],
  ['/engines/engine[#]/fuel-flow_pph', (m, i) => (m.he[i].fuelFlow >= 0 ? m.fdm.getH(m.he[i].fuelFlow) * 3600 : 0), 'engine'],
];


/** Parse <contact> units (in order = JSBSim gear unit index) from the aircraft XML files. */
export function parseContacts(files) {
  const out = [];
  const rx = /<contact\s+type="(\w+)"\s+name="([^"]*)"\s*>\s*<location\s+unit="(\w+)"\s*>\s*<x>\s*([-\d.eE+]+)\s*<\/x>\s*<y>\s*([-\d.eE+]+)\s*<\/y>\s*<z>\s*([-\d.eE+]+)\s*<\/z>/g;
  // ground_reactions may live in the main file or in a separate file referenced by it; take the file that has contacts
  for (const [rel, text] of Object.entries(files)) {
    if (!text.includes('<ground_reactions') && !/^\s*<ground_reactions/m.test(text)) continue;
    const s = text.replace(/<!--[\s\S]*?-->/g, '');
    let m;
    while ((m = rx.exec(s))) {
      const k = { IN: 1, M: 1 / IN, FT: 12 }[m[3].toUpperCase()] || 1;
      out.push({ type: m[1].toUpperCase(), name: m[2], loc: [Number(m[4]) * k, Number(m[5]) * k, Number(m[6]) * k], file: rel });
    }
    if (out.length) break;
  }
  return out;
}

function classifyContact(c) {
  const n = c.name.toUpperCase();
  if (c.type === 'BOGEY' && !/TIP|WING|TAIL|NOSE_(TIP|TOP)|ENG|FUSE/.test(n)) return 'gear';
  if (/TAIL|SKID|BUMPER|VENTRAL/.test(n)) return 'tail';
  if (/TIP|WING/.test(n)) return 'wing';
  if (/ENG|NACELLE|POD/.test(n)) return 'engine';
  if (/NOSE|PROP|SPINNER|COWL/.test(n)) return 'nose';
  if (/FLOAT|SKI|PONTOON|BROKEN/.test(n)) return 'ignore';
  return 'fuselage';
}

export class FlightModel {
  /**
   * @param mod     JSBSim wasm module (loadJSBSimModule)
   * @param typeId  'c172p' | 'a320' | 'f16'
   * @param bundle  { model, files }
   * @param world   { getGround(x, z, refY, out), collideSphere?(center, r) } (engine.world or a test stub)
   */
  constructor(mod, typeId, bundle, world, { onLog } = {}) {
    this.typeId = typeId;
    this.cfg = FDM_CONFIGS[typeId];
    if (!this.cfg) throw new Error(`no FDM config for ${typeId}`);
    this.world = world;
    this.bundle = bundle;
    this.onLog = onLog;
    this._g = { normal: new THREE.Vector3() };
    this._waterTouch = 0;
    this.fdm = new JSBSimFDM(mod, { onGround: (lat, lon, alt, h, i) => this._ground(lat, lon, alt, h, i) });
    this.fdm.writeFiles('/fdm', bundle.files);
    for (const [p, v] of Object.entries(this.cfg.defaults || {})) this.fdm.set(p, v);
    this.fdm.load('/fdm', bundle.model);
    this.fdm.setDt(1 / 120);
    this.contacts = parseContacts(bundle.files);
    for (const c of this.contacts) c.kind = classifyContact(c);
    for (const [p, v] of Object.entries(this.cfg.payload || {})) this.fdm.set(p, v);   // typical load (config)
    this.fdm.set('ic/h-sl-ft', 5000); this.fdm.set('ic/vc-kts', 100);
    this.fdm.runIC();                               // computes the mass properties (CG)
    const ref = this.fdm.refPoints();
    this.vrp = ref.vrp; this.cg0 = ref.cg;          // structural inches
    this._resolveHandles();
    this._initGeometry();
    this._aglVrpFt = 0;
    this._fg = [];
    if (this.cfg.fgInterface) {
      const nG = this.contacts.length;
      for (const [p, get, kind] of FG_IFACE) {
        const n = kind === 'gear' ? nG : kind === 'engine' ? this.cfg.engines : 1;
        for (let i = 0; i < n; i++) {
          const path = kind ? p.replace('#', i) : p;
          const alt = kind && i === 0 ? p.replace('[#]', '') : null;
          const h = this.fdm.has(path) ? this.fdm.handle(path) : alt && this.fdm.has(alt) ? this.fdm.handle(alt) : -1;
          if (h >= 0) this._fg.push({ h, get, i });
        }
      }
      for (const [p, get] of this.cfg.fgExtra || []) {
        for (let i = 0; i < (p.includes('#') ? this.cfg.engines : 1); i++) {
          const path = p.replace('#', i);
          if (this.fdm.has(path)) this._fg.push({ h: this.fdm.handle(path), get, i });
        }
      }
    }

    // Public state (contract §7)
    this.pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
    this.prev = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
    this.velocity = new THREE.Vector3();
    this.angularVelocity = new THREE.Vector3();
    this.cgWorld = new THREE.Vector3();
    const n = this.cfg.engines;
    this.state = {
      ias: 0, tas: 0, gs: 0, mach: 0, altitudeMSL: 0, altitudeAGL: 0, verticalSpeed: 0, heading: 0, pitch: 0, roll: 0,
      alpha: 0, beta: 0, gLoad: 1, onGround: false,
      throttle: new Array(n).fill(0), rpm: new Array(n).fill(0), n1: new Array(n).fill(0), n2: new Array(n).fill(0),
      thrustN: new Array(n).fill(0), fuelKg: 0, engineRunning: new Array(n).fill(false), afterburner: false,
      flapsCmd: 0, flapsPos: 0, flapsIndex: 0, flapsLabel: '', gearDown: true, gearPos: 1, speedbrake: 0, parkingBrake: false, brakes: 0,
      elevator: 0, aileron: 0, rudder: 0, elevatorTrim: 0, stallWarning: false, crashed: false, crashReason: '',
      autopilot: false, simTime: 0, massKg: 0, windSpeed: 0, windFrom: 0,
    };
    // Commands written by the controls layer (normalised): pitch + = nose up, roll + = right, yaw + = nose right
    this.cmd = { pitch: 0, roll: 0, yaw: 0, throttle: new Array(n).fill(0), pitchTrim: 0, flaps: 0, gear: 1, speedbrake: 0, spoilers: 0,
      brakeL: 0, brakeR: 0, parkingBrake: false, steer: 0, mixture: 1 };
    this.trimOffset = { aileron: 0, rudder: 0 };
    this.crash = null;
    this.events = [];          // { type: 'crash'|'touchdown'|'tailstrike'|'hardlanding', ... } drained by the owner
    this.wind = new THREE.Vector3();
    this.turbulence = 0;
    this._wow = new Uint8Array(this.contacts.length || 64);
    this._airTime = 0; this._vsPrev = 0; this._stepN = 0; this._collideN = 0;
    this._engineStart = null;
    this.spawnInfo = null;
  }

  // -------------------------------------------------------------------------------------------
  _resolveHandles() {
    const f = this.fdm, c = this.cfg, H = (p, create = false) => (p ? f.handle(p, create) : -1);
    this.h = {};
    for (const [k, p] of Object.entries(c.controls)) this.h[k] = !p ? -1 : f.has(p) ? f.handle(p) : H(p, true);
    for (const [k, p] of Object.entries(c.readouts)) this.h[k] = p ? H(p) : -1;
    this.he = [];
    for (let i = 0; i < c.engines; i++) {
      const e = {};
      for (const [k, p] of Object.entries(c.engineReadouts)) e[k] = H(p.replace('#', i));
      for (const [k, p] of Object.entries(c.engineControls)) {
        if (!p) { e[k] = -1; continue; }
        const path = p.replace('#', i);
        e[k] = f.has(path) ? f.handle(path) : (k === 'throttle' || k === 'mixture' ? H(path, true) : -1);
      }
      this.he.push(e);
    }
    for (const k of ['starter', 'magnetos', 'cutoff']) this.h[k] = c.engineControls[k] ? H(c.engineControls[k]) : -1;
    this.h.windN = H('atmosphere/wind-north-fps'); this.h.windE = H('atmosphere/wind-east-fps'); this.h.windD = H('atmosphere/wind-down-fps');
    this.h.turbType = H('atmosphere/turb-type'); this.h.turbSev = H('atmosphere/turbulence/milspec/severity');
    this.h.turbW20 = H('atmosphere/turbulence/milspec/windspeed_at_20ft_AGL-fps');
    this.h.stallHyst = H('aero/stall-hyst-norm');
    this.h.p = H('velocities/p-rad_sec'); this.h.q = H('velocities/q-rad_sec'); this.h.r = H('velocities/r-rad_sec');
    this.h.fcsElevator = this.h.fcsAileron = this.h.fcsRudder = -1;
    if (c.fgControls) { this.h.fcsElevator = H('fcs/elevator-cmd-norm'); this.h.fcsAileron = H('fcs/aileron-cmd-norm'); this.h.fcsRudder = H('fcs/rudder-cmd-norm'); }
  }

  /** Rest geometry: CG height above the ground on its gear, rest pitch, body points for collisions. */
  _initGeometry() {
    const gear = this.contacts.filter((c) => c.kind === 'gear');
    const cg = this.cg0;
    if (gear.length >= 3) {
      const mains = gear.filter((g) => Math.abs(g.loc[1]) > 10), noses = gear.filter((g) => Math.abs(g.loc[1]) <= 10);
      const zMain = mains.length ? mains.reduce((a, g) => a + g.loc[2], 0) / mains.length : Math.min(...gear.map((g) => g.loc[2]));
      const xMain = mains.length ? mains.reduce((a, g) => a + g.loc[0], 0) / mains.length : cg[0];
      const nose = noses[0] || gear[0];
      // rest pitch: nose (x smaller = forward) vs main; theta + = nose up
      this.restPitch = Math.atan2(nose.loc[2] - zMain, xMain - nose.loc[0]) * R2D;
      this.restAglFt = (cg[2] - zMain) / 12 + 0.05;
    } else { this.restPitch = 0; this.restAglFt = 3; }
    // collision probe points (structural in) -> body frame relative to VRP (m)
    const pts = [{ name: 'cg', loc: cg, r: 1.0 }];
    for (const c of this.contacts) if (c.kind !== 'gear' && c.kind !== 'ignore') pts.push({ name: c.name, loc: c.loc, r: 0.6 });
    this.probes = pts.map((p) => ({ name: p.name, r: p.r, body: this.structToBody(p.loc, new THREE.Vector3()) }));
    this._probeWorld = new THREE.Vector3();
  }

  /** Structural inches (x aft, y right, z up) -> body frame metres relative to VRP (x right, y up, z aft). */
  structToBody(s, out = new THREE.Vector3()) {
    return out.set((s[1] - this.vrp[1]) * IN, (s[2] - this.vrp[2]) * IN, (s[0] - this.vrp[0]) * IN);
  }

  // -------------------------------------------------------------------------------------------
  // Ground callback (called by JSBSim for every contact point / AGL query)
  _ground(lat, lon, alt, h, i) {
    const x = (lon - ORIGIN.lon) * M_PER_DEG_LON, z = -(lat - ORIGIN.lat) * M_PER_DEG_LAT;
    const g = this.world.getGround(x, z, alt, this._g);
    const hgt = Number.isFinite(g.height) ? g.height : 0;
    h[i] = hgt;
    const nrm = g.normal;
    h[i + 1] = nrm.x; h[i + 2] = nrm.y; h[i + 3] = nrm.z;
    const type = g.water ? 'water' : (SURFACE[g.type] ? g.type : 'ground');
    const s = SURFACE[type];
    const fr = g.friction ?? 0.8;
    h[i + 4] = type === 'water' ? s.st : s.st * clamp(fr / (type === 'ground' ? 0.55 : 0.8), 0.2, 1.5);
    h[i + 5] = s.roll; h[i + 6] = s.bump; h[i + 7] = 1; h[i + 8] = x; h[i + 9] = z;
    if (alt - hgt < 0.35) {           // a contact point touching this surface
      this._surfTouch = SURFACE_CODES[type] || 3;
      if (type === 'water') this._waterTouch++;
    }
  }

  // -------------------------------------------------------------------------------------------
  /** Place the aircraft per a resolveSpawn() object: runway (settled on its gear) or air (trimmed). */
  spawn(sp0, { settleSeconds = 1.5, trimLever } = {}) {
    const f = this.fdm, c = this.cfg;
    const sp = this.adaptSpawn(sp0);
    this.spawnInfo = sp;
    this.crash = null; this.events.length = 0; this.state.crashed = false; this.state.crashReason = '';
    const ll = localToLonLat(sp.position.x, sp.position.z);
    const cfgs = sp.config || {};
    const flapIdx = this.flapIndexFor(cfgs.flaps ?? 0);
    const air = !sp.onGround;
    f.set('ic/lat-geod-deg', ll.lat); f.set('ic/long-gc-deg', ll.lon);
    f.set('ic/psi-true-deg', sp.heading ?? 0);
    f.set('ic/phi-deg', 0);
    this._applyWind(true);
    if (air) {
      f.set('ic/h-sl-ft', (sp.altitude ?? sp.position.y) / FT);
      f.set('ic/vc-kts', (sp.speed ?? 50) / KT);
      f.set('ic/gamma-deg', sp.gamma ?? 0);
    } else {
      f.set('ic/vn-fps', 0); f.set('ic/ve-fps', 0); f.set('ic/vd-fps', 0);
      f.set('ic/h-agl-ft', this.restAglFt + 0.2);
      f.set('ic/theta-deg', this.restPitch);
    }
    f.reset(0);                                   // InitializeModels + RunIC
    // configuration
    this.cmd.flaps = c.flaps[flapIdx];
    this.cmd.gear = air ? (cfgs.gear ?? 0) : 1;
    this.cmd.speedbrake = 0; this.cmd.spoilers = 0;
    this.cmd.pitch = 0; this.cmd.roll = 0; this.cmd.yaw = 0; this.cmd.pitchTrim = 0; this.cmd.steer = 0;
    this.cmd.parkingBrake = !air && !!cfgs.brakes;
    this.cmd.brakeL = this.cmd.brakeR = 0;
    this.trimOffset.aileron = 0; this.trimOffset.rudder = 0;
    f.set('propulsion/set-running', -1);
    for (let i = 0; i < c.engines; i++) this.cmd.throttle[i] = air ? (cfgs.throttle ?? 0.6) : 0;
    this._writeControls(true);
    if (this.h.gear >= 0) f.setH(this.h.gear, this.cmd.gear);
    let trimmed = false;
    if (air) {
      trimmed = !c.dynamicTrim && (f.trim(1) || f.trim(0));
      if (!trimmed) trimmed = this._dynamicTrim(sp, { lever: trimLever });
      else if (trimmed) {
        for (let i = 0; i < c.engines; i++) this.cmd.throttle[i] = this._throttleFromFdm(f.getH(this.he[i].throttle));
        this.cmd.pitchTrim = clamp(-f.getH(this.h.pitchTrim), -1, 1);   // cmd.pitchTrim + = nose up
        this.trimOffset.aileron = clamp(f.getH(this.h.aileron), -0.3, 0.3);
        this.trimOffset.rudder = clamp(f.getH(this.h.rudder), -0.3, 0.3);
      } else if (this.onLog) this.onLog(3, `trim failed for ${this.typeId} (${f.lastError()}), flying untrimmed`);
      this._writeControls(true);
    } else {
      trimmed = f.trim(2);
      this._writeControls(true);
      const n = Math.round(settleSeconds * 120);
      for (let k = 0; k < n; k++) { this._writeControls(true); this._preRun(1 / 120); f.run(1); this._readState(false); }
    }
    this.trimmed = trimmed;
    this._engineStart = null;
    this._stepN = 0; this._airTime = air ? 10 : 0; this._wow.fill(0);
    this._readState(true);
    this.prev.position.copy(this.pose.position); this.prev.quaternion.copy(this.pose.quaternion);
    this._vsPrev = this.state.verticalSpeed;
    return trimmed;
  }

  /**
   * Adapt a generic spawn (core/spawns.js speeds are Cessna speeds) to this aircraft: approach spawns (gear down, flaps
   * >= 0.5) fly the type's approach speed in landing configuration on a 3° path; other air spawns at least the type's
   * clean manoeuvring speed. Runway spawns: flaps set to the take-off setting.
   */
  adaptSpawn(sp) {
    const c = this.cfg, cf = sp.config || {};
    if (sp.onGround) return { ...sp, config: { ...cf, flaps: c.takeoffFlaps ?? cf.flaps ?? 0 } };
    const approach = (cf.gear ?? 0) > 0.5;
    const kt = (sp.speed ?? 0) / KT;
    if (approach) {
      return { ...sp, speed: Math.max(kt, c.speeds.approach) * KT, gamma: sp.gamma ?? -3,
        config: { ...cf, flaps: c.flaps[c.flaps.length - 1], gear: 1 } };
    }
    return { ...sp, speed: Math.max(kt, c.speeds.cleanSpawn ?? 0) * KT, gamma: sp.gamma ?? 0, config: { ...cf, flaps: 0, gear: 0 } };
  }

  /**
   * "Fly-in" trim for FDMs whose control laws defeat JSBSim's static trim (the FG A320's normal-law FBW): solve alpha for
   * 1 g with RunIC, then fly short windows at the spawn state while the FCS integrators, stabiliser trim and engine spool
   * settle, re-placing the aircraft at the spawn state after every window with RunIC (keeps FCS/engine state). The thrust
   * lever starts from cfg.leverTable (calibrated offline by tools/P/calibrate-lever.mjs) and is corrected from the measured
   * acceleration. Returns true when level/steady flight was reached.
   */
  _dynamicTrim(sp, { lever, maxWindows = 50 } = {}) {
    const f = this.fdm, c = this.cfg, s = this.state, cmd = this.cmd;
    const gamma = sp.gamma ?? 0, cg = Math.cos(gamma * Math.PI / 180);
    const tgtKt = (sp.speed ?? 50) / KT;
    const hInhibit = f.has('/systems/fadec/inhibit-alpha-floor') ? f.handle('/systems/fadec/inhibit-alpha-floor') : -1;
    if (hInhibit >= 0) f.setH(hInhibit, 1);                  // no alpha-floor TOGA while the configuration settles
    const place = (a) => {
      f.set('ic/vc-kts', tgtKt); f.set('ic/gamma-deg', gamma); f.set('ic/alpha-deg', a); f.set('ic/beta-deg', 0); f.set('ic/phi-deg', 0);
      f.set('ic/p-rad_sec', 0); f.set('ic/q-rad_sec', 0); f.set('ic/r-rad_sec', 0);
      f.runIC();
      return f.getH(this.h.nz) - cg;
    };
    const solveAlpha = (guess) => {           // secant on Nz = cos(gamma) with RunIC (keeps FCS/engine state)
      let a0 = guess, a1 = guess + 1.5, n0 = place(a0), n1 = place(a1);
      for (let k = 0; k < 8 && Math.abs(n1) > 0.004 && Math.abs(n1 - n0) > 1e-7; k++) {
        const a2 = clamp(a1 - n1 * (a1 - a0) / (n1 - n0), -4, 16);
        a0 = a1; n0 = n1; a1 = a2; n1 = place(a1);
      }
      this._readState(false);
      return a1;
    };
    let L = lever ?? this.leverFor(tgtKt, cmd.flaps, cmd.gear, gamma);
    let alpha = 3, accel = 0, good = 0, wait = 0, prev = null, ok = false;
    for (let w = 0; w < maxWindows; w++) {
      alpha = solveAlpha(alpha);
      const v0 = s.ias / KT, vsT = Math.sin(gamma * Math.PI / 180) * s.tas;
      for (let k = 0; k < 120; k++) {
        const q = f.getH(this.h.q) * R2D;
        cmd.pitch = clamp((vsT - s.verticalSpeed) * 0.06 - q * 0.08, -0.4, 0.4);
        cmd.roll = clamp(-s.roll * 0.04 - f.getH(this.h.p) * R2D * 0.02, -0.3, 0.3);
        for (let i = 0; i < c.engines; i++) cmd.throttle[i] = L;
        this._writeControls(false);
        this._preRun(1 / 120);
        f.run(1);
        this._readState(false);
      }
      accel = s.ias / KT - v0;                               // kt/s over the window
      const cur = { flaps: s.flapsPos, gear: s.gearPos, n1: s.n1[0] };
      const settled = prev && Math.abs(cur.flaps - prev.flaps) < 0.003 && Math.abs(cur.gear - prev.gear) < 0.003 && Math.abs(cur.n1 - prev.n1) < 0.4;
      prev = cur;
      if (this.debugTrim) console.log('dyn w', w, 'L', L.toFixed(3), 'accel', accel.toFixed(2), 'alpha', alpha.toFixed(2), 'n1', s.n1[0].toFixed(1), 'flaps', s.flapsPos.toFixed(3), settled ? 'S' : '');
      if (!settled || wait-- > 0) continue;
      if (Math.abs(accel) < 0.12) { if (++good >= 2) { ok = true; break; } continue; }
      good = 0;
      L = clamp(L - accel * (c.leverPerKtps ?? 0.05), 0.02, 1);
      wait = 1;                                              // let the engines respond
    }
    alpha = solveAlpha(alpha);
    if (hInhibit >= 0) f.setH(hInhibit, 0);
    cmd.pitch = 0; cmd.roll = 0;
    for (let i = 0; i < c.engines; i++) cmd.throttle[i] = L;
    this._writeControls(false);
    this.trimAccel = accel;
    return ok;
  }

  /** Initial thrust-lever guess from cfg.leverTable [[kt, flaps, gear, gammaDeg, lever], ...] (nearest config, linear in speed). */
  leverFor(kt, flaps, gear, gamma = 0) {
    const T = this.cfg.leverTable;
    if (!T || !T.length) return this.cmd.throttle[0] || 0.5;
    const rows = T.filter((r) => Math.abs(r[1] - flaps) < 0.05 && (r[2] > 0.5) === (gear > 0.5) && Math.abs(r[3] - gamma) < 1.5);
    const set = rows.length ? rows : T;
    set.sort((a, b) => a[0] - b[0]);
    if (kt <= set[0][0]) return set[0][4];
    for (let i = 1; i < set.length; i++) if (kt <= set[i][0]) { const a = set[i - 1], b = set[i], u = (kt - a[0]) / (b[0] - a[0]); return a[4] + (b[4] - a[4]) * u; }
    return set[set.length - 1][4];
  }

  flapIndexFor(v) {
    const d = this.cfg.flaps; let best = 0;
    for (let i = 1; i < d.length; i++) if (Math.abs(d[i] - v) < Math.abs(d[best] - v)) best = i;
    return best;
  }

  /** Throttle lever (0..1) -> FDM throttle command (per aircraft mapping). */
  throttleToFdm(t) {
    if (this.cfg.throttleMap === 'f16') { const d = this.cfg.abDetent; return t <= d ? (t / d) * 0.5 : 0.5 + ((t - d) / (1 - d)) * 0.5; }
    return t;
  }
  _throttleFromFdm(v) {
    if (this.cfg.throttleMap === 'f16') { const d = this.cfg.abDetent; return v <= 0.5 ? (v / 0.5) * d : d + ((v - 0.5) / 0.5) * (1 - d); }
    return clamp(v, 0, 1);
  }

  setWind(vec, turbulence = 0) { this.wind.copy(vec); this.turbulence = turbulence; }

  _applyWind(ic = false) {
    const f = this.fdm, w = this.wind;
    // env.wind is the surface (10 m) wind; stronger aloft (1/7 power law, capped at ~450 m AGL)
    const agl = Math.max(1, this.state?.altitudeAGL ?? 10);
    const k = clamp(Math.pow(Math.min(agl, 450) / 10, 1 / 7), 0.55, 1.75);
    const n = -w.z * k / FT, e = w.x * k / FT, d = -w.y / FT;
    if (this.h.windN >= 0) { f.setH(this.h.windN, n); f.setH(this.h.windE, e); f.setH(this.h.windD, d); }
    if (ic) { f.set('ic/vw-north-fps', n); f.set('ic/vw-east-fps', e); f.set('ic/vw-down-fps', d); }
    if (this.h.turbType >= 0) {
      const t = this.turbulence;
      if (t > 0.02 && !ic) {
        f.setH(this.h.turbType, 3);             // MIL-F-8785C Dryden (milspec); the Tustin variant is unstable at dt = 0
        f.setH(this.h.turbSev, clamp(1 + t * 6, 1, 7));
        f.setH(this.h.turbW20, Math.max(8, Math.hypot(w.x, w.z) / FT));
      } else f.setH(this.h.turbType, 0);
    }
  }

  // -------------------------------------------------------------------------------------------
  _writeControls(hold = false) {
    const f = this.fdm, c = this.cfg, cmd = this.cmd, h = this.h;
    f.setH(h.elevator, clamp(-cmd.pitch, -1, 1));
    f.setH(h.aileron, clamp(cmd.roll + this.trimOffset.aileron, -1, 1));
    f.setH(h.rudder, clamp(c.rudderSign * cmd.yaw + this.trimOffset.rudder, -1, 1));
    if (h.fcsElevator >= 0) {            // FG FDMs: FlightGear also feeds the JSBSim FCS command properties
      f.setH(h.fcsElevator, clamp(-cmd.pitch, -1, 1)); f.setH(h.fcsAileron, clamp(cmd.roll, -1, 1)); f.setH(h.fcsRudder, clamp(-cmd.yaw, -1, 1));
    }
    if (h.pitchTrim >= 0) f.setH(h.pitchTrim, clamp(-cmd.pitchTrim, -1, 1));
    if (h.flaps >= 0) f.setH(h.flaps, cmd.flaps);
    if (h.gear >= 0 && c.retractableGear) f.setH(h.gear, cmd.gear);
    if (h.speedbrake >= 0) f.setH(h.speedbrake, cmd.speedbrake);
    if (h.spoilers >= 0) f.setH(h.spoilers, cmd.spoilers);
    const pb = cmd.parkingBrake ? 1 : 0;
    let bl, br;
    if (h.parkingBrake >= 0) {           // FDM has its own parking-brake input
      f.setH(h.parkingBrake, pb);
      bl = hold ? 1 : cmd.brakeL; br = hold ? 1 : cmd.brakeR;
    } else {
      bl = hold ? 1 : Math.max(pb, cmd.brakeL); br = hold ? 1 : Math.max(pb, cmd.brakeR);
    }
    f.setH(h.brakeL, bl); f.setH(h.brakeR, br);
    if (h.brakeC >= 0) f.setH(h.brakeC, Math.max(bl, br) > 0.5 ? Math.min(bl, br) : 0);
    if (h.steer >= 0) f.setH(h.steer, clamp(c.steerSign * cmd.steer, -1, 1));
    for (let i = 0; i < c.engines; i++) {
      const e = this.he[i];
      if (e.throttle >= 0) f.setH(e.throttle, this.throttleToFdm(clamp(cmd.throttle[i], 0, 1)));
      if (e.mixture >= 0) f.setH(e.mixture, cmd.mixture);
    }
    if (c.writeHook) c.writeHook(this, hold);
  }

  /** Engine auto-start / shutdown toggle. Returns 'start' | 'stop'. */
  toggleEngines() {
    const anyRunning = this.state.engineRunning.some(Boolean);
    const f = this.fdm, h = this.h;
    if (anyRunning || this._engineStart) {
      this._engineStart = null;
      if (this.cfg.engineType === 'piston') { if (h.magnetos >= 0) f.setH(h.magnetos, 0); this.cmd.mixture = 0; }
      if (h.cutoff >= 0) f.setH(h.cutoff, 1);
      if (h.starter >= 0) f.setH(h.starter, 0);
      for (let i = 0; i < this.cfg.engines; i++) this.cmd.throttle[i] = 0;
      return 'stop';
    }
    this._engineStart = { t: 0 };
    for (let i = 0; i < this.cfg.engines; i++) this.cmd.throttle[i] = Math.max(this.cmd.throttle[i] * 0, this.cfg.engineType === 'piston' ? 0.1 : 0);
    this.cmd.mixture = 1;
    if (h.magnetos >= 0) f.setH(h.magnetos, 3);
    if (h.cutoff >= 0) f.setH(h.cutoff, 0);
    if (h.starter >= 0) f.setH(h.starter, 1);
    return 'start';
  }
  _engineStartTick(dt) {
    const s = this._engineStart; if (!s) return;
    s.t += dt;
    const all = this.state.engineRunning.every(Boolean);
    if (all || s.t > 90) {
      if (this.h.starter >= 0) this.fdm.setH(this.h.starter, 0);
      this._engineStart = null;
      this.events.push({ type: all ? 'enginesStarted' : 'engineStartFailed' });
    }
  }

  // -------------------------------------------------------------------------------------------
  /** Advance one fixed step (dt = 1/120 s). */
  step(dt = 1 / 120) {
    if (this.crash) return;
    this.prev.position.copy(this.pose.position); this.prev.quaternion.copy(this.pose.quaternion);
    this._vsPrev = this.state.verticalSpeed;
    if ((this._stepN & 7) === 0) this._applyWind();
    this._writeControls(false);
    this._preRun(dt);
    this._waterTouch = 0; this._surfTouch = 0;
    try { this.fdm.run(1); } catch (err) { this._setCrash('Flight model failure', String(err?.message || err)); return; }
    this._stepN++;
    this._engineStartTick(dt);
    this._readState(false);
    this._checkCrash(dt);
  }

  _readState(init) {
    const f = this.fdm, h = this.h, s = this.state, c = this.cfg;
    const st = f.readState();
    if (!Number.isFinite(st[0]) || !Number.isFinite(st[2])) { this._setCrash('Flight model failure', 'non-finite state'); return; }
    // pose (VRP)
    this.pose.position.set((st[1] - ORIGIN.lon) * M_PER_DEG_LON, st[2], -(st[0] - ORIGIN.lat) * M_PER_DEG_LAT);
    this.cgWorld.set((st[22] - ORIGIN.lon) * M_PER_DEG_LON, st[23], -(st[21] - ORIGIN.lat) * M_PER_DEG_LAT);
    const T = (r, cc) => st[3 + r * 3 + cc];
    _m4.set(T(1, 1), -T(1, 2), -T(1, 0), 0, -T(2, 1), T(2, 2), T(2, 0), 0, -T(0, 1), T(0, 2), T(0, 0), 0, 0, 0, 0, 1);
    this.pose.quaternion.setFromRotationMatrix(_m4);
    this.velocity.set(st[16], -st[17], -st[15]);
    this.angularVelocity.set(st[19], -st[20], -st[18]);
    s.simTime = st[24];
    s.roll = st[12] * R2D; s.pitch = st[13] * R2D; s.heading = ((st[14] * R2D) % 360 + 360) % 360;
    s.verticalSpeed = -st[17];
    s.ias = Math.max(0, f.getH(h.kcas)) * KT; s.tas = f.getH(h.ktas) * KT; s.gs = Math.hypot(st[15], st[16]); s.mach = f.getH(h.mach);
    s.altitudeMSL = st[2];
    s.alpha = f.getH(h.alpha); s.beta = f.getH(h.beta);
    const nz = f.getH(h.nz); s.gLoad = Number.isFinite(nz) ? nz : 1;
    s.fuelKg = f.getH(h.fuelLbs) * LB;
    s.massKg = f.getH(h.weightLbs) * LB;
    s.flapsCmd = this.cmd.flaps; s.flapsPos = h.flapPos >= 0 ? f.getH(h.flapPos) : this.cmd.flaps;
    s.flapsIndex = this.flapIndexFor(this.cmd.flaps); s.flapsLabel = c.flapLabels[s.flapsIndex] ?? '';
    s.gearDown = c.retractableGear ? this.cmd.gear > 0.5 : true;
    s.gearPos = c.retractableGear && h.gearPos >= 0 ? f.getH(h.gearPos) : 1;
    s.speedbrake = h.speedbrakePos >= 0 ? f.getH(h.speedbrakePos) : this.cmd.speedbrake;
    s.parkingBrake = this.cmd.parkingBrake; s.brakes = Math.max(this.cmd.brakeL, this.cmd.brakeR, this.cmd.parkingBrake ? 1 : 0);
    s.elevator = this.cmd.pitch; s.aileron = this.cmd.roll; s.rudder = this.cmd.yaw; s.elevatorTrim = this.cmd.pitchTrim;
    let ab = false;
    for (let i = 0; i < c.engines; i++) {
      const e = this.he[i];
      s.throttle[i] = this.cmd.throttle[i];
      s.engineRunning[i] = e.running >= 0 ? f.getH(e.running) > 0.5 : false;
      s.thrustN[i] = e.thrust >= 0 ? f.getH(e.thrust) * LBF : 0;
      s.n1[i] = e.n1 >= 0 ? f.getH(e.n1) : 0;
      s.n2[i] = e.n2 >= 0 ? f.getH(e.n2) : 0;
      s.rpm[i] = e.rpm >= 0 ? f.getH(e.rpm) : (s.n2[i] || 0);
      if (c.throttleMap === 'f16' && s.engineRunning[i] && this.cmd.throttle[i] > c.abDetent + 0.01) ab = true;
    }
    s.afterburner = ab;
    // gear / contacts
    const nG = f.readGear(), g = f.gearRaw;
    let onGround = false, wowAny = false;
    for (let i = 0; i < nG; i++) {
      const w = g[i * 12] > 0.5;
      if (w) { wowAny = true; if (g[i * 12 + 3] > 0.5) onGround = true; }
    }
    s.onGround = onGround;
    this.contactAny = wowAny;
    // AGL of the lowest gear (radio altitude style): CG AGL minus the rest height
    const cgAgl = f.getH(h.aglFt) * FT;
    s.altitudeAGL = Math.max(0, cgAgl - this.restAglFt * FT);
    this._aglVrpFt = (cgAgl + (st[2] - st[23])) / FT;
    const a = s.alpha;
    s.stallWarning = !onGround && s.ias > 5 && a > c.stallWarnAlpha;
    const wv = this.wind; s.windSpeed = Math.hypot(wv.x, wv.z); s.windFrom = ((Math.atan2(-wv.x, wv.z) * R2D) + 360) % 360;
    if (init) this._airTime = onGround ? 0 : 10;
  }

  // -------------------------------------------------------------------------------------------
  _setCrash(reason, detail = '') {
    if (this.crash) return;
    this.crash = { reason, detail, time: this.state.simTime, position: this.pose.position.clone() };
    this.state.crashed = true; this.state.crashReason = reason;
    this.velocity.set(0, 0, 0); this.angularVelocity.set(0, 0, 0);
    this.prev.position.copy(this.pose.position); this.prev.quaternion.copy(this.pose.quaternion);
    this.events.push({ type: 'crash', reason, detail });
  }

  _checkCrash(dt) {
    if (this.crash) return;
    const s = this.state, c = this.cfg, L = c.limits, f = this.fdm, g = f.gearRaw, n = f.gearCount;
    // airborne timer (touchdown detection)
    const touchdown = s.onGround && this._airTime > 0.6;
    if (s.onGround) this._airTime = 0; else this._airTime += dt;
    if (touchdown) {
      const sink = -Math.min(this._vsPrev, s.verticalSpeed);
      this.events.push({ type: 'touchdown', sink, ias: s.ias, pitch: s.pitch, roll: s.roll });
      if (sink > L.sinkCrash) { this._setCrash('Hard landing', `${(sink / 0.00508).toFixed(0)} fpm`); return; }
      if (sink > L.sinkHard) this.events.push({ type: 'hardlanding', sink });
    }
    // structure contacts
    for (let i = 0; i < n && i < this.contacts.length; i++) {
      const wow = g[i * 12] > 0.5, ct = this.contacts[i];
      if (wow && !this._wow[i]) {
        const kind = ct.kind;
        if (kind === 'tail') {
          const vs = -this._vsPrev;
          if (vs > 2.5 || s.gs > 90 * KT && vs > 1.5) { this._setCrash('Tail strike', ct.name); return; }
          this.events.push({ type: 'tailstrike', name: ct.name });
        } else if (kind === 'wing') { this._setCrash('Wing strike', ct.name); return; }
        else if (kind === 'nose') { if (s.gs > 3 || -this._vsPrev > 1) { this._setCrash('Nose impact', ct.name); return; } }
        else if (kind === 'engine') { if (s.gs > 5) { this._setCrash('Engine pod strike', ct.name); return; } }
        else if (kind === 'fuselage') { if (s.gs > 5 || -this._vsPrev > 2) { this._setCrash(c.retractableGear && s.gearPos < 0.9 ? 'Gear-up landing' : 'Fuselage impact', ct.name); return; } }
      }
      this._wow[i] = wow ? 1 : 0;
    }
    // gear not down but touching with the belly is handled above; excessive g (airborne)
    if (!this.contactAny) {
      const gl = s.gLoad;
      if (gl > L.gPos * L.ultimate || gl < L.gNeg * L.ultimate) { this._setCrash('Structural failure', `${gl.toFixed(1)} g`); return; }
    }
    // water
    if (this._waterTouch > 0) {
      if (s.gs > 12 * KT || -this._vsPrev > 1.5) { this._setCrash('Ditched in the water'); return; }
    }
    // underground (missed contact) / terrain
    if (s.altitudeMSL < -30) { this._setCrash('Terrain impact'); return; }
    // buildings, bridges, towers
    if (this.world.collideSphere && (++this._collideN & 1) === 0 && (s.gs > 1 || !s.onGround)) {
      const q = this.pose.quaternion, p = this.pose.position, w = this._probeWorld;
      for (const pr of this.probes) {
        w.copy(pr.body).applyQuaternion(q).add(p);
        const hit = this.world.collideSphere(w, pr.r);
        if (hit) { this._setCrash(`Collision${hit.name ? ' with ' + hit.name : ''}`, pr.name); return; }
      }
    }
  }

  /** FlightGear-interface properties + per-aircraft hook (FG property rules ported to JS), before every Run. */
  _preRun(dt) {
    for (let k = 0; k < this._fg.length; k++) { const e = this._fg[k]; this.fdm.setH(e.h, e.get(this, e.i)); }
    if (this.cfg.preStep) this.cfg.preStep(this, dt);
  }

  /** Interpolated pose between the last two steps. */
  interpolate(alpha, outPos, outQuat) {
    outPos.lerpVectors(this.prev.position, this.pose.position, alpha);
    outQuat.slerpQuaternions(this.prev.quaternion, this.pose.quaternion, alpha);
  }

  dispose() { this.fdm.dispose(); }
}
