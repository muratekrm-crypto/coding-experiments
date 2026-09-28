// Flight controls (agent P): keyboard / gamepad / touch -> pilot commands, assists, autopilot.
//
// update(dt)            once per frame: discrete actions (key edges) + sampling of held keys/axes
// fixed(dt, fm)         every 120 Hz step: eased keyboard stick, assists, autopilot -> fm.cmd
//
// Conventions: pitch + = nose up (stick back), roll + = right, yaw + = nose right, throttle 0..1.
// Settings: invertPitch, assistRudder (auto-coordination), assistTrim (auto-trim / attitude hold),
//           assistBrakes (differential braking with rudder), all default on except invertPitch.
import { FLIGHT, GAMEPAD_MAP } from './keymap.js';
import { KT, FPM } from '../../core/geo.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const R2D = 180 / Math.PI;
const wrap180 = (a) => ((a + 540) % 360) - 180;

const TEXT = {
  en: { apOn: 'Autopilot ON — holding {h}° / {a} ft', apOff: 'Autopilot OFF', apDisc: 'Autopilot disconnected', gearLocked: 'Gear lever locked on the ground',
    fixedGear: 'Fixed landing gear', gearUp: 'Gear UP', gearDown: 'Gear DOWN', flaps: 'Flaps {f}', flapsAuto: 'Flaps are automatic (FLCS)', pbOn: 'Parking brake SET', pbOff: 'Parking brake released',
    sbOn: 'Speed brake OUT', sbOff: 'Speed brake IN', noSb: 'No speed brake on this aircraft', start: 'Engine start…', started: 'Engines running', stop: 'Engines shut down', startFail: 'Engine start failed',
    lightsOn: 'Exterior lights ON', lightsOff: 'Exterior lights OFF', tail: 'Tail strike!', hard: 'Hard landing ({v} fpm)', reset: 'Flight reset' },
  tr: { apOn: 'Otopilot AÇIK — {h}° / {a} ft korunuyor', apOff: 'Otopilot KAPALI', apDisc: 'Otopilot devreden çıktı', gearLocked: 'Yerde iniş takımı kolu kilitli',
    fixedGear: 'Sabit iniş takımı', gearUp: 'İniş takımı YUKARI', gearDown: 'İniş takımı AŞAĞI', flaps: 'Flap {f}', flapsAuto: 'Flaplar otomatik (FLCS)', pbOn: 'Park freni ÇEKİLDİ', pbOff: 'Park freni bırakıldı',
    sbOn: 'Hava freni AÇIK', sbOff: 'Hava freni KAPALI', noSb: 'Bu uçakta hava freni yok', start: 'Motor çalıştırılıyor…', started: 'Motorlar çalışıyor', stop: 'Motorlar durduruldu', startFail: 'Motor çalıştırılamadı',
    lightsOn: 'Dış ışıklar AÇIK', lightsOff: 'Dış ışıklar KAPALI', tail: 'Kuyruk sürtmesi!', hard: 'Sert iniş ({v} fpm)', reset: 'Uçuş sıfırlandı' },
};

export class FlightControls {
  constructor(engine) {
    this.engine = engine;
    this.input = engine?.input || null;
    // eased keyboard "stick" (-1..1) and digital targets
    this.stick = { pitch: 0, roll: 0, yaw: 0 };
    this.kb = { pitch: 0, roll: 0, yaw: 0 };
    this.analog = { pitch: 0, roll: 0, yaw: 0, active: false };
    this.throttleRate = 0; this.throttleAbs = null; this.brakeTarget = 0; this.trimRate = 0;
    this.brakes = 0;
    this.noPitchTime = 10; this.holdPitch = null;
    // public pilot commands (player.controls)
    this.controls = { pitch: 0, roll: 0, yaw: 0, throttle: 0, throttles: [0], brakes: 0, parkingBrake: false, flaps: 0, flapsIndex: 0,
      gear: 1, speedbrake: 0, elevatorTrim: 0, steer: 0, autopilot: false, source: 'keyboard' };
    this.autopilot = { engaged: false, heading: 0, altitude: 0, vs: 0, _int: 0, _bankI: 0 };
    this.actions = [];
    this._lastSource = 'keyboard';
  }

