// Interaction checks for the UI sandbox (keyboard flows, language switch, touch overrides, missions).
//   node sandbox/ui.check.mjs [baseUrl=http://127.0.0.1:5107]
// Prints one line per check and exits non-zero on failure. Uses one headless browser (SwiftShader).
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:5107';
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let failed = 0;
const check = (name, ok, info = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  (${info})` : ''}`);
};
const errors = [];

async function open(query, viewport = { width: 1280, height: 720 }, extra = {}) {
  const page = await browser.newPage({ viewport, ...extra });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/404|Failed to load resource/.test(m.text()) && errors.push(m.text()));
  await page.goto(`${base}/sandbox/ui.html?manual=1&${query}`);
  await page.waitForFunction(() => typeof window.__frame === 'function' && window.__scene, null, { timeout: 120000 });
  return page;
}
const frames = (page, n = 3) => page.evaluate((k) => window.__frame(k), n);
const state = (page) => page.evaluate(() => ({ ...window.__ui.state(), paused: window.__ctx.paused, settings: { hud: window.__ctx.settings.showHud, tod: window.__ctx.settings.timeOfDay, lang: window.__ctx.settings.lang } }));

try {
  // ---------------------------------------------------------------- start menu -> fly
  let page = await open('scene=menu');
  await frames(page, 2);
  let s = await state(page);
  check('menu opens on sim:ready while paused', s.modal === 'menu' && s.paused);
  // language toggle in the header
  await page.click('.sfui-menu-head .sfui-seg button[data-v="en"]');
  check('language toggle switches to English', (await page.textContent('.sfui-fly')).includes('FLY'));
  await page.click('.sfui-menu-head .sfui-seg button[data-v="tr"]');
  check('…and back to Turkish', (await page.textContent('.sfui-fly')).includes('UÇUŞA BAŞLA'));
  // keyboard: tabs with arrow keys
  await page.focus('#sfui-tab-flight');
  await page.keyboard.press('ArrowRight');
  check('arrow keys move between tabs', (await page.getAttribute('#sfui-tab-missions', 'aria-selected')) === 'true');
  await page.keyboard.press('ArrowLeft');
  // focus trap
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
  check('Tab focus stays inside the start menu', await page.evaluate(() => document.querySelector('.sfui-overlay.menu').contains(document.activeElement)));
  // radiogroups: a click keeps the focus on the picked item; arrow keys move the selection + focus
  await page.click('.sfui-spawn[data-id="sfo-28l"]');
  check('focus stays on the picked spawn after the re-render', await page.evaluate(() => document.activeElement?.dataset?.id === 'sfo-28l'));
  await page.keyboard.press('ArrowRight');
  const rv = await page.evaluate(() => ({ focus: document.activeElement?.dataset?.id, checked: document.querySelector('.sfui-spawn[aria-checked="true"]')?.dataset.id, tabbable: [...document.querySelectorAll('.sfui-spawn')].filter((b) => b.tabIndex === 0).length }));
  check('arrow keys move the spawn selection and the focus (roving tabindex)', rv.focus === rv.checked && rv.checked !== 'sfo-28l' && rv.tabbable === 1, JSON.stringify(rv));
  await page.focus('.sfui-ac[data-id="c172"]');
  await page.keyboard.press('ArrowRight');
  check('arrow keys move the aircraft selection', await page.evaluate(() => document.activeElement?.dataset?.id === 'b737' && document.querySelector('.sfui-ac[aria-checked="true"]')?.dataset.id === 'b737'));
  // pick the 737 and 'final-28r' and fly with Enter from a non-button element
  await page.click('.sfui-ac[data-id="b737"]');
  await page.click('.sfui-spawn:has-text("28R (4 NM)")');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Enter');
  await frames(page, 2);
  s = await state(page);
  const ac = await page.evaluate(() => ({ id: window.__ctx.settings.aircraftId, spawn: window.__ctx.settings.spawnId }));
  check('Enter flies: menu closed, sim resumed', s.modal === null && !s.paused);
  check('selections applied to settings', ac.id === 'b737' && ac.spawn === 'final-28r', JSON.stringify(ac));

  // ---------------------------------------------------------------- in-flight keys
  await page.keyboard.press('Escape');
  s = await state(page);
  check('Escape opens the pause menu and pauses', s.modal === 'pause' && s.paused);
  await page.keyboard.press('Escape');
  s = await state(page);
  check('Escape resumes', s.modal === null && !s.paused);
  await page.keyboard.press('KeyP');
  await page.click('.sfui-pause .sfui-btn:has-text("Ayarlar")');
  check('pause → settings panel', (await page.locator('.sfui-pause .sfui-settings').count()) === 1);
  await page.keyboard.press('Escape');
  check('Escape from settings returns to pause', (await state(page)).modal === 'pause' && (await page.locator('.sfui-pause .sfui-settings').count()) === 0);
  await page.keyboard.press('KeyI');
  check('I from pause opens help', (await state(page)).modal === 'help');
  await page.keyboard.press('KeyI');
  check('closing help returns to pause', (await state(page)).modal === 'pause');
  await page.keyboard.press('KeyP');
  check('P resumes', (await state(page)).modal === null);
  await page.keyboard.press('KeyI');
  s = await state(page);
  check('I in flight opens help and pauses', s.modal === 'help' && s.paused);
  await page.keyboard.press('Escape');
  s = await state(page);
  check('closing help resumes the flight', s.modal === null && !s.paused);
  await page.keyboard.press('KeyM');
  check('M enlarges the map', (await state(page)).map === 'large');
  await page.keyboard.press('KeyM');
  await page.keyboard.press('Shift+KeyM');
  check('Shift+M hides the map', (await state(page)).map === 'hidden');
  await page.keyboard.press('Shift+KeyM');
  await page.keyboard.press('KeyH');
  check('H hides the HUD', (await state(page)).settings.hud === false);
  await page.keyboard.press('KeyH');
  const tod0 = (await state(page)).settings.tod;
  await page.keyboard.press('KeyN');
  const tod1 = (await state(page)).settings.tod;
  check('N cycles the time of day', tod1 !== tod0, `${tod0} → ${tod1}`);
  await frames(page, 30);
  s = await state(page);
  check('ILS selected on final 28R', s.approach === 'SFO:28R', s.approach);
  await page.close();

  // ---------------------------------------------------------------- crash screen
  page = await open('scene=crash&lang=en');
  await frames(page, 2);
  check('crash screen shown with localized reason', (await state(page)).modal === 'crash' && (await page.textContent('.sfui-crash .reason')) === 'Collided with Salesforce Tower');
  check('crash stats show the flight time', (await page.textContent('.sfui-crash .sfui-stats')).includes('5:12'));
  // Turkish: the airport obstacles get Turkish nouns (QA: 'Approach light pier ile çarpıştınız')
  const trCrash = await page.evaluate(async () => {
    window.__ctx.settings.set('lang', 'tr');
    window.__ui.showCrash({ reason: 'Collided with Approach light pier', state: { impactSpeed: 70, impactVs: -4 }, flightTime: 64 });
    await window.__frame(2);
    return document.querySelector('.sfui-crash .reason')?.textContent;
  });
  check('Turkish crash screen names an airport obstacle in Turkish', trCrash === 'Bir yaklaşma ışığı platformu ile çarpıştınız', trCrash);
  await page.close();

  // ---------------------------------------------------------------- touch controls
  page = await open('scene=flight&touch=1', { width: 390, height: 844 }, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await frames(page, 3);
  const stick = await page.locator('.sfui-stick').boundingBox();
  await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height / 2);
  await page.mouse.down();
  await page.mouse.move(stick.x + stick.width / 2 + 60, stick.y + stick.height / 2 + 60, { steps: 4 });
  let ov = await page.evaluate(() => ({ ...window.__inputLog.overrides }));
  check('stick drives roll (+right) and pitch (+nose up when pulled)', ov.roll > 0.5 && ov.pitch > 0.5, JSON.stringify(ov));
  await page.mouse.up();
  ov = await page.evaluate(() => ({ ...window.__inputLog.overrides }));
  check('releasing the stick hands the axes back (null)', ov.roll === null && ov.pitch === null);
  const thr = await page.locator('.sfui-thr').boundingBox();
  await page.mouse.click(thr.x + thr.width / 2, thr.y + thr.height * 0.75);
  ov = await page.evaluate(() => ({ ...window.__inputLog.overrides }));
  check('throttle slider sets the throttle override', ov.throttle > 0.1 && ov.throttle < 0.4, String(ov.throttle));
  await page.click('.sfui-tbtn[aria-label="Flap indir"]');
  check('flaps button triggers flapsDown', (await page.evaluate(() => window.__inputLog.triggers)).includes('flapsDown'));
  await page.click('.sfui-tbtn[aria-label="Duraklat"]');
  check('touch pause button pauses', (await state(page)).modal === 'pause');
  // language switch mid-flight re-labels the touch controls and the map buttons
  await page.evaluate(() => window.__ctx.settings.set('lang', 'en'));
  const labels = await page.evaluate(() => ({ fd: document.querySelector('.sfui-tbtn:nth-of-type(2) span')?.textContent, pause: !!document.querySelector('.sfui-tbtn[aria-label="Pause"]'), flaps: !!document.querySelector('.sfui-tbtn[aria-label="Flaps down"]'), ctr: document.querySelector('.sfui-map-btn.ctr')?.getAttribute('aria-label'), map: document.querySelector('.sfui-map')?.getAttribute('aria-label') }));
  check('language switch re-labels touch controls + map buttons + the map itself', labels.pause && labels.flaps && labels.ctr === 'Recentre on the aircraft' && labels.map === 'Moving map', JSON.stringify(labels));
  await page.close();

  // ---------------------------------------------------------------- phone layout: nothing overlaps
  // (+ every active warning is drawn; '4w' adds a 4th one: BANK ANGLE, which wraps the band)
  for (const [vw, vh, cockpit, four] of [
    [360, 740, false],
    [360, 640, false],
    [360, 640, true],
    [375, 667, false],
    [375, 667, true],
    [390, 844, false],
    [390, 844, true],
    [844, 390, false],
    [844, 390, true],
    [360, 640, false, true],
    [360, 640, true, true],
  ]) {
    page = await open('scene=busy&touch=1', { width: vw, height: vh }, { hasTouch: true, isMobile: true });
    const r = await page.evaluate(async ([ck, fourth]) => {
      if (ck) {
        window.__ctx.cameraMode = 'cockpit';
        window.__ctx.bus.emit('camera:mode', { mode: 'cockpit' });
      }
      if (fourth) window.__ctx.aircraft.state.roll = 50;
      await window.__frame(3);
      const box = (el, name) => {
        const b = el.getBoundingClientRect();
        return { name, x: b.left, y: b.top, w: b.width, h: b.height };
      };
      const vis = (el) => el && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
      const R = [];
      document.querySelectorAll('.sfui-ann').forEach((e, i) => R.push(box(e, `ann${i}`)));
      document.querySelectorAll('.sfui-toast:not(.out)').forEach((e, i) => R.push(box(e, `toast${i}`)));
      document.querySelectorAll('.sfui-touch .tc').forEach((e, i) => vis(e) && R.push(box(e, `touch${i}`)));
      for (const [sel, name] of [['.sfui-mhud', 'mission'], ['.sfui-map', 'map'], ['.sfui-fps', 'fps']]) {
        const e = document.querySelector(sel);
        if (vis(e)) R.push(box(e, name));
      }
      const L = window.__ui.layout;
      for (const k of ['pfd', 'strip']) if (L[k]) R.push({ name: k, ...L[k] });
      if (L.pillReserved && window.__ui.approach) R.push({ name: 'pill', ...L.pill });
      const hits = [];
      for (let i = 0; i < R.length; i++) {
        const a = R[i];
        if (a.x < -1 || a.y < -1 || a.x + a.w > innerWidth + 1 || a.y + a.h > innerHeight + 1) hits.push(`${a.name} off-screen`);
        for (let j = i + 1; j < R.length; j++) {
          const b = R[j];
          if (a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.h - 1 && a.y + a.h > b.y + 1) hits.push(`${a.name}×${b.name}`);
        }
      }
      // the mission pill's text stays inside the pill and the pill inside the screen
      const m = document.querySelector('.sfui-mhud');
      const mb = m.getBoundingClientRect();
      for (const c of m.children) {
        if (getComputedStyle(c).display === 'none') continue;
        const cb = c.getBoundingClientRect();
        if (cb.right > mb.right + 0.5 || cb.left < mb.left - 0.5) hits.push(`mission text ${c.className} outside the pill`);
      }
      if (m.scrollWidth > m.clientWidth + 1) hits.push(`mission pill overflows ${m.scrollWidth}>${m.clientWidth}`);
      return { n: R.length, hits, warn: window.__ui.warnings.length, drawn: document.querySelectorAll('.sfui-ann').length, approach: window.__ui.approach?.key };
    }, [cockpit, !!four]);
    const want = four ? 4 : 3;
    check(`${vw}x${vh} ${cockpit ? 'cockpit' : 'chase'}: approach + ${want} warnings (all drawn) + mission + toasts, no overlaps`, r.hits.length === 0 && r.warn === want && r.drawn === want && r.approach === 'SFO:28L', `${r.n} boxes, ${r.drawn}/${r.warn} warnings ${r.hits.join(' ')}`);
    await page.close();
  }

  // ---------------------------------------------------------------- phone mission pill fits its slot
  // QA: the compact pill (label + timer + distance) ran 5–41 px off 360–390 px screens beside the map
  for (const [vw, vh] of [
    [360, 640],
    [375, 667],
    [360, 740],
    [390, 844],
  ]) {
    for (const cockpit of [false, true]) {
      for (const scene of ['landing', 'mission&mission=golden-gate', 'mission&mission=downtown']) {
        page = await open(`scene=${scene}&touch=1`, { width: vw, height: vh }, { hasTouch: true, isMobile: true });
        const r = await page.evaluate(async (ck) => {
          if (ck) {
            window.__ctx.cameraMode = 'cockpit';
            window.__ctx.bus.emit('camera:mode', { mode: 'cockpit' });
          }
          await window.__frame(3);
          const m = document.querySelector('.sfui-mhud');
          const mb = m.getBoundingClientRect();
          const prog = m.querySelector('.prog');
          const out = [];
          for (const c of m.children) {
            if (getComputedStyle(c).display === 'none') continue;
            const cb = c.getBoundingClientRect();
            if (cb.right > Math.min(mb.right, innerWidth) + 0.5 || cb.left < Math.max(mb.left, 0) - 0.5) out.push(`${c.className}`);
          }
          return {
            ok: m.scrollWidth <= m.clientWidth + 1 && prog.scrollWidth <= prog.clientWidth + 1 && mb.left >= 0 && mb.right <= innerWidth && out.length === 0,
            info: `${prog.textContent} | lvl ${window.__ui.missionPillLevel} | ${Math.round(mb.left)}–${Math.round(mb.right)} of ${innerWidth} | sw ${m.scrollWidth} cw ${m.clientWidth}${out.length ? ` | outside: ${out.join(',')}` : ''}`,
            dist: getComputedStyle(m.querySelector('.dist')).display !== 'none',
          };
        }, cockpit);
        check(`${vw}x${vh} ${cockpit ? 'cockpit' : 'chase'} ${scene.split('&').pop()}: mission pill text fits inside the pill and the screen`, r.ok, r.info);
        await page.close();
      }
    }
  }

  // ---------------------------------------------------------------- mission toasts are keyed
  page = await open('scene=flight&lang=en');
  const mt = await page.evaluate(async () => {
    const ui = window.__ui;
    ui.startMission('golden-gate');
    await window.__frame(1);
    ui.mission.restart(); // Backspace / "restart mission" within the start toast's 4 s
    await window.__frame(1);
    ui.startMission('landing-28l');
    await window.__frame(1);
    const live = () => [...document.querySelectorAll('.sfui-toast:not(.out)')].map((t) => t.textContent);
    const afterStarts = live();
    ui.mission.abort(); // e.g. 'keep flying' / back to the menu
    await window.__frame(1);
    return { afterStarts, afterAbort: live() };
  });
  check('restarting missions replaces the start toast (no stacking)', mt.afterStarts.length === 1 && /28L/.test(mt.afterStarts[0]), JSON.stringify(mt.afterStarts));
  check('aborting a mission removes its toast', mt.afterAbort.length === 0, JSON.stringify(mt.afterAbort));
  await page.close();

  // ---------------------------------------------------------------- first-flight hint follows re-flies
  page = await open('scene=menu&lang=en');
  const fh = await page.evaluate(async () => {
    const ui = window.__ui;
    const ctx = window.__ctx;
    const text = () => document.querySelector('.sfui-fhint:not(.out)')?.textContent ?? null;
    ui.fly({ aircraftId: 'c172', spawnId: 'sfo-28r' });
    await window.__frame(2);
    const c172 = text();
    ui.fly({ aircraftId: 'b737', spawnId: 'sfo-28r' });
    await window.__frame(2);
    const b737 = text();
    ctx.settings.set('units', 'metric');
    await window.__frame(2);
    const metric = text();
    ui.fly({ aircraftId: 'b737', spawnId: 'final-28l' });
    await window.__frame(2);
    const air = text();
    ui.startMission('golden-gate');
    await window.__frame(2);
    const mission = text();
    ctx.settings.set('units', 'imperial');
    return { c172, b737, metric, air, mission };
  });
  check('first-flight hint names the C172 rotation speed', /55 kt/.test(fh.c172 ?? ''), fh.c172);
  check('…re-flying in the 737 rebuilds it (150 kt, gear line)', /150 kt/.test(fh.b737 ?? '') && /gear/i.test(fh.b737 ?? ''), fh.b737);
  check('…metric units rebuild it in km/h', /278 km\/h/.test(fh.metric ?? ''), fh.metric);
  check('…an airborne spawn switches to the in-air hints', /airborne/i.test(fh.air ?? ''), fh.air);
  check('…and a mission start removes it', fh.mission === null, String(fh.mission));
  await page.close();

  // ---------------------------------------------------------------- mission pointer stays clear of the HUD
  for (const [vw, vh, touch, turn] of [
    [1280, 720, false, 0.97],
    [1280, 720, false, 0.5],
    [390, 844, true, 0.97],
    [390, 844, true, -0.6],
    [844, 390, true, 0.97],
  ]) {
    page = await open(`scene=behind&turn=${turn}${touch ? '&touch=1' : ''}`, { width: vw, height: vh }, touch ? { hasTouch: true, isMobile: true } : {});
    const r = await page.evaluate(async () => {
      await window.__frame(3);
      const m = window.__ui.marker;
      const R = [];
      const vis = (el) => el && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
      const box = (el, name) => {
        const b = el.getBoundingClientRect();
        return { name, x: b.left, y: b.top, w: b.width, h: b.height };
      };
      document.querySelectorAll('.sfui-touch .tc, .sfui-ann, .sfui-toast:not(.out)').forEach((e, i) => vis(e) && R.push(box(e, `${e.className.split(' ')[0]}${i}`)));
      for (const [sel, name] of [['.sfui-mhud', 'mission'], ['.sfui-map', 'map'], ['.sfui-fps', 'fps']]) {
        const e = document.querySelector(sel);
        if (vis(e)) R.push(box(e, name));
      }
      const L = window.__ui.layout;
      for (const k of ['pfd', 'engine', 'strip']) if (L[k]) R.push({ name: k, ...L[k] });
      const rad = 22; // pointer tip distance
      const hits = R.filter((b) => m.x + rad > b.x && m.x - rad < b.x + b.w && m.y + rad > b.y && m.y - rad < b.y + b.h).map((b) => b.name);
      const lab = Number.isFinite(m.lx) ? R.filter((b) => m.lx + 30 > b.x && m.lx - 30 < b.x + b.w && m.ly + 9 > b.y && m.ly - 9 < b.y + b.h).map((b) => b.name) : [];
      return { kind: m.kind, x: Math.round(m.x), y: Math.round(m.y), label: Number.isFinite(m.lx), hits, lab };
    });
    check(`${vw}x${vh}${touch ? ' touch' : ''} turn ${turn}: off-screen ring pointer + label clear of every HUD box`, r.kind === 'pointer' && r.hits.length === 0 && r.lab.length === 0, JSON.stringify(r));
    await page.close();
  }

  // ---------------------------------------------------------------- short desktop window: FLY visible
  page = await open('scene=menu', { width: 960, height: 540 });
  await frames(page, 2);
  const fly = await page.evaluate(() => [...document.querySelectorAll('.sfui-fly')].filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect().bottom));
  check('960×540: the FLY button is on screen without scrolling', fly.length === 1 && fly[0] <= 540, JSON.stringify(fly));
  await page.close();

  // ---------------------------------------------------------------- settings rows (menu tab + pause)
  // QA: on 360–430 px phones the Units label ('Birimler') sat under its segmented control and the
  // quality row's text collapsed into a one-word column (also the desktop pause panel in Turkish)
  const settingsRows = (where) =>
    page.evaluate(async (where) => {
      await window.__frame(1);
      const host = document.querySelector(where === 'menu' ? '.sfui-menu' : '.sfui-pause');
      const bad = [];
      for (const s of host.querySelectorAll('.sfui-set')) {
        const lbl = s.querySelector('.lbl');
        const ctl = s.lastElementChild;
        const rg = document.createRange();
        rg.selectNodeContents(lbl);
        const lr = rg.getBoundingClientRect();
        const cr = ctl.getBoundingClientRect();
        const sr = s.getBoundingClientRect();
        const name = lbl.textContent;
        if (cr.top < lr.bottom && cr.bottom > lr.top && lr.right > cr.left - 4) bad.push(`${name}: label under its control`);
        if (lbl.scrollWidth > lbl.clientWidth + 0.5) bad.push(`${name}: label overflows`);
        if (cr.left < sr.left || cr.right > sr.right) bad.push(`${name}: control outside the row`);
        if (s.querySelector('.dsc') && s.querySelector('.txt').getBoundingClientRect().width < 110) bad.push(`${name}: text column squeezed`);
        for (const b of ctl.querySelectorAll('button')) if (b.getBoundingClientRect().height > 40 || b.scrollWidth > b.clientWidth + 0.5) bad.push(`${name}: "${b.textContent}" wraps`);
      }
      return bad;
    }, where);
  for (const lang of ['tr', 'en']) {
    page = await open(`scene=menu&tab=settings&lang=${lang}`, { width: 360, height: 740 }, { hasTouch: true, isMobile: true });
    for (const where of ['menu', 'pause']) {
      if (where === 'pause') await page.evaluate(() => window.__ui.showPause({ showSettings: true }));
      for (const [w, h] of [
        [360, 740],
        [390, 844],
        [412, 915],
        [1280, 720],
      ]) {
        await page.setViewportSize({ width: w, height: h });
        const bad = await settingsRows(where);
        check(`${lang} ${where} settings at ${w}x${h}: every label clear of its control, nothing wraps or overflows`, bad.length === 0, bad.join(' | '));
      }
    }
    await page.close();
  }

  // ---------------------------------------------------------------- 360 px: aircraft card + crash stats
  page = await open('scene=menu&lang=en', { width: 360, height: 640 }, { hasTouch: true, isMobile: true });
  const polish = await page.evaluate(async () => {
    await window.__frame(1);
    const card = document.querySelector('.sfui-ac[aria-checked="true"]');
    const rg = document.createRange();
    rg.selectNodeContents(card.querySelector('.nm'));
    const nameRight = Math.max(...[...rg.getClientRects()].map((r) => r.right));
    const badge = card.querySelector('.check').getBoundingClientRect().left;
    window.__ui.showCrash({ reason: 'Collided with Salesforce Tower', state: { impactSpeed: 140, impactVs: -60 }, flightTime: 312 });
    await window.__frame(2);
    const stats = [...document.querySelectorAll('.sfui-crash .sfui-stat')].map((st) => {
      const v = st.querySelector('.v');
      const r2 = document.createRange();
      r2.selectNodeContents(v);
      const t = r2.getBoundingClientRect();
      const b = st.getBoundingClientRect();
      return { text: v.textContent, oneLine: v.getBoundingClientRect().height < 26, inside: t.left >= b.left - 0.5 && t.right <= b.right + 0.5 };
    });
    return { nameRight, badge, stats };
  });
  check('360 px: the selected aircraft name stays clear of its check badge', polish.nameRight <= polish.badge - 2, `${Math.round(polish.nameRight)} vs ${Math.round(polish.badge)}`);
  check('360 px: crash stats keep number + unit on one line inside their box', polish.stats.every((x) => x.oneLine && x.inside), JSON.stringify(polish.stats));
  await page.close();

  // ---------------------------------------------------------------- mission pill label never cut on desktop
  // QA: 'Halka 1…' / '28L pistine …' while the pill reported the full label (a sub-pixel squeeze)
  for (const [scene, w, h, ck] of [
    ['mission&mission=golden-gate', 640, 480, false],
    ['landing', 1000, 600, true],
    ['landing', 1100, 620, true],
  ]) {
    page = await open(`scene=${scene}`, { width: w, height: h });
    const r = await page.evaluate(async (ck) => {
      if (ck) {
        window.__ctx.cameraMode = 'cockpit';
        window.__ctx.bus.emit('camera:mode', { mode: 'cockpit' });
      }
      await window.__frame(2);
      const prog = document.querySelector('.sfui-mhud .prog');
      const rg = document.createRange();
      rg.selectNodeContents(prog);
      return { text: prog.textContent, tw: rg.getBoundingClientRect().width, bw: prog.getBoundingClientRect().width, level: window.__ui.missionPillLevel };
    }, ck);
    check(`${w}x${h} ${ck ? 'cockpit' : 'chase'} ${scene.split('=').pop()}: the mission progress label is shown in full`, r.level === 0 && r.tw <= r.bw + 0.01, `"${r.text}" ${r.tw.toFixed(2)}/${r.bw.toFixed(2)} lvl ${r.level}`);
    await page.close();
  }

  // ---------------------------------------------------------------- phone toasts: the mission instruction stays
  // QA: on 360×640 the 4 s landing instruction was pushed out ~1 s after the start by the flap and
  // gear acknowledgements (the oldest toast always made way)
  for (const [w, h, scene] of [
    [360, 640, 'landing'],
    [375, 667, 'mission&mission=golden-gate'],
  ]) {
    page = await open(`scene=${scene}&touch=1&aircraft=b737`, { width: w, height: h }, { hasTouch: true, isMobile: true });
    const r = await page.evaluate(async () => {
      // 1 s after the start (past the respawn guard), without rendering
      for (let i = 0; i < 60; i++) {
        window.__scene.camSys.update(1 / 60);
        window.__scene.uiSys.update(1 / 60, window.__ctx);
      }
      window.__ctx.bus.emit('aircraft:flaps', { detent: 3 });
      window.__ctx.bus.emit('aircraft:gear', { down: true });
      await window.__frame(2);
      await new Promise((res) => setTimeout(res, 450)); // CSS entrance / fade-out
      const vis = (el) => el && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
      const box = (el) => el.getBoundingClientRect();
      const toasts = [...document.querySelectorAll('.sfui-toast:not(.out)')];
      const others = [...document.querySelectorAll('.sfui-touch .tc, .sfui-map, .sfui-mhud')].filter(vis);
      const hits = [];
      for (const t of toasts) {
        const a = box(t);
        for (const o of others) {
          const b = box(o);
          if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) hits.push(`${t.textContent.slice(0, 16)}×${o.className.split(' ')[0]}`);
        }
      }
      return { toasts: window.__ui.toasts, hits };
    });
    const instr = scene === 'landing' ? /28L/ : /Golden Gate/;
    check(`${w}x${h} touch ${scene.split('=').pop()}: the mission instruction survives flaps + gear pressed 1 s after the start`, r.toasts.some((t) => instr.test(t)) && r.hits.length === 0, `${r.toasts.join(' | ')}${r.hits.length ? ` || ${r.hits.join(' ')}` : ''}`);
    await page.close();
  }

  // ---------------------------------------------------------------- landing mission scoring
  page = await open('scene=flight&lang=en&aircraft=b737');
  const res = await page.evaluate(async () => {
    const ui = window.__ui;
    const ctx = window.__ctx;
    const sc = window.__scene;
    ui.startMission('landing-28l');
    const rw = ui.mission.course.landing.runway;
    const s = ctx.aircraft.state;
    s.position.set(rw.threshold.x + rw.dir.x * 330, 6, rw.threshold.z + rw.dir.z * 330);
    s.ias = 143 * 0.514444;
    s.onGround = true;
    sc.uiSys.update(1 / 60, ctx);
    ctx.bus.emit('aircraft:touchdown', { verticalSpeed: -0.9, groundSpeed: 70, runway: { name: 'SFO' } });
    s.groundSpeed = 2;
    for (let i = 0; i < 4; i++) sc.uiSys.update(1 / 60, ctx);
    return ui.mission.lastResult;
  });
  check('scored landing on 28L completes', res?.success && res.kind === 'landing' && res.stars >= 2, `${res?.score} pts, ${res?.stars}★`);
  check('landing breakdown has all four parts', res && ['rate', 'centre', 'aim', 'speed'].every((k) => typeof res.parts[k] === 'number'));
  await page.close();
} catch (err) {
  failed++;
  console.log('FAIL  exception', err.message);
} finally {
  await browser.close();
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
process.exit(failed ? 1 : 0);
