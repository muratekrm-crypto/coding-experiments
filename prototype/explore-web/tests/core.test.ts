import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PathFollower, stepDrone, type DroneState } from "../src/core/drone";
import { FixedStepClock, SIM_DT } from "../src/core/fixedStep";
import {
  WGS84_A,
  WGS84_B,
  ecefToGeodetic,
  enuFromTo,
  geodeticToEcef,
  meridianRadius,
  stepGeodetic,
} from "../src/core/geodesy";
import { trtToUtcMs, utcToTrtParts } from "../src/core/time";
import { DEG_TO_RAD, KT_TO_MPS, NM_TO_M } from "../src/core/units";

const IST = { latRad: 41.0 * DEG_TO_RAD, lonRad: 29.0 * DEG_TO_RAD, hM: 150 };

describe("geodesy", () => {
  it("maps ellipsoid axes exactly", () => {
    expect(geodeticToEcef({ latRad: 0, lonRad: 0, hM: 0 }).x).toBeCloseTo(WGS84_A, 6);
    expect(geodeticToEcef({ latRad: Math.PI / 2, lonRad: 0, hM: 0 }).z).toBeCloseTo(WGS84_B, 6);
  });

  it("round-trips geodetic <-> ECEF to sub-millimetre", () => {
    for (const h of [-50, 0, 150, 12000]) {
      const g = { ...IST, hM: h };
      const back = ecefToGeodetic(geodeticToEcef(g));
      expect(Math.abs(back.latRad - g.latRad) * WGS84_A).toBeLessThan(1e-3);
      expect(Math.abs(back.lonRad - g.lonRad) * WGS84_A).toBeLessThan(1e-3);
      expect(Math.abs(back.hM - h)).toBeLessThan(1e-3);
    }
  });

  it("ENU of a point straight up is (0,0,dh)", () => {
    const d = enuFromTo(IST, { ...IST, hM: IST.hM + 100 });
    expect(d.x).toBeCloseTo(0, 6);
    expect(d.y).toBeCloseTo(0, 6);
    expect(d.z).toBeCloseTo(100, 6);
  });

  it("stepGeodetic agrees with ENU displacement over a short step", () => {
    const next = stepGeodetic(IST, 30, 40, 5, 1);
    const d = enuFromTo(IST, next);
    expect(d.x).toBeCloseTo(30, 2);
    expect(d.y).toBeCloseTo(40, 2);
    expect(d.z).toBeCloseTo(5, 2);
  });

  it("one nautical mile north is about one arc-minute of latitude", () => {
    const m = meridianRadius(IST.latRad) + IST.hM;
    const next = stepGeodetic(IST, 0, NM_TO_M, 0, 1);
    expect((next.latRad - IST.latRad) * m).toBeCloseTo(NM_TO_M, 6);
    expect(((next.latRad - IST.latRad) / DEG_TO_RAD) * 60).toBeCloseTo(1, 2);
  });
});

describe("fixed-step simulation", () => {
  const input = { forward: 1, right: 0.2, up: 0, yawRate: 0.1, pitchRate: 0, speedMps: 250 * KT_TO_MPS };
  const start: DroneState = { ...IST, headingRad: 0.3, pitchRad: 0 };

  function run(frameTimes: number[]): DroneState {
    const clock = new FixedStepClock();
    let s = start;
    for (const ft of frameTimes) clock.advance(ft, (dt) => (s = stepDrone(s, input, dt)));
    return s;
  }

  it("is independent of frame rate (bit-identical state)", () => {
    // 2 s of sim time at 60 fps vs 30 fps, using frame times that are exact multiples of dt.
    const a = run(Array(120).fill(2 * SIM_DT));
    const b = run(Array(60).fill(4 * SIM_DT));
    expect(a).toEqual(b);
  });

  it("covers speed * time over the ground", () => {
    const clock = new FixedStepClock();
    let s: DroneState = { ...IST, headingRad: 0, pitchRad: 0 };
    const straight = { ...input, right: 0, yawRate: 0 };
    for (let i = 0; i < 600; i++) clock.advance(SIM_DT, (dt) => (s = stepDrone(s, straight, dt)));
    const d = enuFromTo(IST, s);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(250 * KT_TO_MPS * 5, 0);
  });

  it("PathFollower reaches the final waypoint", () => {
    const wps = [IST, stepGeodetic(IST, 0, 2000, 0, 1), stepGeodetic(IST, 1500, 3000, 0, 1)];
    const f = new PathFollower(wps, 100);
    let s = f.start(200);
    for (let i = 0; i < 120 * 120 && !f.done; i++) s = f.step(s, SIM_DT);
    expect(f.done).toBe(true);
    const d = enuFromTo(s, { ...wps[2]!, hM: s.hM });
    expect(Math.hypot(d.x, d.y)).toBeLessThan(5);
    expect(s.hM).toBeCloseTo(200, 9);
  });
});

describe("Türkiye Time", () => {
  it("is UTC+3 with no DST in both winter and summer", () => {
    expect(utcToTrtParts(Date.parse("2026-01-15T21:30:00Z"))).toEqual({ date: "2026-01-16", time: "00:30" });
    expect(utcToTrtParts(Date.parse("2026-07-15T09:00:00Z"))).toEqual({ date: "2026-07-15", time: "12:00" });
    expect(trtToUtcMs("2026-07-15", 12 * 60)).toBe(Date.parse("2026-07-15T09:00:00Z"));
  });
});

describe("portability", () => {
  it("src/core imports nothing outside src/core", () => {
    const dir = new URL("../src/core/", import.meta.url);
    for (const f of readdirSync(dir)) {
      const src = readFileSync(new URL(f, dir), "utf8");
      for (const m of src.matchAll(/from\s+"([^"]+)"/g)) expect(m[1]).toMatch(/^\.\//);
      expect(src).not.toMatch(/\b(document|window)\./);
    }
  });
});
