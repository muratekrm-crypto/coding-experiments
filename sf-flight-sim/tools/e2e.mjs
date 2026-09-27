// End-to-end PLAYER FLOW test (integrator tool): start menu → click FLY → take off with the real
// keyboard (R = throttle, S = pitch up) → pause/resume with Escape → map with M. Manual mode, so the
// sim advances deterministically between key presses (held keys are read by the flight input).
//
//   node tools/e2e.mjs [baseUrl] [--size 1280x720] [--lang tr|en]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const base = args[0] && !args[0].startsWith('--') ? args[0] : 'http://127.0.0.1:5173/';
const [W, H] = opt('size', '1280x720').split('x').map(Number);
const lang = opt('lang', 'tr');
mkdirSync('shots/e2e', { recursive: true });

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.setDefaultTimeout(600000);
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.url()}`));
const log = (...a) => console.log(...a);
const sim = (fn, arg) => page.evaluate(fn, arg);
const state = () =>
  sim(() => {
    const s = window.__sim;
    const st = s.aircraft.state;
    return { paused: s.paused, iasKt: Math.round(st.ias / 0.514444), agl: Math.round(st.altitudeAGL), pitch: Math.round(st.pitch), throttle: +st.throttle.toFixed(2), onGround: st.onGround, crashed: st.crashed, reason: st.crashReason, cam: s.cameraMode };
  });
const advance = (s) => sim((sec) => window.__sim.debug.advance(sec), s);
let ok = true;
const check = (cond, msg) => {
  log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) ok = false;
};

await page.goto(`${base}?manual=1&quality=low&traffic=0&lang=${lang}&spawn=sfo-28r&aircraft=c172`, { timeout: 600000 });
await page.waitForFunction(() => window.__sim?.ready, null, { timeout: 600000, polling: 500 });
await sim(() => window.__sim.debug.frame(2));
await page.screenshot({ path: 'shots/e2e/1-menu.png', timeout: 600000 });
check((await state()).paused, 'sim starts paused behind the start menu');

// FLY button (TR: "UÇUŞA BAŞLA", EN: "FLY") — fall back to Enter
const fly = page.getByRole('button', { name: lang === 'tr' ? /UÇUŞA BAŞLA/i : /FLY/i }).first();
if (await fly.count()) await fly.click();
else await page.keyboard.press('Enter');
await advance(0.5);
check(!(await state()).paused, 'clicking FLY starts the sim');

// take-off roll with the keyboard: hold R (throttle up)
await page.keyboard.down('KeyR');
await advance(4);
await page.keyboard.up('KeyR');
let st = await state();
check(st.throttle > 0.9, `R raises the throttle (throttle ${st.throttle})`);
for (let i = 0; i < 40 && st.iasKt < 58; i++) {
  await advance(1);
  st = await state();
}
check(st.iasKt >= 55 && st.onGround, `accelerates on the runway (IAS ${st.iasKt} kt)`);
// rotate: hold S until ~8° pitch, then let the assist hold attitude
await page.keyboard.down('KeyS');
for (let i = 0; i < 30 && st.pitch < 8; i++) {
  await advance(0.2);
  st = await state();
}
await page.keyboard.up('KeyS');
await advance(15);
st = await state();
check(!st.onGround && st.agl > 30 && !st.crashed, `airborne after rotation (AGL ${st.agl} m, pitch ${st.pitch}°, crashed ${st.crashed})`);
await sim(() => window.__sim.debug.frame(2));
await page.screenshot({ path: 'shots/e2e/2-climb.png', timeout: 600000 });

// pause / resume with Escape
await page.keyboard.press('Escape');
await advance(0.2);
check((await state()).paused, 'Escape opens the pause menu (paused)');
await sim(() => window.__sim.debug.frame(1));
await page.screenshot({ path: 'shots/e2e/3-pause.png', timeout: 600000 });
await page.keyboard.press('Escape');
await advance(0.2);
check(!(await state()).paused, 'Escape again resumes');

// camera cycle with C
const cam0 = (await state()).cam;
await page.keyboard.press('KeyC');
await advance(0.5);
const cam1 = (await state()).cam;
check(cam1 !== cam0, `C cycles the camera (${cam0} → ${cam1})`);

// big map with M
await page.keyboard.press('KeyM');
await advance(0.3);
await sim(() => window.__sim.debug.frame(2));
await page.screenshot({ path: 'shots/e2e/4-map.png', timeout: 600000 });
await page.keyboard.press('KeyM');

check(errors.length === 0, `no console errors${errors.length ? ': ' + [...new Set(errors)].slice(0, 5).join(' | ') : ''}`);
log(ok ? '\nE2E PASSED' : '\nE2E FAILED');
await browser.close();
process.exit(ok ? 0 : 1);
