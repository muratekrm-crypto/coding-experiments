// Pure helpers: label placement, HUD layout, formatting, crash reasons, help groups, FPV math.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { placeLabels, overlaps } from './labels.js';
import { computeHudLayout, hudCoverage, layoutRects, touchControlsLayout, STRIP_MIN_SCALE, boxHits, nudgeOut } from './hud-layout.js';
import { fmtClock, fmtTimer, fmtHeading, fmtVs, fmtAlt, fmtSpeed, sunTimes, angleDiff, toSpeed, toAlt, group, signedVs } from './format.js';
import { AIRCRAFT } from '../flight/aircraft-configs.js';
import { localizeCrashReason } from './crash-reasons.js';
import { helpGroups, keyLabel, FALLBACK_FLIGHT_BINDINGS } from './screens.js';
import { createI18n } from './i18n.js';
import { worldToBody, fpvAngles, trackOf, createHudData, stallSpeedKt } from './hud-data.js';
import { stickCurve } from './touch.js';
import { toastPriority, evictionIndex, fitToasts } from './toasts.js';
import { fogKey, cloudKey, todKey } from './menu.js';
import { KT, FT } from '../core/geo.js';

describe('collision-aware map labels', () => {
  it('never overlaps placed labels, reserved boxes or the map edge', () => {
    const items = [];
    for (let i = 0; i < 60; i++) items.push({ id: i, x: 40 + ((i * 37) % 220), y: 30 + ((i * 53) % 200), w: 50 + (i % 4) * 10, h: 14, priority: i % 7 });
    const reserved = [{ x: 120, y: 110, w: 30, h: 30 }];
    const placed = placeLabels(items, { width: 300, height: 260, reserved, pad: 2 });
    expect(placed.length).toBeGreaterThan(10);
    for (let a = 0; a < placed.length; a++) {
      const p = placed[a];
      expect(p.x >= 1 && p.y >= 1 && p.x + p.w <= 299 && p.y + p.h <= 259).toBe(true);
      expect(overlaps(p, reserved[0], 2)).toBe(false);
      for (let b = a + 1; b < placed.length; b++) expect(overlaps(p, placed[b], 2), `${p.id} vs ${placed[b].id}`).toBe(false);
    }
  });

  it('higher priority labels win; dropped labels are the less important ones', () => {
    const items = [
      { id: 'low', x: 100, y: 100, w: 80, h: 14, priority: 1 },
      { id: 'high', x: 102, y: 100, w: 80, h: 14, priority: 9 },
    ];
    const placed = placeLabels(items, { width: 140, height: 200, avoidAnchors: false });
    expect(placed[0].id).toBe('high');
  });

  it('keeps the previous side when possible (no jitter while scrolling)', () => {
    const it0 = { id: 'a', x: 100, y: 100, w: 40, h: 14, prefer: 1 };
    const p = placeLabels([it0], { width: 300, height: 300 });
    expect(p[0].side).toBe(1);
    expect(p[0].x + p[0].w).toBeLessThanOrEqual(100);
  });

  it('labels never cover other items’ anchor dots', () => {
    const items = [
      { id: 'a', x: 100, y: 100, w: 60, h: 14, priority: 5 },
      { id: 'b', x: 120, y: 100, w: 60, h: 14, priority: 1, r: 3 },
    ];
    const placed = placeLabels(items, { width: 400, height: 400 });
    const a = placed.find((p) => p.id === 'a');
    expect(overlaps(a, { x: 117, y: 97, w: 6, h: 6 })).toBe(false);
  });
});

