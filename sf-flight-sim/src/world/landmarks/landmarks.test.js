import { describe, it, expect, beforeAll } from 'vitest';
import { Kit } from './kit.js';
import { ObstacleSet } from './obstacles.js';
import { LightPoints } from '../city/lightPoints.js';
import { buildGoldenGate, goldenGateFrame, ggRoadY, ggCableY } from './goldenGate.js';
import { buildBayBridge } from './bayBridge.js';
import { buildSutro, buildSalesforce } from './towers.js';
import { SUPPORTS } from './refData.js';
import { LL } from './path.js';
import { LANDMARK_EXCLUSIONS, nearLandmarkBridge } from './exclusions.js';

const flatWater = () => -30;
const flatLand = () => 100;

function build(fn, ground) {
  const obs = new ObstacleSet(60);
  const kit = new Kit();
  fn({ kit, obs, lights: new LightPoints(), ground, mats: {} });
  obs.finalize();
  return { obs, kit };
}

describe('obstacle primitives', () => {
  it('oriented boxes, capsules and cylinders', () => {
    const o = new ObstacleSet(10);
    o.box('b', 0, 5, 0, 10, 10, 2, Math.PI / 4);
    o.capsule('c', { x: 100, y: 0, z: 0 }, { x: 100, y: 50, z: 0 }, 1);
    o.vcyl('v', -100, 0, 5, 0, 30);
    o.finalize();
    expect(o.test(0, 5, 0, 0.1)?.name).toBe('b');
    expect(o.test(3, 5, -3, 0.1)?.name).toBe('b'); // along the rotated long axis (1, 0, -1)
    expect(o.test(3, 5, 3, 0.1)).toBeNull(); // across the thin axis
    expect(o.test(101.5, 25, 0, 0.6)?.name).toBe('c');
    expect(o.test(103, 25, 0, 0.6)).toBeNull();
    expect(o.test(-100, 31, 3, 1.5)?.name).toBe('v');
    expect(o.test(-100, 33, 3, 1.5)).toBeNull();
    expect(o.test(500, 5, 500, 10)).toBeNull();
  });
});

describe('Golden Gate Bridge', () => {
  let obs;
  let F;
  beforeAll(() => {
    ({ obs } = build(buildGoldenGate, flatWater));
    F = goldenGateFrame();
  });
  it('towers stand on the real piers ~1280 m apart', () => {
    expect(F.span).toBeGreaterThan(1270);
    expect(F.span).toBeLessThan(1290);
  });
  it('can be flown under at mid-span', () => {
    const p = F.P(640, 0, 40);
    expect(obs.test(p.x, p.y, p.z, 8)).toBeNull();
    const low = F.P(300, 5, 25);
    expect(obs.test(low.x, low.y, low.z, 8)).toBeNull();
  });
  it('the deck, towers and cables are solid', () => {
    const deck = F.P(640, 0, ggRoadY(640) - 2);
    expect(obs.test(deck.x, deck.y, deck.z, 2)?.name).toBe('Golden Gate Bridge');
    const under = F.P(640, 0, ggRoadY(640) - 7.6 - 3); // just below the truss, sphere touches it
    expect(obs.test(under.x, under.y, under.z, 4)).not.toBeNull();
    const leg = F.P(1280, 13.7, 150);
    expect(obs.test(leg.x, leg.y, leg.z, 1)).not.toBeNull();
    const cable = F.P(320, -13.7, ggCableY(320));
    expect(obs.test(cable.x, cable.y, cable.z, 0.5)).not.toBeNull();
    const top = F.P(0, -13.7, 226);
    expect(obs.test(top.x, top.y, top.z, 1)).not.toBeNull();
  });
  it('suspenders are individual (gaps between them) and the tower portals are open', () => {
    const between = F.P(15.24 * 20 + 7.6, 13.7, 100);
    expect(obs.test(between.x, between.y, between.z, 2)).toBeNull();
    const hang = F.P(15.24 * 20, 13.7, 100); // a suspender
    expect(obs.test(hang.x, hang.y, hang.z, 1)).not.toBeNull();
    const portal = F.P(0, 0, 88);
    expect(obs.test(portal.x, portal.y, portal.z, 4)).toBeNull();
  });
  it('is far from other places', () => {
    expect(obs.test(0, 50, 0, 10)).toBeNull();
  });
});

describe('Bay Bridge + towers', () => {
  it('west span: under-deck clearance, towers solid', () => {
    const { obs } = build(buildBayBridge, flatWater);
    const w6 = LL(...SUPPORTS.bbW6);
    const w5 = LL(...SUPPORTS.bbW5);
    const mid = { x: (w6.x + w5.x) / 2, z: (w6.z + w5.z) / 2 };
    expect(obs.test(mid.x, 30, mid.z, 8)).toBeNull();
    expect(obs.test(mid.x, 64, mid.z, 2)?.name).toBe('Bay Bridge');
    expect(obs.test(w5.x, 120, w5.z, 12)).not.toBeNull();
    const sas = LL(...SUPPORTS.bbSasTower);
    expect(obs.test(sas.x, 100, sas.z, 15)).not.toBeNull();
  });
  it('Sutro Tower legs and Salesforce Tower are solid', () => {
    const { obs } = build(buildSutro, flatLand);
    const c = LL(37.75524, -122.45285);
    expect(obs.test(c.x, 100 + 80, c.z, 4)).toBeNull(); // inside the tripod
    expect(obs.test(c.x, 100 + 400, c.z, 4)).toBeNull();
    let hit = false;
    for (let a = 0; a < Math.PI * 2 && !hit; a += 0.05) hit = !!obs.test(c.x + 9.5 * Math.cos(a), 100 + 200, c.z + 9.5 * Math.sin(a), 1.5);
    expect(hit).toBe(true);
    const sf = build(buildSalesforce, () => 5).obs;
    const p = LL(37.78978, -122.39693);
    expect(sf.test(p.x, 150, p.z, 2)?.name).toBe('Salesforce Tower');
    expect(sf.test(p.x, 350, p.z, 2)).toBeNull();
  });
});

describe('exclusions', () => {
  it('cover the modelled landmarks and bridge corridors', () => {
    const names = LANDMARK_EXCLUSIONS.map((e) => e.name);
    expect(names).toContain('Salesforce Tower');
    expect(names).toContain('Oracle Park');
    const gg = goldenGateFrame().P(640, 0, 0);
    expect(nearLandmarkBridge(gg.x, gg.z)).toBe(true);
    expect(nearLandmarkBridge(0, 0)).toBe(false);
  });
});
