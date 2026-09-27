// Flight control laws -> surface actuator positions (written into model.ctl).
//
// Rate cores use INDI (incremental nonlinear dynamic inversion): the surface command is the
// current (filtered) deflection plus (desired - measured angular acceleration) / control
// effectiveness, where the effectiveness is computed live by the strip aerodynamics. This is
// robust across speed, flaps, slipstream and ground effect without gain tables.
//
//  * C172 ('direct'): stick -> elevator/aileron/rudder like cables. Keyboard authority scales
//    with airspeed (gentler at cruise). Assists: auto-rudder (coordination in the air, arrow
//    keys steer on the ground + heading hold on the runway) and auto-trim (releasing the
//    pitch keys holds the current pitch attitude; the trim wheel follows).
//  * A320 / F-18 ('fbw'): stick -> load-factor / roll-rate demand; neutral stick holds flight
//    path and bank (A320: 33 deg bank return, 67 deg limit, pitch 30/-15, alpha protection,
//    auto-trim THS, flare law; F-18: 7.5 g, 210 deg/s roll, alpha limiter). On the ground a
//    rotation law gives a smooth ~3-6 deg/s rotation.
//  * Autopilot (all types): heading + altitude hold through the same rate cores.

import { DEG, G0, clamp, lerp, moveToward, smoothstep, wrap180 } from '../fdm/util.js';

export class FlightControls {
  constructor(model) {
    this.m = model;
    this.cfg = model.cfg;
    this.c = model.cfg.controls;
    this.f = model.cfg.fcs;
    this.fbw = this.f.type === 'fbw';
    this.assist = { autoRudder: true, autoTrim: true, bankHold: true };
    this.trimEl = 0;       // elevator trim offset (rad) for 'elevator' trim types
    this.stab = 0;         // trimmable stabiliser incidence (rad) for 'stab' (A320 THS)
    this.air = 0;          // 0 = ground law .. 1 = flight law
    this.mode = 'direct';
    this.rigAil = 0; this.rigRud = 0;   // fixed rigging (direct law), from a cruise trim
    this.reset(0, true);
  }

  reset(trimValue = 0, onGround = true) {
    this.qdF = this.pdF = this.rdF = 0;
    this.elF = this.m.ctl.elevator; this.alF = 0; this.ruF = 0;
    this.gammaRef = 0; this.thetaRef = 0; this.phiRef = 0;
    this.pitchMode = 'none'; this.rollRelease = false; this.flare = false; this.flareTheta = 0;
    this.psiRef = null;
    this.rot = false; this.rotCap = 0;
    this.air = onGround ? 0 : 1;
    if (this.c.trimType === 'stab') { this.stab = trimValue; this.trimEl = 0; }
    else { this.trimEl = trimValue; this.stab = 0; }
  }

  /** Normalised trim for the HUD / state (+1 = full nose-up). */
  trimNorm() {
    const c = this.c;
    if (c.trimType === 'stab') return this.stab < 0 ? -this.stab / (c.stabNoseUpDeg * DEG) : -this.stab / (c.stabNoseDownDeg * DEG);
    if (this.fbw) return clamp(this.m.ctl.elevator / (c.trimDeg * DEG), -1, 1);
    return clamp(this.trimEl / (c.trimDeg * DEG), -1, 1);
  }

  _alphaLimit(st) {
    const a = this.f.alphaProt || [30];
    const fl = st.controls.flapsPos;
    const idx = clamp(Math.round(fl * (a.length - 1)), 0, a.length - 1);
    return a[idx] * DEG;
  }