describe('HUD layout', () => {
  const desktop = [
    [960, 540],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ];
  it('desktop chase view: PFD + engine + small map cover <= 18 % of the screen', () => {
    for (const [W, H] of desktop) {
      const L = computeHudLayout({ width: W, height: H });
      expect(L.mode).toBe('full');
      const cov = hudCoverage(L, W, H) + (L.map.w * L.map.h) / (W * H);
      expect(cov, `${W}x${H}`).toBeLessThanOrEqual(0.18);
      // inside the screen, panels don't overlap each other
      for (const r of [L.pfd, L.engine, L.map]) {
        expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H, `${W}x${H}`).toBe(true);
      }
      expect(overlapsRect(L.pfd, L.engine) || overlapsRect(L.pfd, L.map)).toBe(false);
    }
  });

  it('cockpit view keeps the lower screen (3D instrument panel) uncovered', () => {
    for (const [W, H] of [...desktop, [800, 600], [390, 844], [844, 390]]) {
      const L = computeHudLayout({ width: W, height: H, cockpit: true });
      expect(L.engine).toBeNull();
      for (const r of [L.pfd, L.strip, L.map].filter(Boolean)) expect(r.y + r.h, `${W}x${H}`).toBeLessThanOrEqual(H * 0.52);
      if (W <= 960) {
        expect(L.mode).toBe('strip');
        expect(L.strip.w).toBeLessThanOrEqual(W);
      } else expect(L.mode).toBe('corner');
      expect(L.warn.y).toBeLessThan(H * 0.5);
    }
  });

  it('phones: PFD at the top, inside the screen, below the safe-area inset', () => {
    for (const [W, H] of [
      [360, 640],
      [390, 844],
      [844, 390],
      [412, 915],
    ]) {
      const L = computeHudLayout({ width: W, height: H, touch: true, safeTop: 20 });
      expect(L.mode).toBe('top');
      expect(L.pfd.y).toBeGreaterThanOrEqual(20);
      expect(L.pfd.x).toBeGreaterThanOrEqual(0);
      expect(L.pfd.x + L.pfd.w).toBeLessThanOrEqual(W);
      expect(L.pfd.y + L.pfd.h).toBeLessThan(H * 0.48);
      expect(L.map.x + L.map.w).toBeLessThanOrEqual(W);
    }
  });

  // QA: on phones the touch buttons, FPS counter and small map covered the approach pill, the
  // warnings, the mission display and the toasts (portrait and cockpit view).
  const phones = [
    [360, 740],
    [390, 844],
    [412, 915],
    [360, 640],
    [844, 390],
    [740, 360],
    [667, 375],
    [768, 1024],
    [1024, 768],
  ];
  for (const cockpit of [false, true]) {
    it(`touch ${cockpit ? 'cockpit' : 'chase'} view: no HUD element overlaps another, all on screen`, () => {
      for (const [W, H] of phones) {
        const L = computeHudLayout({ width: W, height: H, cockpit, touch: true });
        const R = layoutRects(L);
        const names = R.map((r) => r.name);
        for (const n of ['map', 'fps', 'btnPause', 'btnMap', 'warn', 'mission', 'stick', 'throttle', 'brake']) expect(names, `${W}x${H} ${n}`).toContain(n);
        if (L.mode === 'top') expect(names).toContain('pill');
        const hits = [];
        for (let i = 0; i < R.length; i++) {
          const a = R[i];
          if (a.x < 0 || a.y < 0 || a.x + a.w > W || a.y + a.h > H) hits.push(`${a.name} off-screen`);
          for (let j = i + 1; j < R.length; j++) if (overlapsRect(a, R[j])) hits.push(`${a.name}×${R[j].name}`);
        }
        expect(hits, `${W}x${H}`).toEqual([]);
        // the band's reserved rows hold three typical annunciators (PULL UP + STALL + GEAR) side by
        // side or wrapped — QA: at ≤ 375 px only one or two of three active warnings were drawn
        expect(L.warn.max, `${W}x${H}`).toBeGreaterThanOrEqual(3);
        expect(L.warn.perRow * (L.warn.annW + 6) - 6, `${W}x${H}`).toBeLessThanOrEqual(L.warn.maxW);
        // the stack sits under the reserved rows
        if (L.stackUnderWarn) expect(L.stack.y, `${W}x${H}`).toBeGreaterThanOrEqual(L.warn.y + L.warn.rows * 30 + (L.warn.rows - 1) * 6);
        if (cockpit) {
          for (const r of [L.pfd, L.strip, L.map].filter(Boolean)) expect(r.y + r.h, `${W}x${H}`).toBeLessThanOrEqual(H * 0.52);
        }
        // the cockpit data strip stays readable (labels >= 8 CSS px)
        if (L.strip) expect(L.strip.scale).toBeGreaterThanOrEqual(STRIP_MIN_SCALE);
      }
    });
  }

  it('the mission pill is checked as wide as its whole slot (its CSS max-width), not a guessed 240 px', () => {
    // QA: 276–293 px of compact pill content overflowed a 228–265 px slot beside the small map
    for (const [W, H, cockpit] of [
      [360, 640, false],
      [375, 667, false],
      [360, 640, true],
      [360, 740, true],
      [390, 844, true],
    ]) {
      const L = computeHudLayout({ width: W, height: H, cockpit, touch: true });
      const m = layoutRects(L).find((r) => r.name === 'mission');
      expect(m.w, `${W}x${H}`).toBe(L.stack.maxW);
      expect(m.x, `${W}x${H}`).toBeGreaterThanOrEqual(0);
      expect(m.x + m.w, `${W}x${H}`).toBeLessThanOrEqual(W);
      // a narrow slot (beside the map) still holds the shortest pill: icon + '28L' + timer + '4.8 NM'
      expect(L.stack.maxW, `${W}x${H}`).toBeGreaterThanOrEqual(215);
    }
    expect(layoutRects(computeHudLayout({ width: 1280, height: 720 }), { missionPillW: 300 }).find((r) => r.name === 'mission').w).toBe(300);
  });

  it('narrow desktop windows: the stack column stays clear of the FPS counter', () => {
    for (const W of [600, 640, 700, 800, 960, 1280]) {
      const L = computeHudLayout({ width: W, height: 600 });
      expect(L.mode).toBe('full');
      const st = { x: L.stack.x - L.stack.maxW / 2, y: L.stack.y, w: L.stack.maxW, h: 40 };
      expect(overlapsRect(st, L.fps), `${W}`).toBe(false);
    }
  });

  it('annunciator rows: one when three fit side by side, else two', async () => {
    const { annunciatorsFor, annunciatorRows, annWidthFor } = await import('./hud-layout.js');
    expect(annWidthFor(360)).toBe(104);
    expect(annWidthFor(1280)).toBe(120);
    expect(annunciatorsFor(344, 104)).toBe(3); // 360 px chase: full width
    expect(annunciatorsFor(240, 104)).toBe(2); // 360 px cockpit: beside the map
    expect(annunciatorsFor(60, 104)).toBe(1);
    expect(annunciatorRows(3)).toBe(1);
    expect(annunciatorRows(2)).toBe(2);
  });

  it('portrait phones: two-row cockpit strip, pause/map in a top bar, map clear of the controls', () => {
    const L = computeHudLayout({ width: 390, height: 844, cockpit: true, touch: true });
    expect(L.strip.rows).toBe(2);
    expect(L.buttons.pause.y + L.buttons.pause.h).toBeLessThanOrEqual(L.strip.y);
    const C = computeHudLayout({ width: 390, height: 844, touch: true });
    expect(C.buttons.pause.y + C.buttons.pause.h).toBeLessThanOrEqual(C.pfd.y);
    expect(C.map.y + C.map.h).toBeLessThanOrEqual(touchControlsLayout(390, 844).stick.y - 8);
    expect(C.stack.toastsWithPill).toBe(3);
    // landscape: one row, buttons beside the strip
    const W = computeHudLayout({ width: 844, height: 390, cockpit: true, touch: true });
    expect(W.strip.rows).toBe(1);
    expect(W.buttons.pause.x).toBeGreaterThan(W.strip.x + W.strip.w);
  });
});