  setting(k, d) { const v = this.engine?.settings?.get?.(k); return v === undefined ? d : v; }
  text(key, vars = {}) {
    const L = TEXT[this.setting('language', 'en')] || TEXT.en;
    return (L[key] || TEXT.en[key] || key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  }
  toast(key, vars, icon) { this.engine?.events?.emit('toast', { text: this.text(key, vars), icon, ms: 2200 }); }

  /** Sync with a freshly spawned flight model. */
  reset(fm) {
    this.stick.pitch = this.stick.roll = this.stick.yaw = 0;
    this.kb.pitch = this.kb.roll = this.kb.yaw = 0;
    this.throttleRate = 0; this.throttleAbs = null; this.brakeTarget = 0; this.brakes = 0; this.trimRate = 0;
    this.noPitchTime = 10; this.holdPitch = null; this.noRollTime = 10; this.holdBank = null;
    this.autopilot.engaged = false; this.autopilot._int = 0;
    this.controls.throttle = fm.cmd.throttle[0] ?? 0;
    this._touchThrottleSeen = null;
    this._syncPublic(fm);
  }

  // -----------------------------------------------------------------------------------------
  /** Per frame: key edges -> actions; held keys / axes -> targets. */
  update(dt, fm) {
    const inp = this.input;
    if (!inp || !fm) return;
    const any = (codes) => codes.some((c) => inp.isDown(c));
    const edge = (codes) => codes.some((c) => inp.pressed(c));
    const enabled = inp.flightEnabled !== false;
    const shift = inp.shift;
    // --- continuous (keyboard) ---
    let kp = 0, kr = 0, ky = 0;
    if (enabled && !shift) {
      if (any(FLIGHT.pitchUp)) kp += 1;
      if (any(FLIGHT.pitchDown)) kp -= 1;
      if (any(FLIGHT.rollRight)) kr += 1;
      if (any(FLIGHT.rollLeft)) kr -= 1;
    }
    if (enabled) {
      if (any(FLIGHT.yawRight)) ky += 1;
      if (any(FLIGHT.yawLeft)) ky -= 1;
    }
    this.kb.pitch = kp; this.kb.roll = kr; this.kb.yaw = ky;
    let tr = 0;
    if (enabled && !shift) { if (any(FLIGHT.throttleUp)) tr += 1; if (any(FLIGHT.throttleDown)) tr -= 1; }
    let brake = enabled && (any(FLIGHT.brakes) && !(shift && inp.isDown('KeyB'))) ? 1 : 0;
    let trim = 0;
    if (enabled) { if (any(FLIGHT.trimUp)) trim += 1; if (any(FLIGHT.trimDown)) trim -= 1; }
    // --- gamepad (standard mapping) ---
    const gp = inp.gamepad;
    let ap = 0, ar = 0, ay = 0, analogActive = false;
    if (gp && enabled && (gp.mapping === 'standard' || gp.axes.length >= 4)) {
      const dz = (v) => { const a = Math.abs(v); if (a < 0.08) return 0; const x = (a - 0.08) / 0.92; return Math.sign(v) * (0.35 * x + 0.65 * x * x * x); };
      ar = dz(gp.axes[GAMEPAD_MAP.axes.roll] || 0);
      ap = dz(gp.axes[GAMEPAD_MAP.axes.pitch] || 0);
      const b = gp.buttons, B = GAMEPAD_MAP.buttons;
      ay = (b[B.rudderRight] || 0) - (b[B.rudderLeft] || 0);
      const rt = b[B.throttleUp] || 0, lt = b[B.throttleDown] || 0;
      if (rt > 0.05 || lt > 0.05) tr += rt - lt;
      if ((b[B.brakes] || 0) > 0.5) brake = 1;
      if (gp.pressed(B.gear)) this.actions.push({ type: 'gear' });
      if (gp.pressed(B.flapsDown)) this.actions.push({ type: 'flaps', dir: 1 });
      if (gp.pressed(B.flapsUp)) this.actions.push({ type: 'flaps', dir: -1 });
      if (Math.abs(ap) + Math.abs(ar) > 0) analogActive = true;
    }
    // --- touch ---
    const v = inp.virtual;
    if (v && v.active && enabled) {
      if (Math.abs(v.pitch) + Math.abs(v.roll) > 0.01) { ap += v.pitch; ar += v.roll; analogActive = true; }
      if (v.throttle !== null && v.throttle !== undefined && v.throttle !== this._touchThrottleSeen) { this.throttleAbs = v.throttle; this._touchThrottleSeen = v.throttle; }
      if (v.brakes) brake = 1;   // touch flap/gear buttons inject the normal key codes (BracketLeft/Right, KeyG)
    }
    this.analog.pitch = ap; this.analog.roll = ar; this.analog.yaw = ay; this.analog.active = analogActive;
    this.throttleRate = tr; this.brakeTarget = brake; this.trimRate = trim;
    if (analogActive) this._lastSource = gp && (Math.abs(gp.axes[0] || 0) + Math.abs(gp.axes[1] || 0) > 0.1) ? 'gamepad' : 'touch';
    else if (kp || kr) this._lastSource = 'keyboard';
    // --- edges ---
    if (!enabled) return;
    if (inp.pressed('PageUp') && shift) this.throttleAbs = 1;
    if (inp.pressed('PageDown') && shift) this.throttleAbs = 0;
    if (edge(FLIGHT.flapsDown)) this.actions.push({ type: 'flaps', dir: 1 });
    if (edge(FLIGHT.flapsUp)) this.actions.push({ type: 'flaps', dir: -1 });
    if (edge(FLIGHT.gear)) this.actions.push({ type: 'gear' });
    if (inp.pressed('KeyB') && shift) this.actions.push({ type: 'parkingBrake' });
    if (edge(FLIGHT.speedbrake)) this.actions.push({ type: 'speedbrake' });
    if (edge(FLIGHT.engine)) this.actions.push({ type: 'engine' });
    if (edge(FLIGHT.lights)) this.actions.push({ type: 'lights' });
    if (edge(FLIGHT.autopilot)) this.actions.push({ type: 'autopilot' });
  }

  /** Apply queued discrete actions (called by the aircraft system; returns actions it must handle itself). */
  applyActions(fm, player) {
    const out = [];
    const c = fm.cfg, s = fm.state;
    for (const a of this.actions) {
      switch (a.type) {
        case 'flaps': {
          if (c.flaps.length <= 1) { this.toast('flapsAuto'); break; }
          const i = clamp(fm.flapIndexFor(fm.cmd.flaps) + a.dir, 0, c.flaps.length - 1);
          if (c.flaps[i] !== fm.cmd.flaps) { fm.cmd.flaps = c.flaps[i]; this.toast('flaps', { f: c.flapLabels[i] }); }
          break;
        }
        case 'gear':
          if (!c.retractableGear) { this.toast('fixedGear'); break; }
          if (fm.cmd.gear > 0.5 && s.onGround) { this.toast('gearLocked'); break; }
          fm.cmd.gear = fm.cmd.gear > 0.5 ? 0 : 1;
          this.toast(fm.cmd.gear ? 'gearDown' : 'gearUp');
          break;
        case 'parkingBrake': fm.cmd.parkingBrake = !fm.cmd.parkingBrake; this.toast(fm.cmd.parkingBrake ? 'pbOn' : 'pbOff'); break;
        case 'speedbrake':
          if (!c.hasSpeedbrake) { this.toast('noSb'); break; }
          fm.cmd.speedbrake = fm.cmd.speedbrake > 0.5 ? 0 : 1; fm.cmd.spoilers = fm.cmd.speedbrake;
          this.toast(fm.cmd.speedbrake ? 'sbOn' : 'sbOff');
          break;
        case 'engine': { const r = fm.toggleEngines(); this.toast(r === 'start' ? 'start' : 'stop'); if (r === 'stop') this.controls.throttle = 0; break; }
        case 'lights': {
          const L = player?.lights; if (!L) break;
          const on = !(L.nav || L.beacon || L.landing);
          L.nav = L.beacon = L.strobe = L.landing = L.taxi = L.logo = on;
          this.toast(on ? 'lightsOn' : 'lightsOff');
          break;
        }
        case 'autopilot': this.setAutopilot(!this.autopilot.engaged, fm); break;
        default: out.push(a);
      }
    }
    this.actions.length = 0;
    return out;
  }

  setAutopilot(on, fm, quiet = false) {
    const ap = this.autopilot, s = fm.state;
    if (on && (s.onGround || s.crashed)) on = false;
    if (on === ap.engaged) return;
    ap.engaged = on;
    if (on) {
      ap.heading = s.heading; ap.altitude = s.altitudeMSL; ap._int = 0; ap._bankI = 0;
      this.stick.pitch = this.stick.roll = 0;
      if (!quiet) this.toast('apOn', { h: Math.round(((s.heading - 12.9) % 360 + 360) % 360), a: Math.round(s.altitudeMSL / 0.3048 / 10) * 10 });
    } else if (!quiet) this.toast('apOff');
  }

  // -----------------------------------------------------------------------------------------
  /** Per fixed step: shape pilot inputs, run assists / autopilot, write fm.cmd. */
  fixed(dt, fm) {
    const c = fm.cfg, s = fm.state, cmd = fm.cmd, A = c.assist;
    const assistRudder = this.setting('assistRudder', true) !== false;
    const assistTrim = this.setting('assistTrim', true) !== false;
    const invert = this.setting('invertPitch', false) === true;
    const iasKt = s.ias / KT, gsKt = s.gs / KT;
    // keyboard stick: eased, rate limited, auto-centring
    for (const k of ['pitch', 'roll', 'yaw']) {
      const tgt = this.kb[k], cur = this.stick[k];
      const rate = k === 'pitch' ? A.pitchRate : k === 'roll' ? A.rollRate : A.yawRate;
      let r;
      if (tgt === 0) r = A.center;
      else if (Math.sign(tgt) !== Math.sign(cur) && cur !== 0) r = A.center * 1.4;
      else r = rate * (0.45 + 0.55 * Math.min(1, Math.abs(tgt - cur) * 1.5));
      const d = tgt - cur;
      this.stick[k] = cur + clamp(d, -r * dt, r * dt);
    }
    const expo = (x, e) => Math.sign(x) * (e * Math.abs(x) ** 3 + (1 - e) * Math.abs(x));
    let pitch = expo(this.stick.pitch, A.expo) * (A.kbPitchMax ?? 1) + this.analog.pitch;
    let roll = expo(this.stick.roll, A.expo * 0.8) * (A.kbRollMax ?? 1) + this.analog.roll;
    let yaw = expo(this.stick.yaw, 0.3) + this.analog.yaw;
    if (invert) pitch = -pitch;
    // speed-dependent authority (keeps keyboard pulls within the aircraft's g envelope)
    const auth = clamp((A.pitchAuthorityKt / Math.max(iasKt, 1)) ** 2, 0.3, 1);
    pitch = clamp(pitch * auth, -1, 1);
    roll = clamp(roll * clamp(A.pitchAuthorityKt * 1.3 / Math.max(iasKt, 1), 0.45, 1), -1, 1);
    yaw = clamp(yaw, -1, 1);
    const pilotPitch = pitch, pilotRoll = roll;
    // autopilot
    const ap = this.autopilot;
    if (ap.engaged) {
      if (Math.abs(this.kb.pitch) + Math.abs(this.kb.roll) > 0 || Math.abs(this.analog.pitch) > 0.25 || Math.abs(this.analog.roll) > 0.25 || s.onGround || s.crashed) {
        this.setAutopilot(false, fm, true); this.toast('apDisc');
      } else {
        const o = this._autopilot(dt, fm);
        pitch = o.pitch; roll = o.roll;
      }
    }
    // tail-strike / over-rotation protection (ground and low altitude)
    if (s.onGround || s.altitudeAGL < 12) {
      const lim = c.limits.tailStrikePitch - 2.0;
      const qd = fm.fdm.getH(fm.h.q) * R2D;
      if (pitch > 0 && s.pitch > lim - 4) pitch *= clamp((lim - s.pitch) / 4, 0, 1);
      if (s.pitch > lim - 1.5 && qd > 0) pitch -= clamp(qd * 0.08, 0, 0.5);
      if (s.onGround && qd > 4 && pitch > 0) pitch *= clamp(1 - (qd - 4) / 4, 0.2, 1);   // gentle rotation rate
    }
    // envelope protection for digital (keyboard) pitch: no stall / over-pitch from a held key (setting assistProtect)
    if (this.setting('assistProtect', true) !== false && !c.fbw && !s.onGround && pitch > 0) {
      const aLim = c.stallWarnAlpha - 1.5, thLim = c.limits.maxPitch ?? 22;
      const qd = fm.fdm.getH(fm.h.q) * R2D;
      const k = Math.min(clamp((aLim - s.alpha) / 3, 0, 1), clamp((thLim - s.pitch) / 6, 0, 1));
      pitch = pitch * k - (k < 1 ? clamp(qd * 0.05, 0, 0.3) : 0);
    }
    // auto-trim: attitude hold when the pilot lets go (not FBW, not AP)
    const hasPitchInput = Math.abs(pilotPitch) > 0.02 || this.trimRate !== 0;
    if (hasPitchInput) { this.noPitchTime = 0; this.holdPitch = null; } else this.noPitchTime += dt;
    if (this.trimRate !== 0) cmd.pitchTrim = clamp(cmd.pitchTrim + this.trimRate * 0.18 * dt, -1, 1);
    if (assistTrim && A.trimRate > 0 && !ap.engaged && !s.onGround && s.altitudeAGL > 8 && iasKt > c.speeds.vs1 * 0.9) {
      const qd = fm.fdm.getH(fm.h.q) * R2D;
      if (hasPitchInput && this.kb.pitch !== 0) {
        cmd.pitchTrim = clamp(cmd.pitchTrim + pilotPitch * A.trimRate * 0.35 * dt, -1, 1);   // offload the stick into trim
      } else if (this.noPitchTime > 0.35) {
        if (this.holdPitch == null) this.holdPitch = clamp(s.pitch, -8, A.holdPitchMax ?? 10);
        if (s.alpha > c.stallWarnAlpha - 2.5) this.holdPitch -= 2 * dt;          // never trim into a stall
        const err = (this.holdPitch - s.pitch) * 0.08 - qd * 0.12;
        cmd.pitchTrim = clamp(cmd.pitchTrim + clamp(err, -1, 1) * A.trimRate * dt, -1, 1);
      }
    }
    // bank hold (assistTrim, conventional aircraft): after the roll input is released, level the wings when |bank| < 7°,
    // else hold the bank angle (≤ 35°) — keyboard flying without constant corrections
    const hasRoll = Math.abs(pilotRoll) > 0.02;
    if (hasRoll) { this.noRollTime = 0; this.holdBank = null; this.bankI = 0; } else this.noRollTime = (this.noRollTime ?? 0) + dt;
    if (assistTrim && !c.fbw && !ap.engaged && !s.onGround && s.altitudeAGL > 3 && this.noRollTime > 0.3) {
      if (this.holdBank == null) this.holdBank = Math.abs(s.roll) < 7 ? 0 : clamp(s.roll, -35, 35);
      const pd = fm.fdm.getH(fm.h.p) * R2D, eb = this.holdBank - s.roll;
      this.bankI = clamp((this.bankI ?? 0) + eb * 0.01 * dt, -0.15, 0.15);
      roll = clamp(roll + eb * 0.03 - pd * 0.02 + this.bankI, -0.4, 0.4);
    }
    // auto-coordination (sideslip -> rudder) in the air; on the ground keep straight (yaw-rate damping) when no rudder input
    if (assistRudder && !s.onGround && A.beta > 0 && iasKt > 30) yaw = clamp(yaw + clamp(s.beta * A.beta, -0.5, 0.5), -1, 1);
    if (assistRudder && s.onGround && gsKt > 3 && Math.abs(this.kb.yaw) + Math.abs(this.analog.yaw) < 0.01) {
      const rd = fm.fdm.getH(fm.h.r) * R2D;                 // + = nose right
      yaw = clamp(yaw - rd * 0.35, -0.6, 0.6);
    }
    // throttle
    const n = c.engines;
    if (this.throttleAbs !== null) { this.controls.throttle = clamp(this.throttleAbs, 0, 1); this.throttleAbs = null; }
    else if (this.throttleRate) this.controls.throttle = clamp(this.controls.throttle + this.throttleRate * 0.45 * dt, 0, 1);
    for (let i = 0; i < n; i++) cmd.throttle[i] = this.controls.throttle;
    // brakes (+ differential with rudder on the ground)
    const bt = this.brakeTarget;
    this.brakes += clamp(bt - this.brakes, -6 * dt, 4 * dt);
    const b = this.brakes;
    if (this.setting('assistBrakes', true) !== false && s.onGround && b > 0.05) {
      cmd.brakeL = b * clamp(1 - Math.max(0, yaw) * 0.8, 0, 1);
      cmd.brakeR = b * clamp(1 - Math.max(0, -yaw) * 0.8, 0, 1);
    } else { cmd.brakeL = cmd.brakeR = b; }
    // nose-wheel steering from the rudder, fading out with speed
    const [f0, f1] = c.groundSteerFadeKt;
    const kSteer = s.onGround ? (gsKt <= f0 ? 1 : gsKt >= f1 ? 0.15 : 1 - 0.85 * (gsKt - f0) / (f1 - f0)) : 0;
    cmd.steer = yaw * kSteer;
    cmd.pitch = clamp(pitch, -1, 1); cmd.roll = clamp(roll, -1, 1); cmd.yaw = clamp(yaw, -1, 1);
    this._syncPublic(fm);
  }

  _autopilot(dt, fm) {
    const s = fm.state, c = fm.cfg, P = c.autopilot, ap = this.autopilot, f = fm.fdm;
    const R = 180 / Math.PI;
    const p = f.getH(fm.h.p) * R, q = f.getH(fm.h.q) * R;
    // lateral: heading -> bank -> aileron
    const hdgErr = wrap180(ap.heading - s.heading);
    const bankTgt = clamp(hdgErr * P.kHdg, -P.maxBank, P.maxBank);
    ap._bankI = clamp(ap._bankI + (bankTgt - s.roll) * dt * 0.02, -0.15, 0.15);
    const roll = clamp((bankTgt - s.roll) * P.kBank - p * P.kP * 0.25 + ap._bankI, -0.6, 0.6);
    // vertical: altitude -> vertical speed -> pitch attitude -> elevator (+ trim offload)
    const altErr = ap.altitude - s.altitudeMSL;
    const vsTgt = clamp(altErr * P.kAlt, -P.maxVs, P.maxVs);
    const V = Math.max(s.tas, 20);
    const gammaTgt = Math.asin(clamp(vsTgt / V, -0.3, 0.3)) * R;
    const gamma = Math.asin(clamp(s.verticalSpeed / V, -0.9, 0.9)) * R;
    const bankComp = (1 / Math.max(0.5, Math.cos(s.roll / R)) - 1) * 3;
    const thetaTgt = s.pitch + clamp((gammaTgt - gamma) * 0.8 + bankComp, -3, 3);
    let pitch = (thetaTgt - s.pitch) * P.kTheta - q * P.kQ * 0.1 + ap._int;
    ap._int = clamp(ap._int + (gammaTgt - gamma) * dt * 0.01, -0.3, 0.3);
    pitch = clamp(pitch, -0.5, 0.5);
    // offload steady elevator into trim so the aircraft stays trimmed when the AP disengages
    if (c.assist.trimRate > 0) {
      const off = clamp(pitch * 0.15 * dt, -0.02 * dt * 10, 0.02 * dt * 10);
      fm.cmd.pitchTrim = clamp(fm.cmd.pitchTrim + off, -1, 1);
      ap._int -= off;
    }
    return { pitch, roll };
  }

  _syncPublic(fm) {
    const k = this.controls, cmd = fm.cmd;
    k.pitch = cmd.pitch; k.roll = cmd.roll; k.yaw = cmd.yaw;
    k.throttles = cmd.throttle; k.brakes = Math.max(cmd.brakeL, cmd.brakeR);
    k.parkingBrake = cmd.parkingBrake; k.flaps = cmd.flaps; k.flapsIndex = fm.flapIndexFor(cmd.flaps);
    k.gear = cmd.gear; k.speedbrake = cmd.speedbrake; k.elevatorTrim = cmd.pitchTrim; k.steer = cmd.steer;
    k.autopilot = this.autopilot.engaged; k.source = this._lastSource;
    fm.state.autopilot = this.autopilot.engaged;
  }
}
