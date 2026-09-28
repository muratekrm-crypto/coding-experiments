// FlightGear property emulation (agent M).
// FG model animations read FlightGear properties; we derive them from agent P's player:
//   player.state  (ARCHITECTURE §7: SI units, degrees), player.controls, player.lights,
//   player.fdm.get('<JSBSim property>')  (e.g. 'fcs/left-aileron-pos-norm', 'gear/unit[1]/compression-ft')
// plus env (time of day, night factor) and the current view. Instruments get simple dynamics
// (needle lag, gyro/compass behaviour) so gauges look alive. Unknown properties return 0 (FG default
// for a missing node) and are collected in props.unknown for debugging.
//
// API: const P = new FGProps(typeId); P.update(player, dt, env, view); const g = P.getter(path); g() -> number
//      P.stringGetter(path)() -> string; P.set(path, value) / P.clear(path) (overrides, viewer sliders)
// Zero allocations per frame: getters are closures over preallocated state.

const KT = 1.9438445, FT = 3.2808399, FPM = 196.85039, MAGVAR = 12.9;
const LBS_PER_KG = 2.2046226;

const wrap360 = (a) => ((a % 360) + 360) % 360;
const lag = (cur, target, dt, tau) => (tau > 0 ? cur + (target - cur) * (1 - Math.exp(-dt / tau)) : target);
const lagAngle = (cur, target, dt, tau) => { let d = ((target - cur + 540) % 360) - 180; return wrap360(cur + d * (1 - Math.exp(-dt / tau))); };

/** Default (at rest) values for FG-only instruments/radios we do not simulate. */
const CONST = {
  'instrumentation/altimeter/setting-inhg': 29.92,
  'instrumentation/altimeter/setting-hpa': 1013.25,
  'instrumentation/comm/frequencies/selected-mhz': 120.5,       // SFO tower
  'instrumentation/comm/frequencies/standby-mhz': 118.85,
  'instrumentation/comm[1]/frequencies/selected-mhz': 135.1,
  'instrumentation/comm[1]/frequencies/standby-mhz': 124.25,
  'instrumentation/nav/frequencies/selected-mhz': 115.8,        // SFO VOR
  'instrumentation/nav/frequencies/standby-mhz': 109.55,        // ILS 28R
  'instrumentation/nav[1]/frequencies/selected-mhz': 116.8,
  'instrumentation/nav[1]/frequencies/standby-mhz': 111.7,
  'instrumentation/nav/radials/selected-deg': 280,
  'instrumentation/nav[1]/radials/selected-deg': 100,
  'instrumentation/adf/frequencies/selected-khz': 379,
  'instrumentation/adf/frequencies/standby-khz': 280,
  'instrumentation/transponder/id-code': 1200,
  'instrumentation/transponder/inputs/digit': 0,
  'instrumentation/transponder/inputs/digit[1]': 0,
  'instrumentation/transponder/inputs/digit[2]': 2,
  'instrumentation/transponder/inputs/digit[3]': 1,
  'instrumentation/transponder/inputs/knob-mode': 4,
  'instrumentation/kma20/knob': 1, 'instrumentation/kma20/com1': 1, 'instrumentation/kma20/operable': 1,
  'instrumentation/adf/operable': 1, 'instrumentation/adf/display-mode': 0,
  'instrumentation/heading-indicator/align-deg': 0,
  'instrumentation/attitude-indicator/horizon-offset-deg': 0,
  'systems/static-selected-source-norm': 0,
  'consumables/fuel/tank/selected': 1, 'consumables/fuel/tank[1]/selected': 1,
  'controls/engines/engine/mixture': 1, 'controls/engines/engine[1]/mixture': 1,
  'controls/switches/magnetos': 3, 'controls/switches/master-bat': 1, 'controls/switches/master-alt': 1,
  'controls/switches/master-avionics': 1, 'controls/switches/starter': 0,
  'autopilot/settings/heading-bug-deg': 280,
  'autopilot/settings/target-altitude-ft': 5000,
  'autopilot/settings/target-speed-kt': 250,
  'autopilot/settings/vertical-speed-fpm': 0,
  'environment/temperature-degc': 17,
};