describe('mission marker keeps clear of the HUD', () => {
  const R = 20;
  const inside = (p, rects) => rects.some((r) => p.x + R > r.x && p.x - R < r.x + r.w && p.y + R > r.y && p.y - R < r.y + r.h);
  it('boxHits', () => {
    const rects = [{ x: 10, y: 10, w: 20, h: 20 }, { x: 100, y: 0, w: 5, h: 5 }];
    expect(boxHits(25, 25, 10, 10, rects)).toBe(true);
    expect(boxHits(31, 31, 10, 10, rects)).toBe(false);
    expect(boxHits(25, 25, 10, 10, rects, 0)).toBe(false); // only the first n rects count
    expect(boxHits(25, 25, 10, 10, null, 0)).toBe(false);
  });
  it('an arrow pointing down on a desktop moves above the PFD (it used to hide under it)', () => {
    const L = computeHudLayout({ width: 1280, height: 720 });
    const rects = [L.pfd, L.engine, L.map];
    const p = nudgeOut({ x: 640, y: 720 * 0.84 }, R, rects, rects.length, 1280, 720);
    expect(p.y + R).toBeLessThanOrEqual(L.pfd.y);
    expect(inside(p, rects)).toBe(false);
  });
  for (const [W, H, cockpit] of [
    [390, 844, false],
    [390, 844, true],
    [360, 740, false],
    [844, 390, false],
    [844, 390, true],
  ]) {
    it(`touch ${W}x${H}${cockpit ? ' cockpit' : ''}: up / down / side arrows end clear of every HUD box`, () => {
      const L = computeHudLayout({ width: W, height: H, cockpit, touch: true });
      const rects = layoutRects(L);
      for (const ang of [-90, 90, 0, 180, -45, -135, 45, 135]) {
        const a = (ang * Math.PI) / 180;
        const p = nudgeOut({ x: W / 2 + Math.cos(a) * W * 0.38, y: H / 2 + Math.sin(a) * H * 0.34 }, R, rects, rects.length, W, H);
        expect(p.x - R, `${ang}°`).toBeGreaterThanOrEqual(0);
        expect(p.x + R, `${ang}°`).toBeLessThanOrEqual(W);
        expect(p.y - R, `${ang}°`).toBeGreaterThanOrEqual(0);
        expect(p.y + R, `${ang}°`).toBeLessThanOrEqual(H);
        expect(inside(p, rects), `${ang}° → ${Math.round(p.x)},${Math.round(p.y)}`).toBe(false);
      }
    });
  }
});

