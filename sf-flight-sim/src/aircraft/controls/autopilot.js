// Simple autopilot: heading hold (bank-to-turn, gentle bank limit) + altitude hold
// (vertical-speed limited capture, pitch limits, speed protection). Outputs a bank-angle and
// flight-path command consumed by the FCS rate controllers (same INDI cores as the FBW).

import { DEG, RAD, G0, clamp, wrap180 } from '../fdm/util.js';

export class Autopilot {
  constructor(fcsCfg, speeds) {
    this.cfg = fcsCfg;
    this.speeds = speeds;
    this.on = false;
    this.altitude = 0;   // m MSL
    this.heading = 0;    // deg true
    this.phiCmd = 0;     // rad
    this.gammaCmd = 0;   // rad
  }

  engage(st) {
    this.on = true;
    this.altitude = Math.round(st.altitude / (100 * 0.3048)) * 100 * 0.3048;
    this.heading = Math.round(st.heading);
  }

  disengage() { this.on = false; }

  /** st = aircraft state (deg units per §9). */
  update(dt, st) {
    const c = this.cfg;
    const hdgErr = wrap180(this.heading - st.heading);
    const phiMax = (c.apBankMax || 25) * DEG;
    this.phiCmd = clamp(hdgErr * 1.6 * DEG, -phiMax, phiMax);
    const V = Math.max(st.tas, 20);
    const altErr = this.altitude - st.altitude;
    let vsCmd = clamp(altErr * 0.1, -c.apVsMax, c.apVsMax);
    // speed protection: never trade below 1.25 x stall speed for altitude
    const vmin = (st.controls.flapsPos > 0.5 ? this.speeds.vs0 : this.speeds.vs1) * 1.25;
    if (st.ias < vmin) vsCmd = Math.min(vsCmd, -((vmin - st.ias) / vmin) * 20);
    let g = Math.asin(clamp(vsCmd / V, -0.35, 0.35));
    const pmax = (c.apPitchMax || 15) * DEG, pmin = (c.apPitchMin || -10) * DEG;
    const aoa = st.aoa * DEG;
    g = clamp(g, pmin - aoa, pmax - aoa);
    this.gammaCmd = g;
  }
}