export class FGProps {
  constructor(typeId = '') {
    this.typeId = typeId;
    this.player = null;
    this.S = {};                   // player.state (live reference)
    this.fdm = null;
    this.env = null;
    this.view = 'external';
    this.t = 0;
    this.slots = new Map();        // path -> {ov:boolean, v:number, s:string}
    this.getters = new Map();
    this.unknown = new Set();
    // derived instrument state
    const V = this.V = {
      asi: 0, alt: 0, vsi: 0, hdgInd: 0, compass: 0, compassRoll: 0, compassPitch: 0, aiPitch: 0, aiRoll: 0,
      turn: 0, slip: 0, rpm: [0, 0], n1: [0, 0], n2: [0, 0], egt: [0, 0], oilT: [0, 0], oilP: [0, 0], ff: [0, 0],
      beacon: 0, strobe: 0, strobe2: 0, prevHdg: NaN, hdgRate: 0, gsKt: 0, mach: 0, tas: 0, aoa: 0, g: 1,
      vacuum: 0, amps: 0, fuelL: 0, fuelR: 0, fuelC: 0, time: 0, panel: 0, flood: 0, gearCmd: 1, flaps: 0,
      speedbrake: 0, trim: 0, spin: [0, 0, 0], wheel: [0, 0, 0],
    };
    this._defaults = CONST;
    this._wheelPaths = [0, 1, 2].map((i) => `gear/unit[${i}]/wheel-speed-fps`);
    this._fget = (p, d) => { const fdm = this.fdm; if (!fdm) return d; const v = fdm.get(p); return Number.isFinite(v) ? v : d; };
  }