function overlapsRect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

describe('units & formatting', () => {
  it('converts SI to aviation and metric units', () => {
    expect(toSpeed(100 * KT, 'imperial')).toBeCloseTo(100, 6);
    expect(toSpeed(100, 'metric')).toBeCloseTo(360, 6);
    expect(toAlt(1000 * FT, 'imperial')).toBeCloseTo(1000, 6);
    expect(fmtSpeed(100 * KT, 'imperial')).toBe('100 kt');
    expect(fmtAlt(3048, 'imperial')).toBe('10,000 ft');
    expect(fmtAlt(512.4, 'metric')).toBe('512 m');
    expect(fmtVs(-5.08, 'imperial')).toBe('−1000 fpm');
    expect(fmtVs(2.5, 'metric')).toBe('+2.5 m/s');
    // round first: a value that rounds to zero carries no sign (QA: '+0 fpm')
    expect(fmtVs(0.02, 'imperial')).toBe('0 fpm');
    expect(fmtVs(-0.02, 'imperial')).toBe('0 fpm');
    expect(fmtVs(-0.04, 'metric')).toBe('0.0 m/s');
    expect(signedVs(3.6, 'imperial')).toBe('+710');
    expect(signedVs(-0.02, 'imperial')).toBe('0'); // −3.9 fpm
    expect(signedVs(-0.03, 'imperial')).toBe('−10'); // −5.9 fpm
    expect(group(-1234)).toBe('−1,234');
  });
  it('clock, timer and heading strings', () => {
    expect(fmtClock(16.5)).toBe('16:30');
    expect(fmtClock(23.999)).toBe('00:00');
    expect(fmtClock(-1)).toBe('23:00');
    expect(fmtTimer(65.34)).toBe('1:05.3');
    expect(fmtTimer(42, false)).toBe('0:42');
    expect(fmtHeading(0)).toBe('360');
    expect(fmtHeading(7.4)).toBe('007');
    expect(fmtHeading(-90)).toBe('270');
    expect(angleDiff(350, 10)).toBe(-20);
    expect(angleDiff(10, 350)).toBe(20);
  });
  it('late-September San Francisco sunrise ≈ 07:00, sunset ≈ 19:05 PDT', () => {
    const s = sunTimes();
    expect(s.sunrise).toBeGreaterThan(6.75);
    expect(s.sunrise).toBeLessThan(7.25);
    expect(s.sunset).toBeGreaterThan(18.85);
    expect(s.sunset).toBeLessThan(19.35);
  });
  it('slider labels: fog default 0.35 is "fog on the coast"', () => {
    expect(fogKey(0)).toBe('fog.0');
    expect(fogKey(0.35)).toBe('fog.1');
    expect(fogKey(0.6)).toBe('fog.2');
    expect(fogKey(0.9)).toBe('fog.3');
    expect(cloudKey(0.35)).toBe('clouds.2');
    expect(todKey(12.5)).toBe('tod.noon');
    expect(todKey(18.6)).toBe('tod.golden');
    expect(todKey(23)).toBe('tod.night');
    expect(todKey(7)).toBe('tod.dawn');
  });
});