  /**
   * @param dt fixed step  @param pilot PilotInput  @param st §9 state  @param ap Autopilot
   */
  update(dt, pilot, st, ap) {
    const m = this.m, ctl = m.ctl, c = this.c, f = this.f;
    const V = Math.max(st.tas, 1), Vc = Math.max(V, 25);
    const ias = st.ias;
    const q = m.omega.x, p = -m.omega.z, r = -m.omega.y;
    const kf = 1 - Math.exp(-dt / 0.025);
    this.qdF += (m.omegaDot.x - this.qdF) * kf;
    this.pdF += (-m.omegaDot.z - this.pdF) * kf;
    this.rdF += (-m.omegaDot.y - this.rdF) * kf;
    this.elF += (ctl.elevator - this.elF) * kf;
    this.alF += (ctl.aileron - this.alF) * kf;
    this.ruF += (ctl.rudder - this.ruF) * kf;
    const Bq = Math.max(m.ao.Bq / m.Ix || 0, 1.5);
    const Bp = Math.max(m.ao.Bp / m.Iz || 0, 1.5);
    const Br = Math.max(m.ao.Br / m.Iy || 0, 0.8);
    const wow = m.gear.wow;
    this.air = moveToward(this.air, wow ? 0 : 1, dt / (wow ? 0.4 : 1.5));
    this.airT = wow ? 0 : (this.airT || 0) + dt;
    // FBW laws blend ground->flight over ~1 s; the direct-law assists engage 0.25 s after wheels-off
    const inAir = this.fbw ? this.air > 0.5 : this.airT > 0.25;
    const phi = st.roll * DEG, theta = st.pitch * DEG;
    const gamma = V > 5 ? Math.asin(clamp(st.vs / V, -1, 1)) : 0;
    const cphi = Math.cos(phi);
    const tphi = Math.tan(clamp(phi, -1.3, 1.3));
    const elevUp = c.elevUpDeg * DEG, elevDown = c.elevDownDeg * DEG, ailMax = c.ailUpDeg * DEG;
    const kbd = pilot.source !== 'gamepad';
    const apOn = ap && ap.on && inAir;
    const qTurnFull = (G0 * tphi * Math.sin(phi)) / Vc;
    const indiQ = (qCmd) => this.elF + ((f.kIndiQ || 3.5) * (qCmd - q) - this.qdF) / Bq;
    const indiP = (pCmd) => this.alF + ((f.kIndiP || 5) * (pCmd - p) - this.pdF) / Bp;

    // ------------------------------------------------------------------ pitch
    let elevCmd = 0;
    const stick = pilot.pitch;
    // Keyboard/touch rotation law (all types): pulling with a wheel on the ground at speed gives a
    // smooth rate-limited rotation to the type's rotation attitude; it stays latched after liftoff
    // (cap eases to the climb attitude) until the pitch input is released -> no authority jump.
    const wl = m.gear.wheels;
    const anyWheel = wl[0].contact || wl[1].contact || wl[2].contact;
    const kbdLike = pilot.source === 'keyboard' || pilot.source === 'touch';
    if (!pilot.pitchHeld || stick <= 0.02) {
      if (this.rot) { this.rot = false; this.captureT = 0; this.holdT = 1.0; if (!this.fbw) this.pitchMode = anyWheel && wl[0].contact ? 'none' : 'capture'; else this.pitchMode = 'release'; }
    } else if (kbdLike && anyWheel && ias > 13 && c.rotPitch) {
      if (!this.rot) { this.rot = true; this.rotCap = Math.max(theta, m.groundPitch * DEG); }
    }
    if (this.rot) {
      const cap = (anyWheel ? c.rotPitch : c.climbPitch) * DEG;
      this.rotCap = moveToward(this.rotCap, cap, (anyWheel ? c.qRotKbd : 2) * DEG * dt);
      const qCmd = clamp(Math.min(stick * c.qRotKbd * DEG, 1.5 * (this.rotCap - theta)), -2 * DEG, c.qRotKbd * DEG);
      elevCmd = clamp(indiQ(qCmd), -elevDown, elevUp);
      this.mode = 'rotation';
      if (c.trimType === 'stab') this.stab = this.stab;   // THS frozen during rotation
    } else if (this.fbw) {
      const flapsOut = st.controls.flapsPos > 0.1;
      const nMax = flapsOut ? f.nMaxFlaps : f.nMax, nMin = flapsOut ? f.nMinFlaps : f.nMin;
      const compLim = (f.bankHold || 60) * DEG;
      const qTurn = Math.abs(phi) <= compLim ? qTurnFull : qTurnFull * Math.max(0, 1 - (Math.abs(phi) - compLim) / (15 * DEG));
      let qCmd = 0, useIndi = true;
      if (!inAir) {
        this.mode = 'ground';
        this.flare = false;
        if (ias > 28) {
          // rotation law: stick -> pitch rate; neutral stick lowers the nose gently (derotation)
          // with weight on wheels, and holds the attitude once airborne (law still blending)
          const dTheta = theta - m.groundPitch * DEG;
          qCmd = pilot.pitchHeld ? stick * f.qRot * DEG : wow ? clamp(-1.2 * dTheta, -3 * DEG, 0) : 0;
          if (wow && c.maxRotPitch) qCmd = Math.min(qCmd, 1.5 * (c.maxRotPitch * DEG - theta));   // tail-strike protection
        } else { useIndi = false; elevCmd = stick >= 0 ? stick * elevUp : stick * elevDown; }
        this.gammaRef = gamma; this.pitchMode = 'release';
      } else if (apOn) {
        this.mode = 'autopilot';
        qCmd = 1.0 * (ap.gammaCmd - gamma) * cphi + qTurn;
        this.gammaRef = gamma; this.pitchMode = 'none';
      } else {
        this.mode = 'normal';
        const flareOk = f.flareLaw && st.controls.gearPos > 0.9 && st.controls.flapsPos >= 0.7 && st.agl < 15 && st.vs < 1;
        if (flareOk && !this.flare) { this.flare = true; this.flareTheta = theta; }
        if (!flareOk) this.flare = false;
        if (pilot.pitchHeld) {
          const dn = stick > 0 ? stick * (nMax - 1) : -stick * (nMin - 1);
          qCmd = (G0 * dn) / Vc + qTurn;
          this.pitchMode = 'release';
          if (this.flare) this.flareTheta = theta;
        } else if (this.flare) {
          this.mode = 'flare';
          if (st.agl < 9) this.flareTheta -= 0.25 * DEG * dt;
          qCmd = 1.5 * (this.flareTheta - theta);
        } else {
          // after a stick release: hold the pitch attitude briefly (lets the flight path build
          // up after rotation / pitch changes), then hold the flight path
          if (this.pitchMode === 'release') { this.pitchMode = 'settle'; this.thetaRef = theta; this.settleT = 0; }
          if (this.pitchMode === 'settle') {
            this.settleT += dt;
            qCmd = 1.2 * (this.thetaRef - theta) + qTurn;
            if (this.settleT > 2.5 || Math.abs(this.thetaRef - theta) > 3 * DEG) { this.gammaRef = gamma; this.pitchMode = 'path'; }
          } else {
            if (this.pitchMode !== 'path') { this.gammaRef = gamma; this.pitchMode = 'path'; }
            qCmd = 1.0 * (this.gammaRef - gamma) * cphi + qTurn;
          }
        }
      }
      // protections
      if (inAir) {
        const aLim = this._alphaLimit(st) + Math.max(0, stick) * 1.5 * DEG;
        qCmd = Math.min(qCmd, 1.5 * (aLim - st.aoa * DEG) + 0.02);
        if (f.pitchMax) { qCmd = Math.min(qCmd, 1.0 * (f.pitchMax * DEG - theta)); qCmd = Math.max(qCmd, 1.0 * (f.pitchMin * DEG - theta)); }
        const gl = st.gLoad;
        if (gl > nMax) qCmd = Math.min(qCmd, q - (G0 * (gl - nMax) * 2) / Vc);
        if (gl < nMin) qCmd = Math.max(qCmd, q + (G0 * (nMin - gl) * 2) / Vc);
        if (!pilot.pitchHeld && !apOn && st.aoa * DEG > aLim - 0.5 * DEG) this.gammaRef = Math.min(this.gammaRef, gamma);
      }
      if (useIndi) elevCmd = indiQ(qCmd);
      // auto-trim: THS unloads the elevator (frozen on ground / in flare)
      if (c.trimType === 'stab' && inAir && !this.flare) {
        const tau = this.cfg.aero.htail.elevatorTau;
        const target = clamp(this.stab - tau * ctl.elevator, -c.stabNoseUpDeg * DEG, c.stabNoseDownDeg * DEG);
        this.stab = moveToward(this.stab, target, (f.trimRate || 0.5) * DEG * dt);
      }
    } else {
      // keyboard/touch: gentler at speed, and at most ~55 % elevator on the ground (rotation)
      const auth = kbd && c.kbdPitchVref ? clamp((c.kbdPitchVref / Math.max(ias, 1)) ** 2, 0.4, 1) * (wow ? 0.55 : 1) : 1;
      const pil = stick >= 0 ? stick * elevUp * auth : stick * elevDown * auth;
      const trimMax = c.trimDeg * DEG;
      const noseUp = wow && !m.gear.wheels[0].contact && ias > 18;
      // right after a rotation-law release: hold/capture attitude, ignore the auto-centring residual
      this.holdT = Math.max(0, (this.holdT || 0) - dt);
      const assisted = this.assist.autoTrim && (inAir || noseUp || this.holdT > 0) && !pilot.pitchHeld;
      if (apOn) {
        this.mode = 'autopilot';
        const qCmd = clamp(1.0 * (ap.gammaCmd - gamma) * cphi + qTurnFull, -4 * DEG, 4 * DEG);
        elevCmd = indiQ(qCmd);
        this.trimEl = moveToward(this.trimEl, clamp(elevCmd, -trimMax, trimMax), 1.5 * DEG * dt);
        this.pitchMode = 'ap';
      } else if (assisted) {
        this.mode = 'assist';
        // unusual attitude (after a stall / spiral): recover to a level-ish attitude first
        const upset = theta < -20 * DEG || theta > 25 * DEG || Math.abs(phi) > 60 * DEG;
        if (upset) { this.pitchMode = 'recover'; this.thetaRef = 3 * DEG; }
        if (this.pitchMode === 'recover' && !upset && Math.abs(theta - this.thetaRef) < 4 * DEG) this.pitchMode = 'att';
        if (this.pitchMode !== 'att' && this.pitchMode !== 'recover') {
          if (this.pitchMode !== 'capture') { this.pitchMode = 'capture'; this.captureT = 0; }
          this.captureT += dt;
          if (Math.abs(q - qTurnFull) < 1.5 * DEG || this.captureT > 1.0) { this.thetaRef = clamp(theta, -10 * DEG, 15 * DEG); this.pitchMode = 'att'; }
        }
        this.thetaRef = clamp(this.thetaRef + pilot.trim * 1.0 * DEG * dt, -12 * DEG, 18 * DEG);
        let qCmd = this.pitchMode === 'capture' ? qTurnFull * 0.9
          : clamp((this.pitchMode === 'recover' ? 0.8 : 1.2) * (this.thetaRef - theta) + qTurnFull * 0.9, -6 * DEG, 6 * DEG);
        // never hold an attitude into a stall: yield near the stall-warning AoA
        const r0 = this.cfg.speeds.stallWarnRatio || 0.8, sr = m.ao.stallRatio || 0;
        if (sr > r0) { qCmd = Math.min(qCmd, -2.5 * (sr - r0)); if (this.pitchMode === 'att') this.thetaRef = Math.min(this.thetaRef, theta); }
        elevCmd = indiQ(qCmd);
        this.trimEl = moveToward(this.trimEl, clamp(elevCmd, -trimMax, trimMax), 2 * DEG * dt);
      } else {
        this.mode = 'direct';
        if (!pilot.pitchHeld && !noseUp) this.pitchMode = this.pitchMode === 'none' ? 'none' : this.pitchMode;
        // take over from the assist/AP without a bump: trim absorbs the elevator they were holding
        if (this.pitchMode !== 'none') { this.trimEl = clamp(ctl.elevator, -trimMax, trimMax); this.pitchMode = 'none'; }
        this.trimEl = clamp(this.trimEl + pilot.trim * 0.7 * DEG * dt, -trimMax, trimMax);
        elevCmd = this.trimEl + pil;
      }
    }
    // tail-strike protection on the ground (direct law, e.g. gamepad): cap the rotation attitude
    if ((wow || m.gear.anyContact) && c.maxRotPitch && !this.fbw && !this.rot) {
      const thPred = theta + Math.max(0, q) * 0.35;
      if (thPred > (c.maxRotPitch - 2) * DEG) elevCmd = Math.min(elevCmd, indiQ(Math.min(0, 2.0 * (c.maxRotPitch * DEG - thPred))));
    }
    elevCmd = clamp(elevCmd, -elevDown, elevUp);

    // ------------------------------------------------------------------ roll
    let ailCmd;
    if (this.fbw && inAir) {
      let pCmd;
      if (apOn) {
        pCmd = clamp(1.0 * (ap.phiCmd - phi), -6 * DEG, 6 * DEG);
        this.phiRef = phi;
      } else if (pilot.rollHeld || Math.abs(pilot.roll) > 0.05) {
        pCmd = pilot.roll * f.pMax * DEG;
        this.phiRef = phi; this.rollRelease = true;
      } else {
        if (this.rollRelease) { this.phiRef = phi + p * 0.15; this.rollRelease = false; }
        if (f.bankHold && Math.abs(this.phiRef) > f.bankHold * DEG) this.phiRef = moveToward(this.phiRef, Math.sign(this.phiRef) * f.bankHold * DEG, 5 * DEG * dt);
        pCmd = 2.5 * wrap180((this.phiRef - phi) / DEG) * DEG;
      }
      if (f.bankMax) {
        pCmd = Math.min(pCmd, 2 * (f.bankMax * DEG - phi));
        pCmd = Math.max(pCmd, 2 * (-f.bankMax * DEG - phi));
      }
      ailCmd = indiP(pCmd);
    } else if (!this.fbw && apOn) {
      ailCmd = indiP(clamp(1.0 * (ap.phiCmd - phi), -6 * DEG, 6 * DEG));
    } else if (!this.fbw && inAir && this.assist.bankHold && !pilot.rollHeld && Math.abs(pilot.roll) < 0.05) {
      // Keyboard-friendly bank hold: keeps the bank you released (wings level below 5 deg),
      // with limited aileron authority so it feels like a well-trimmed, stable aeroplane.
      if (this.rollRelease) { this.phiRef = Math.abs(phi) < 5 * DEG ? 0 : phi; this.rollRelease = false; }
      if (Math.abs(this.phiRef) > 45 * DEG) this.phiRef = Math.sign(this.phiRef) * 45 * DEG;
      if (Math.abs(phi) > 60 * DEG || theta < -20 * DEG) this.phiRef = 0;   // upset: wings level first
      const pCmd = clamp(1.2 * wrap180((this.phiRef - phi) / DEG) * DEG, -12 * DEG, 12 * DEG);
      const stalled = (m.ao.sepWing || 0) > 0.12;
      const lim = (stalled ? 0.12 : Math.abs(phi) > 50 * DEG ? 0.7 : 0.4) * ailMax;
      ailCmd = clamp(indiP(pCmd), this.rigAil - lim, this.rigAil + lim);
    } else {
      this.rollRelease = true;
      const auth = kbd && c.kbdRollVref ? clamp(c.kbdRollVref / Math.max(ias, 1), 0.55, 1) : 1;
      ailCmd = pilot.roll * ailMax * auth + (this.fbw ? 0 : this.rigAil * this.air);
      this.phiRef = phi;
      if (!this.fbw && !pilot.rollHeld && Math.abs(pilot.roll) < 0.05) this.rollRelease = true;
    }
    ailCmd = clamp(ailCmd, -ailMax, ailMax);

    // ------------------------------------------------------------------ yaw + nose-wheel steering
    const rudFull = c.rudderDeg * DEG;
    const rudMax = this.fbw ? rudFull * clamp((82 / Math.max(ias, 1)) ** 2, 0.13, 1) : rudFull;
    let rudCmd = 0, steerCmd = 0;
    const autoRud = this.fbw || this.assist.autoRudder;
    if (inAir) {
      this.psiRef = null;
      if (autoRud) {
        const rCmd = (G0 * Math.sin(phi) * Math.cos(theta)) / Vc;
        const betaCmd = pilot.yaw * (this.fbw ? 6 : 12) * DEG;
        const nu = 2.5 * (rCmd - r) + 4.0 * (m.beta - betaCmd) * Math.min(1, V / 30);
        rudCmd = this.ruF + (nu - this.rdF) / Br;
      } else rudCmd = pilot.yaw * rudMax + this.rigRud;
    } else {
      let u = clamp(pilot.yaw + (autoRud ? pilot.roll : 0), -1, 1);
      const steerMax = lerp(c.steerLowDeg, c.steerHighDeg, smoothstep(3, 25, st.gs)) * DEG;
      const g = this.cfg.gear && m.def.geometry.gear;
      const wb = Math.abs(g.nose.contact[2] - g.mainL.contact[2]);
      if (autoRud && Math.abs(u) < 0.02 && st.gs > 3) {
        if (this.psiRef === null) { this.psiRef = st.heading; this.steerI = 0; }
        const err = wrap180(this.psiRef - st.heading) * DEG;
        const rDes = clamp(1.2 * err, -5 * DEG, 5 * DEG);
        const Vg = Math.max(st.gs, 2);
        this.steerI = clamp((this.steerI || 0) + err * 0.8 * dt, -0.25, 0.25);
        const delta = Math.atan((rDes * wb) / Vg) + (3.0 * (rDes - r) * wb) / Vg;
        u = clamp(delta / steerMax + this.steerI, -0.7, 0.7);
        u += clamp(1.5 * (rDes - r) * (Vg / 30), -0.4, 0.4) * smoothstep(10, 30, Vg);
      } else if (Math.abs(u) >= 0.02) this.psiRef = null;
      steerCmd = u * steerMax;
      rudCmd = u * rudMax;
      this.phiRef = 0;
    }
    rudCmd = clamp(rudCmd, -rudMax, rudMax);

    // ------------------------------------------------------------------ brakes
    const pb = st.controls.parkingBrake ? 1 : 0;
    const b = Math.max(pilot.brakes, pb);
    const y = pb ? 0 : pilot.yaw;
    ctl.brakeL = b * clamp(1 - y, 0, 1);
    ctl.brakeR = b * clamp(1 + y, 0, 1);

    // ------------------------------------------------------------------ actuators
    const rate = c.surfaceRate * DEG * dt;
    ctl.elevator = moveToward(ctl.elevator, elevCmd, rate);
    ctl.aileron = moveToward(ctl.aileron, ailCmd, rate);
    ctl.rudder = moveToward(ctl.rudder, rudCmd, rate);
    ctl.steer = moveToward(ctl.steer, steerCmd, 60 * DEG * dt);
    ctl.stab = this.stab;
    ctl.lef = this.cfg.aero.lef ? Math.max(inAir ? clamp((st.aoa - 3) / 22, 0, 1) : 0, st.controls.flapsPos) : 0;
  }
}