  /** Per-frame refresh. player may be a fake object (viewer) with the same shape. */
  update(player, dt, env, view) {
    this.player = player; this.S = player?.state || {}; this.fdm = player?.fdm || null;
    this.env = env || null; if (view) this.view = view;
    this.t += dt;
    const S = this.S, V = this.V;
    const f = this._fget;
    // air data
    const iasKt = (S.ias || 0) * KT;
    V.asi = lag(V.asi, iasKt < 15 ? 0 : iasKt, dt, 0.25);
    V.alt = lag(V.alt, (S.altitudeMSL || 0) * FT, dt, 0.15);
    V.vsi = lag(V.vsi, (S.verticalSpeed || 0) * FPM, dt, 1.2);
    V.tas = (S.tas || 0) * KT; V.gsKt = (S.gs || 0) * KT; V.mach = S.mach || 0; V.aoa = S.alpha || 0;
    V.g = lag(V.g, S.gLoad ?? 1, dt, 0.1);
    // attitude + heading (vacuum/electric gyros: slight lag)
    V.aiPitch = lag(V.aiPitch, S.pitch || 0, dt, 0.08);
    V.aiRoll = lag(V.aiRoll, S.roll || 0, dt, 0.08);
    const mag = wrap360((S.heading || 0) - MAGVAR);
    V.hdgInd = lagAngle(V.hdgInd, mag, dt, 0.1);
    V.compass = lagAngle(V.compass, mag, dt, 0.9);
    V.compassRoll = lag(V.compassRoll, Math.max(-18, Math.min(18, S.roll || 0)), dt, 0.6);
    V.compassPitch = lag(V.compassPitch, Math.max(-18, Math.min(18, S.pitch || 0)), dt, 0.6);
    const h = S.heading || 0;
    if (Number.isFinite(V.prevHdg) && dt > 0) {
      const d = ((h - V.prevHdg + 540) % 360) - 180;
      V.hdgRate = lag(V.hdgRate, d / dt, dt, 0.35);
    }
    V.prevHdg = h;
    V.turn = Math.max(-2.5, Math.min(2.5, V.hdgRate / 3));
    // slip/skid ball: lateral load factor if the FDM provides it, else from sideslip
    const ny = f('accelerations/n-pilot-y-norm', NaN);
    const slipT = Number.isFinite(ny) ? -ny * 12 : (S.beta || 0) * 0.12;
    V.slip = lag(V.slip, Math.max(-1.2, Math.min(1.2, slipT)), dt, 0.3);
    // engines
    for (let i = 0; i < 2; i++) {
      const run = S.engineRunning ? !!S.engineRunning[i] : false;
      const thr = S.throttle ? (S.throttle[i] ?? S.throttle[0] ?? 0) : 0;
      V.rpm[i] = lag(V.rpm[i], S.rpm ? (S.rpm[i] || 0) : 0, dt, 0.25);
      V.n1[i] = lag(V.n1[i], S.n1 ? (S.n1[i] || 0) : 0, dt, 0.4);
      V.n2[i] = lag(V.n2[i], S.n2 ? (S.n2[i] || 0) : 0, dt, 0.4);
      V.egt[i] = lag(V.egt[i], run ? 0.45 + 0.45 * thr : 0, dt, 4);
      V.oilT[i] = lag(V.oilT[i], run ? 180 + 25 * thr : (this.env ? 60 : 60), dt, 30);
      V.oilP[i] = lag(V.oilP[i], run ? 60 + 20 * thr : 0, dt, 1.5);
      V.ff[i] = lag(V.ff[i], run ? (0.15 + 0.85 * thr) : 0, dt, 1);
    }
    const run0 = S.engineRunning ? !!S.engineRunning[0] : (V.rpm[0] > 400);
    V.vacuum = lag(V.vacuum, run0 ? Math.min(5.2, 3.5 + V.rpm[0] / 1500) : 0, dt, 1);
    V.amps = lag(V.amps, run0 ? 4 : -6, dt, 2);
    const fuel = (S.fuelKg ?? 100) * LBS_PER_KG;
    V.fuelL = V.fuelR = fuel / 2 / 6.0;          // gal (avgas 6 lb/gal), two wing tanks
    V.fuelC = fuel;
    // lights: FG aircraft.light patterns (beacon 0.1 s on / 0.9 s off, strobe double flash)
    const L = player?.lights || {};
    const tb = this.t % 1.0;
    V.beacon = L.beacon ? (tb < 0.1 ? 1 : 0) : 0;
    const ts = this.t % 1.2;
    V.strobe = L.strobe ? ((ts < 0.05 || (ts > 0.15 && ts < 0.2)) ? 1 : 0) : 0;
    V.strobe2 = L.strobe ? (ts < 0.05 ? 1 : 0) : 0;
    // panel lighting follows darkness (MSFS-like auto panel lights)
    const night = this.env?.nightFactor ?? 0;
    V.panel = Math.min(1, Math.max(0, (night - 0.25) / 0.5));
    V.flood = V.panel * 0.6;
    V.time = ((this.env?.timeOfDay ?? 12) * 3600) % 86400;
    V.flaps = S.flapsPos ?? 0;
    V.gearCmd = S.gearDown === undefined ? 1 : (S.gearDown ? 1 : 0);
    V.speedbrake = S.speedbrake || 0;
    V.trim = S.elevatorTrim || 0;
    // wheel roll speeds (m/s), integrated spin angles
    for (let i = 0; i < 3; i++) {
      const fps = f(this._wheelPaths[i], NaN);
      V.wheel[i] = Number.isFinite(fps) ? fps * 0.3048 : (S.onGround ? (S.gs || 0) : 0);
    }
  }

  // --------------------------------------------------------------------------------------
  set(path, v) { const s = this._slot(path); s.ov = true; if (typeof v === 'string') { s.s = v; s.v = Number(v) || 0; } else { s.v = +v; s.s = String(v); } }
  clear(path) { const s = this.slots.get(norm(path)); if (s) s.ov = false; }
  clearAll() { for (const s of this.slots.values()) s.ov = false; }
  _slot(path) { path = norm(path); let s = this.slots.get(path); if (!s) { s = { ov: false, v: 0, s: '' }; this.slots.set(path, s); } return s; }

  getter(path) {
    path = norm(path);
    let g = this.getters.get(path);
    if (g) return g;
    const slot = this._slot(path);
    const h = this._resolve(path);
    g = () => (slot.ov ? slot.v : h());
    this.getters.set(path, g);
    return g;
  }