describe('crash reasons (localized)', () => {
  const settings = { lang: 'tr' };
  const { t } = createI18n(settings);
  const lms = [{ id: 'salesforce', name: { tr: 'Salesforce Kulesi', en: 'Salesforce Tower' } }];
  it('Turkish', () => {
    settings.lang = 'tr';
    expect(localizeCrashReason('Collided with Salesforce Tower', t, 'tr', lms).text).toBe('Salesforce Kulesi ile çarpıştınız');
    expect(localizeCrashReason('Collided with Transamerica Pyramid', t, 'tr', lms).text).toBe('Transamerica Pyramid ile çarpıştınız');
    expect(localizeCrashReason('Ditched in the Bay', t, 'tr').text).toBe("Körfez'e düştünüz");
    expect(localizeCrashReason('Ditched in the Pacific', t, 'tr').text).toBe("Pasifik'e düştünüz");
    expect(localizeCrashReason('Hard landing', t, 'tr').kind).toBe('hardLanding');
    expect(localizeCrashReason('Collided with building', t, 'tr').text).toBe('Bir binaya çarptınız');
    expect(localizeCrashReason('Collided with an obstacle', t, 'tr').text).toBe('Bir engel ile çarpıştınız');
    expect(localizeCrashReason('Crashed on the airfield', t, 'tr').text).toBe('Havalimanında yere çakıldınız');
    expect(localizeCrashReason('Crashed into terrain', t, 'tr').text).toBe('Araziye çarptınız');
    expect(localizeCrashReason('Collided with a ship', t, 'tr').text).toBe('Bir gemi ile çarpıştınız');
    expect(localizeCrashReason('Wingtip struck the ground', t, 'tr').kind).toBe('hardLanding');
    expect(localizeCrashReason('Collided with terrain', t, 'tr').kind).toBe('terrain');
    expect(localizeCrashReason(null, t, 'tr').text).toBe(t('crash.generic'));
  });
  it('Turkish: the real airport / landmark / traffic obstacle labels get Turkish nouns', () => {
    settings.lang = 'tr';
    // labels the obstacle providers report (airports/airfield.js, landmarks, ambient traffic + boats)
    const cases = {
      'Approach light pier': 'Bir yaklaşma ışığı platformu ile çarpıştınız',
      'Parked airliner': 'Park hâlindeki bir yolcu uçağı ile çarpıştınız',
      'SFO control tower': 'SFO kontrol kulesi ile çarpıştınız',
      'Jet bridge': 'Bir yolcu köprüsü ile çarpıştınız',
      'Apron light mast': 'Bir apron aydınlatma direği ile çarpıştınız',
      Windsock: 'Bir rüzgâr tulumu ile çarpıştınız',
      'Port of Oakland crane': 'Bir Oakland Limanı vinci ile çarpıştınız',
      'SFO International Terminal': 'SFO Uluslararası Terminali ile çarpıştınız',
      'SFO International Terminal, Boarding Area G': 'SFO Uluslararası Terminali, G Biniş Alanı ile çarpıştınız',
      'a ferry': 'Bir feribot ile çarpıştınız',
      traffic: 'Bir trafik uçağı ile çarpıştınız',
      'Bay Heli Tours helicopter N91HT': 'Bay Heli Tours helikopteri N91HT ile çarpıştınız',
      crane: 'Bir vinç ile çarpıştınız',
      Alcatraz: 'Alcatraz Adası ile çarpıştınız',
    };
    for (const [label, tr] of Object.entries(cases)) expect(localizeCrashReason(`Collided with ${label}`, t, 'tr').text).toBe(tr);
    // case-insensitive, and landmark names win over the noun table
    expect(localizeCrashReason('Collided with APPROACH LIGHT PIER', t, 'tr').text).toBe('Bir yaklaşma ışığı platformu ile çarpıştınız');
    const gg = [{ id: 'golden-gate', name: { tr: 'Golden Gate Köprüsü', en: 'Golden Gate Bridge' } }];
    expect(localizeCrashReason('Collided with golden gate bridge', t, 'tr', gg).text).toBe('Golden Gate Köprüsü ile çarpıştınız');
    // English keeps the label as-is
    settings.lang = 'en';
    expect(localizeCrashReason('Collided with Approach light pier', t, 'en').text).toBe('Collided with Approach light pier');
  });
  it('English', () => {
    settings.lang = 'en';
    expect(localizeCrashReason('Collided with Salesforce Tower', t, 'en', lms).text).toBe('Collided with Salesforce Tower');
    expect(localizeCrashReason('Ditched in the Bay.', t, 'en').text).toBe('Ditched in the Bay');
    expect(localizeCrashReason('Hard landing', t, 'en').text).toMatch(/^Hard landing/);
    expect(localizeCrashReason('Something odd happened', t, 'en').text).toBe('Something odd happened');
    expect(localizeCrashReason('Crashed on the airfield', t, 'en').text).toBe('Crashed on the airfield');
    expect(localizeCrashReason('Collided with an obstacle', t, 'en').text).toBe('Collided with an obstacle');
  });
});

describe('help screen bindings', () => {
  const settings = { lang: 'en' };
  const { t, loc } = createI18n(settings);
  it('falls back to the contract bindings and appends UI / camera keys', () => {
    const groups = helpGroups([], t, loc, 'en');
    const titles = groups.map((g) => g.title);
    expect(titles).toEqual(['Flight controls', 'Engine & systems', 'Camera', 'Interface']);
    const all = groups.flatMap((g) => g.rows);
    expect(all.length).toBe(FALLBACK_FLIGHT_BINDINGS.length + 10);
    expect(all.find((r) => r.label === 'HUD on / off').keys).toEqual(['H']);
  });
  it('uses ctx.input.bindings labels {tr,en} and groups', () => {
    const b = [
      { keys: ['KeyW', 'ArrowUp'], label: { tr: 'Burun', en: 'Nose' }, group: 'flight' },
      { keys: ['KeyC'], label: { tr: 'Kamera', en: 'Camera' }, group: 'camera' },
      { keys: ['KeyK'], label: { tr: 'Özel', en: 'Custom' }, group: 'weird' },
    ];
    const groups = helpGroups(b, t, loc, 'en');
    const cam = groups.find((g) => g.title === 'Camera');
    // KeyC is listed by the input -> the UI extra for C is not duplicated
    expect(cam.rows.filter((r) => r.keys.includes('C')).length).toBe(1);
    expect(groups.find((g) => g.title === 'Weird').rows[0].label).toBe('Custom');
  });
  it('key labels', () => {
    expect(keyLabel('Shift+KeyR')).toBe('Shift + R');
    expect(keyLabel('ArrowUp')).toBe('↑');
    expect(keyLabel('BracketRight')).toBe(']');
    expect(keyLabel('Space', 'tr')).toBe('Boşluk');
    expect(keyLabel('Digit3')).toBe('3');
  });
});