  stringGetter(path) {
    path = norm(path);
    const slot = this._slot(path);
    if (path === 'sim/current-view/name') return () => (slot.ov ? slot.s : (this.view === 'cockpit' ? 'Cockpit View' : 'Chase View'));
    if (path === 'sim/current-view/type') return () => (slot.ov ? slot.s : (this.view === 'cockpit' ? 'lookfrom' : 'lookat'));
    const g = this.getter(path);
    return () => (slot.ov ? slot.s : String(g()));
  }

  get(path) { return this.getter(path)(); }

  /** Resolve a property path to a number-returning closure. */
  _resolve(path) {
    const P = this, V = this.V;
    const S = () => P.S;
    const fd = (p, d = 0) => () => { const v = P.fdm ? P.fdm.get(p) : undefined; return Number.isFinite(v) ? v : d; };
    const fdOr = (p, alt) => () => { const v = P.fdm ? P.fdm.get(p) : undefined; return Number.isFinite(v) ? v : alt(); };
    const L = () => P.player?.lights || {};
    const C = () => P.player?.controls || {};
    const num = (x) => (x === undefined || x === null ? 0 : typeof x === 'boolean' ? (x ? 1 : 0) : +x || 0);
    let m;
    switch (path) {
      // ---- flight controls / surfaces --------------------------------------------------
      case 'surface-positions/left-aileron-pos-norm': return fdOr('fcs/left-aileron-pos-norm', () => num(S().aileron));
      case 'surface-positions/right-aileron-pos-norm': return fdOr('fcs/right-aileron-pos-norm', () => -num(S().aileron));
      case 'surface-positions/aileron-pos-norm': return fdOr('fcs/left-aileron-pos-norm', () => num(S().aileron));
      case 'surface-positions/elevator-pos-norm': return fdOr('fcs/elevator-pos-norm', () => num(S().elevator));
      case 'surface-positions/left-elevator-pos-norm': case 'surface-positions/right-elevator-pos-norm':
        return fdOr('fcs/elevator-pos-norm', () => num(S().elevator));
      case 'surface-positions/rudder-pos-norm': return fdOr('fcs/rudder-pos-norm', () => num(S().rudder));
      case 'surface-positions/flap-pos-norm': case 'surface-positions/left-flap-pos-norm': case 'surface-positions/right-flap-pos-norm':
        return fdOr('fcs/flap-pos-norm', () => num(S().flapsPos));
      case 'surface-positions/speedbrake-pos-norm': return fdOr('fcs/speedbrake-pos-norm', () => num(S().speedbrake));
      case 'surface-positions/spoiler-pos-norm': return fdOr('fcs/spoiler-pos-norm', () => num(S().speedbrake));
      case 'surface-positions/slat-pos-norm': return fdOr('fcs/slat-pos-norm', () => Math.min(1, num(S().flapsPos) * 1.5));
      case 'controls/flight/elevator-trim': return () => num(S().elevatorTrim);
      case 'controls/flight/elevator': return () => num(C().pitch ?? S().elevator);
      case 'controls/flight/aileron': return () => num(C().roll ?? S().aileron);
      case 'controls/flight/rudder': return () => num(C().yaw ?? S().rudder);
      case 'controls/flight/flaps': return () => num(S().flapsCmd ?? S().flapsPos);
      case 'controls/flight/speedbrake': case 'controls/flight/spoilers': return () => num(S().speedbrake);
      case 'controls/gear/gear-down': case 'controls/gear/gear-down-command': return () => V.gearCmd;
      case 'controls/gear/brake-left': case 'controls/gear/brake-right': return () => num(S().brakes);
      case 'controls/gear/brake-parking': return () => num(S().parkingBrake);
      case 'controls/engines/engine/throttle': case 'controls/engines/current-engine/throttle': return () => num(S().throttle?.[0] ?? C().throttle);
      case 'controls/engines/engine[1]/throttle': return () => num(S().throttle?.[1] ?? S().throttle?.[0] ?? C().throttle);
      case 'fdm/jsbsim/fcs/steer-pos-deg': return fdOr('fcs/steer-pos-deg', () => num(S().rudder) * (S().onGround ? 10 : 0));
      // ---- lights ---------------------------------------------------------------------
      case 'controls/lighting/nav-lights': return () => num(L().nav);
      case 'controls/lighting/beacon': return () => num(L().beacon);
      case 'controls/lighting/strobe': case 'controls/lighting/strobe-lights': return () => num(L().strobe);
      case 'controls/lighting/landing-lights': case 'controls/lighting/landing-light': return () => num(L().landing);
      case 'controls/lighting/taxi-light': case 'controls/lighting/taxi-lights': return () => num(L().taxi);
      case 'controls/lighting/logo-lights': return () => num(L().logo);
      case 'sim/model/c172p/lighting/beacon/state': return () => V.beacon;
      case 'sim/model/c172p/lighting/strobes/state': return () => V.strobe;
      case 'controls/lighting/instruments-norm': case 'controls/lighting/radio-norm': case 'controls/lighting/panel-norm':
        return () => V.panel;
      case 'controls/lighting/dome-white-norm': case 'controls/lighting/flood-norm': return () => V.flood;
      // ---- air data instruments ----------------------------------------------------------
      case 'fdm/jsbsim/velocities/vias-kts': case 'instrumentation/airspeed-indicator/indicated-speed-kt':
      case 'velocities/airspeed-kt': return () => V.asi;
      case 'instrumentation/airspeed-indicator/true-speed-kt': case 'velocities/tas-kt': return () => V.tas;
      case 'instrumentation/airspeed-indicator/indicated-mach': case 'velocities/mach': return () => V.mach;
      case 'velocities/groundspeed-kt': return () => V.gsKt;
      case 'instrumentation/altimeter/indicated-altitude-ft': case 'instrumentation/altimeter/pressure-alt-ft':
      case 'position/altitude-ft': return () => V.alt;
      case 'position/altitude-agl-ft': return () => num(S().altitudeAGL) * FT;
      case 'instrumentation/vertical-speed-indicator/indicated-speed-fpm':
      case 'instrumentation/vertical-speed-indicator/indicated-speed-fpm-final': case 'velocities/vertical-speed-fps':
        return path.endsWith('fps') ? () => V.vsi / 60 : () => V.vsi;
      case 'instrumentation/attitude-indicator/indicated-pitch-deg': case 'orientation/pitch-deg': return () => V.aiPitch;
      case 'instrumentation/attitude-indicator/indicated-roll-deg': case 'orientation/roll-deg': return () => V.aiRoll;
      case 'orientation/heading-deg': return () => num(S().heading);
      case 'orientation/heading-magnetic-deg': return () => wrap360(num(S().heading) - MAGVAR);
      case 'orientation/alpha-deg': return () => V.aoa;
      case 'orientation/side-slip-deg': return () => num(S().beta);
      case 'instrumentation/heading-indicator/indicated-heading-deg':
      case 'instrumentation/heading-indicator-fg/indicated-heading-deg': return () => V.hdgInd;
      case 'instrumentation/magnetic-compass/indicated-heading-deg':
      case 'instrumentation/magnetic-compass/indicated-heading-deg-final': return () => V.compass;
      case 'instrumentation/magnetic-compass/roll-deg': return () => V.compassRoll;
      case 'instrumentation/magnetic-compass/pitch-deg': return () => V.compassPitch;
      case 'instrumentation/turn-indicator/indicated-turn-rate': return () => V.turn;
      case 'instrumentation/slip-skid-ball/indicated-slip-skid': return () => V.slip;
      case 'instrumentation/heading-indicator/caged-flag': case 'instrumentation/attitude-indicator/caged-flag': return () => 0;
      case 'accelerations/pilot-g': case 'accelerations/n-pilot-z-norm': return () => V.g;
      // ---- engine / systems ---------------------------------------------------------------
      case 'engines/engine/rpm': case 'engines/active-engine/rpm': return () => V.rpm[0];
      case 'engines/engine[1]/rpm': return () => V.rpm[1];
      case 'engines/engine/running': return () => num(S().engineRunning?.[0]);
      case 'engines/active-engine/egt-norm': case 'engines/engine/egt-norm': return () => V.egt[0];
      case 'engines/engine/egt-bug-norm': return () => 0.75;
      case 'engines/engine/egt-degf': return () => 300 + V.egt[0] * 1300;
      case 'engines/active-engine/indicated-oil-final-temperature-degf': case 'engines/engine/oil-temperature-degf':
        return () => V.oilT[0];
      case 'engines/active-engine/indicated-oil-pressure-psi': case 'engines/engine/oil-pressure-psi': return () => V.oilP[0];
      case 'engines/engine/fuel-flow-gph': return () => V.ff[0] * 11;
      case 'systems/vacuum/suction-inhg': return () => V.vacuum;
      case 'systems/electrical/amps': return () => V.amps;
      case 'systems/electrical/volts': return () => 28;
      case 'consumables/fuel/tank/indicated-level-gal_us': case 'consumables/fuel/tank/level-gal_us': return () => V.fuelL;
      case 'consumables/fuel/tank[1]/indicated-level-gal_us': case 'consumables/fuel/tank[1]/level-gal_us': return () => V.fuelR;
      case 'consumables/fuel/total-fuel-lbs': return () => V.fuelC;
      case 'consumables/fuel/total-fuel-kg': return () => V.fuelC / LBS_PER_KG;
      case 'sim/model/c172p/local-time-seconds': case 'sim/time/local-day-seconds': return () => V.time;
      case 'sim/time/elapsed-sec': return () => P.t;
      case 'sim/current-view/internal': return () => (P.view === 'cockpit' ? 1 : 0);
      case 'sim/current-view/view-number': return () => (P.view === 'cockpit' ? 0 : 1);
      case 'environment/temperature-degc': return () => 17 - 0.0019812 * V.alt;
      case 'gear/gear/position-norm': case 'gear/gear-pos-norm': return fdOr('gear/gear-pos-norm', () => num(S().gearPos ?? 1));
      case 'sim/model/c172p/cockpit/yoke-aileron': case 'sim/model/c172p/cockpit/yoke-aileron-abs':
        return path.endsWith('abs') ? () => Math.abs(num(C().roll ?? S().aileron)) : () => num(C().roll ?? S().aileron);
      case 'sim/model/c172p/cockpit/yoke-elevator': case 'sim/model/c172p/cockpit/yoke-elevator-norm':
        return () => num(C().pitch ?? S().elevator);
      case 'instrumentation/nav/in-range': case 'instrumentation/nav[1]/in-range': return () => 0;
      default: break;
    }
    // indexed / pattern properties ------------------------------------------------------------
    if ((m = path.match(/^gear\/gear(?:\[(\d+)\])?\/(.+)$/))) {
      const i = +(m[1] || 0), k = m[2];
      if (k === 'position-norm') return fdOr(`gear/unit[${i}]/pos-norm`, () => num(S().gearPos ?? 1));
      if (k === 'compression-norm' || k === 'compression-ft') return fd(`gear/unit[${i}]/compression-ft`, 0);
      if (k === 'compression-m') return () => (P.fdm ? (P.fdm.get(`gear/unit[${i}]/compression-ft`) || 0) * 0.3048 : 0);
      if (k === 'rollspeed-ms') return () => (i < 3 ? V.wheel[i] : V.wheel[1]);
      if (k === 'wow') return fdOr(`gear/unit[${i}]/WOW`, () => num(S().onGround));
      if (k === 'steering-norm') return fdOr(`gear/unit[${i}]/steering-angle-deg`, () => 0);
      return () => 0;
    }
    if ((m = path.match(/^fdm\/jsbsim\/gear\/gear-spin-(nose|left|right)$/))) {
      const i = { nose: 0, left: 1, right: 2 }[m[1]];
      let ang = 0, last = 0;
      return () => { const t = P.t; const dt = t - last; last = t; if (dt > 0 && dt < 0.5) ang = (ang + V.wheel[i] / 0.2 * 57.3 * dt) % 360; return ang; };
    }
    if ((m = path.match(/^engines\/engine(?:\[(\d+)\])?\/(.+)$/))) {
      const i = +(m[1] || 0), k = m[2];
      if (i > 1) return () => 0;
      if (k === 'rpm') return () => V.rpm[i];
      if (k === 'n1') return () => V.n1[i];
      if (k === 'n2') return () => V.n2[i];
      if (k === 'running') return () => num(S().engineRunning?.[i]);
      if (k === 'egt-degf') return () => 300 + V.egt[i] * 1300;
      if (k === 'egt-degc' || k === 'egt-actual') return () => 150 + V.egt[i] * 650;
      if (k === 'oil-temperature-degf') return () => V.oilT[i];
      if (k === 'oil-pressure-psi') return () => V.oilP[i];
      if (k === 'fuel-flow_pph' || k === 'fuel-flow-pph') return () => V.ff[i] * 6000;
      if (k === 'thrust_lb' || k === 'thrust-lbs') return () => num(S().thrustN?.[i]) * 0.2248;
      if (k === 'reverser-pos-norm') return () => 0;
      if (k === 'augmentation' || k === 'afterburner') return () => num(S().afterburner);
      if (k === 'nozzle-pos-norm') return () => (S().afterburner ? 1 : Math.max(0, 0.6 - num(S().throttle?.[0]) * 0.6));
      return () => 0;
    }
    if ((m = path.match(/^controls\/engines\/engine(?:\[(\d+)\])?\/(.+)$/))) {
      const i = +(m[1] || 0), k = m[2];
      if (k === 'throttle') return () => num(S().throttle?.[i] ?? S().throttle?.[0]);
      if (k === 'mixture' || k === 'propeller-pitch' || k === 'cutoff') return () => (k === 'cutoff' ? 0 : 1);
      if (k === 'reverser') return () => 0;
      return () => 0;
    }
    if ((m = path.match(/^consumables\/fuel\/tank(?:\[(\d+)\])?\/(.+)$/))) {
      const k = m[2];
      if (k.startsWith('selected')) return () => 1;
      if (k.includes('level-gal')) return () => V.fuelL;
      if (k.includes('level-lbs')) return () => V.fuelC / 3;
      return () => 0;
    }
    if ((m = path.match(/^instrumentation\/(nav|comm|adf|dme|marker-beacon|transponder|kma20)/))) {
      const c = this._defaults[path];
      if (c !== undefined) return () => c;
      return () => 0;
    }
    if (path.startsWith('fdm/jsbsim/')) {
      const p = path.slice(11);
      const alt = FDM_FALLBACK[p];
      return alt ? fdOr(p, () => alt(P.S)) : fd(p, 0);
    }
    if (path in this._defaults) { const c = this._defaults[path]; return () => c; }
    this.unknown.add(path);
    // FlightGear-side property the FDM may provide (P emulates the FG FDM interface: /velocities, /gear, ...)
    let h;
    return () => {
      const fdm = P.fdm;
      if (!fdm) return 0;
      if (h === undefined) h = fdm.has ? (fdm.has('/' + path) ? '/' + path : fdm.has(path) ? path : null) : null;
      if (!h) return 0;
      const v = fdm.get(h);
      return Number.isFinite(v) ? v : typeof v === 'boolean' ? (v ? 1 : 0) : 0;
    };
  }
}