describe('HUD data', () => {
  it('worldToBody matches THREE (inverse quaternion)', () => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, -1.2, 0.4, 'YXZ'));
    const v = new THREE.Vector3(12, -3, 40);
    const ref = v.clone().applyQuaternion(q.clone().invert());
    const out = worldToBody(q, v.x, v.y, v.z, {});
    expect(out.x).toBeCloseTo(ref.x, 6);
    expect(out.y).toBeCloseTo(ref.y, 6);
    expect(out.z).toBeCloseTo(ref.z, 6);
  });
  it('FPV: climbing at 5° with the nose 8° up sits 3° below the nose', () => {
    const hdg = 300;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((8 * Math.PI) / 180, (-hdg * Math.PI) / 180, 0, 'YXZ'));
    const g = (5 * Math.PI) / 180;
    const h = (hdg * Math.PI) / 180;
    const vel = { x: Math.sin(h) * Math.cos(g) * 60, y: Math.sin(g) * 60, z: -Math.cos(h) * Math.cos(g) * 60 };
    const f = fpvAngles(q, vel, {});
    expect(f.y).toBeCloseTo(-3, 1);
    expect(f.x).toBeCloseTo(0, 3);
    expect(trackOf(vel.x, vel.z)).toBeCloseTo(300, 5);
    expect(trackOf(0.1, 0.1)).toBeNull();
  });
  it('builds the HUD record from a flight state without allocating a new object', () => {
    const hd = createHudData();
    const s = { position: new THREE.Vector3(0, 300, 0), velocity: new THREE.Vector3(0, 0, -60), quaternion: new THREE.Quaternion(), ias: 60, altitudeMSL: 300, altitudeAGL: 298, heading: 0, flaps: 0.5, flapsDetent: 2, gearPosition: 1 };
    const cfg = { gearHeight: 2, flapDetents: [0, 10, 20, 30], vSpeeds: { vne: 163 }, retractableGear: false, engine: 'piston' };
    const d1 = hd.update(s, cfg, 'imperial', 1 / 60);
    s.ias = 61;
    const d2 = hd.update(s, cfg, 'imperial', 1 / 60);
    expect(d1).toBe(d2);
    expect(d2.flapsAngle).toBe(20);
    expect(d2.groundElev).toBeCloseTo(0, 6);
    expect(d2.fpvValid).toBe(true);
    expect(d2.iasTrend).toBeGreaterThan(0);
    expect(d2.gearDown).toBe(true); // fixed gear
  });
  it("low-speed band follows the flight model's per-detent stall speeds (737 amber band below Vref)", () => {
    const b737 = AIRCRAFT.b737;
    expect(b737.stallSpeeds?.length).toBe(b737.flapDetents.length);
    // flaps 30 on a stabilised approach: amber top (1.15 Vs) below Vref
    expect(stallSpeedKt(b737, 30, 0.75) * 1.15).toBeLessThan(b737.vSpeeds.vref);
    expect(stallSpeedKt(b737, 30, 0.75)).toBeCloseTo(b737.stallSpeeds[4], 6);
    expect(stallSpeedKt(b737, 15, 0.375)).toBeCloseTo(b737.stallSpeeds[3], 6);
    // flaps in transit: interpolated between the adjacent detents
    const mid = stallSpeedKt(b737, 22.5, 0.56);
    expect(mid).toBeLessThan(b737.stallSpeeds[3]);
    expect(mid).toBeGreaterThan(b737.stallSpeeds[4]);
    expect(stallSpeedKt(b737, 0, 0)).toBeCloseTo(b737.stallSpeeds[0], 6);
    // without a table: linear blend of the vSpeeds
    expect(stallSpeedKt({ vSpeeds: { stall: 40, stallClean: 48 } }, 15, 0.5)).toBeCloseTo(44, 6);
    expect(stallSpeedKt({}, 0, 0)).toBe(0);
    // the HUD record carries it
    const hd = createHudData();
    const s = { position: new THREE.Vector3(0, 300, 0), velocity: new THREE.Vector3(0, -3.9, -74), quaternion: new THREE.Quaternion(), ias: 74, flapsAngle: 30, flapsDetent: 4, flaps: 0.75, gearPosition: 1 };
    const d = hd.update(s, b737, 'imperial', 1 / 60);
    expect(d.vStallKt * 1.15).toBeLessThan(b737.vSpeeds.vref);
  });
});