/** JSBSim FCS outputs used by the A320 model, derived from player.state when no FDM is attached (viewer). */
const FDM_FALLBACK = {
  'fcs/aileron-l/final-deg': (S) => (S.aileron || 0) * 25, 'fcs/aileron-r/final-deg': (S) => -(S.aileron || 0) * 25,
  'fcs/elevator-l/final-deg': (S) => (S.elevator || 0) * 30, 'fcs/elevator-r/final-deg': (S) => (S.elevator || 0) * 30,
  'fcs/rudder/final-deg': (S) => (S.rudder || 0) * 25, 'fcs/stabilizer/final-deg': () => 0,
  'fcs/slat-pos-norm': (S) => Math.min(1, (S.flapsPos || 0) * 1.6), 'fcs/flap-pos-norm': (S) => S.flapsPos || 0,
  'fcs/steer-pos-deg': (S) => (S.onGround ? (S.rudder || 0) * 20 : 0),
  'fcs/speedbrake-pos-norm': (S) => S.speedbrake || 0,
};
for (const sd of ['l', 'r']) for (let i = 1; i <= 5; i++) FDM_FALLBACK[`fcs/spoiler-${sd}${i}/final-deg`] = (S) => (S.speedbrake || 0) * (i === 1 ? 20 : 40);

function norm(p) { return String(p).trim().replace(/^\/+/, '').replace(/\[0\]/g, ''); }