describe('toast stack policy', () => {
  it('priorities: stall > mission instruction > ring / touchdown / warnings > routine', () => {
    expect(toastPriority('stall', 'bad')).toBe(3);
    expect(toastPriority('mission', 'accent')).toBe(2);
    expect(toastPriority('mission', 'warn')).toBe(2); // go-around stays a mission instruction
    expect(toastPriority('ring', 'good')).toBe(1);
    expect(toastPriority('touchdown', '')).toBe(1);
    expect(toastPriority(undefined, 'warn')).toBe(1);
    for (const k of ['gear', 'flaps', 'time', 'hud', 'map', undefined]) expect(toastPriority(k, ''), String(k)).toBe(0);
  });

  it('the oldest of the least important toasts makes way', () => {
    expect(evictionIndex([])).toBe(-1);
    expect(evictionIndex([{ prio: 2 }, { prio: 0 }, { prio: 0 }])).toBe(1);
    expect(evictionIndex([{ prio: 2 }, { prio: 1 }, { prio: 3 }])).toBe(1);
    expect(evictionIndex([{ prio: 0 }, { prio: 2 }])).toBe(0);
  });

  it('QA: a landing mission start toast survives flaps + gear pressed a second later (two-row phone column)', () => {
    const mission = { prio: toastPriority('mission', 'accent'), h: 31 };
    const flaps = { prio: toastPriority('flaps', ''), h: 31 };
    const gear = { prio: toastPriority('gear', ''), h: 31 };
    // two rows: the flap toast (older routine one) goes, the instruction stays
    expect(fitToasts([mission, flaps, gear], 2)).toEqual([0, 2]);
    // a two-line instruction in a 78 px column (360x640 chase beside the map) leaves no room for more
    expect(fitToasts([{ ...mission, h: 49 }, flaps], 2, 78)).toEqual([0]);
    // a stall outranks the instruction
    expect(fitToasts([{ ...mission, h: 49 }, { prio: toastPriority('stall', 'bad'), h: 49 }], 2, 78)).toEqual([1]);
    // plenty of room: everything stays; the height cap never removes the last toast
    expect(fitToasts([mission, flaps, gear], 3, 200)).toEqual([0, 1, 2]);
    expect(fitToasts([{ prio: 0, h: 80 }], 3, 40)).toEqual([0]);
  });

  it('the layout gives the toast column a height that matches its rows', () => {
    for (const [W, H, cockpit, touch] of [
      [360, 640, false, true],
      [360, 640, true, true],
      [390, 844, false, true],
      [844, 390, false, true],
      [960, 540, false, false],
      [1280, 720, true, false],
    ]) {
      const st = computeHudLayout({ width: W, height: H, cockpit, touch }).stack;
      expect(st.toastSpace - st.toastSpaceWithPill, `${W}x${H}`).toBe(50);
      expect(st.toastSpaceWithPill, `${W}x${H}`).toBeGreaterThanOrEqual(30);
      // the rows the layout promises are (single-line, 30 px + 6 px gap) inside that height
      expect(st.toastsWithPill * 36 - 6, `${W}x${H}`).toBeLessThanOrEqual(st.toastSpaceWithPill + 6);
    }
  });
});

describe('touch stick curve', () => {
  it('dead zone, sign and full deflection', () => {
    expect(stickCurve(0.03)).toBe(0);
    expect(stickCurve(1)).toBeCloseTo(1, 6);
    expect(stickCurve(-1)).toBeCloseTo(-1, 6);
    expect(stickCurve(0.5)).toBeGreaterThan(0);
    expect(stickCurve(0.5)).toBeLessThan(0.5); // expo: finer near the centre
  });
});
