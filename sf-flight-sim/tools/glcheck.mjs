// GPU portability check (integrator tool): loads the app in a set of scenarios and counts the texture
// samplers each shader program uses PER STAGE. Headless SwiftShader allows 32 samplers per stage, but
// most real GPUs (ANGLE on D3D11 / Metal, phones) allow only 16 — a program over that fails to link
// there even though it renders fine in our headless tests.
//
//   node tools/glcheck.mjs [baseUrl] [--limit 16]
//
// The per-stage count is conservative: a sampler is counted in a stage when that stage's source
// declares it and the linked program uses it. Exits 1 when any program exceeds the limit or fails
// to link.
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const base = args[0] && !args[0].startsWith('--') ? args[0] : 'http://127.0.0.1:5173/';
const limit = Number(opt('limit', 16));

const SCENARIOS = [
  { name: 'sfo-day-c172', q: 'spawn=sfo-28r&aircraft=c172&time=16.5' },
  { name: 'gg-sunset-fog-fa18', q: 'spawn=golden-gate&aircraft=fa18&time=18.6&fog=0.85' },
  { name: 'final-night-b737', q: 'spawn=final-28r&aircraft=b737&time=21' },
  { name: 'downtown-cockpit', q: 'spawn=downtown&aircraft=c172&time=11', camera: 'cockpit' },
];

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const worst = new Map(); // program name -> { vertex, fragment, scenario }
let failed = false;

for (const sc of SCENARIOS) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.setDefaultTimeout(600000);
  await page.goto(`${base}?manual=1&autostart=1&quality=high&${sc.q}`, { timeout: 600000 });
  await page.waitForFunction(() => window.__sim?.ready, null, { timeout: 600000, polling: 500 });
  const rows = await page.evaluate(async (camera) => {
    const s = window.__sim;
    await s.debug.advance(2);
    if (camera) s.bus.emit('camera:set', { mode: camera });
    await s.debug.frame(4);
    const gl = s.renderer.getContext();
    const samplerTypes = new Set(
      Object.keys(WebGL2RenderingContext)
        .filter((k) => /SAMPLER/.test(k) && !/BINDING/.test(k))
        .map((k) => WebGL2RenderingContext[k]),
    );
    const out = [];
    for (const p of s.renderer.info.programs || []) {
      const prog = p.program;
      const linked = gl.getProgramParameter(prog, gl.LINK_STATUS);
      const active = new Map();
      const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const u = gl.getActiveUniform(prog, i);
        if (samplerTypes.has(u.type)) active.set(u.name.replace(/\[0\]$/, ''), u.size);
      }
      // Samplers can also sit inside uniform structs (active name "envFog.lut"): attribute each active
      // sampler to every stage that declares a uniform with its base name; a sampler no stage claims
      // is counted in the fragment stage (conservative).
      const stage = { vertex: 0, fragment: 0 };
      const claimed = new Set();
      for (const sh of gl.getAttachedShaders(prog)) {
        const key = gl.getShaderParameter(sh, gl.SHADER_TYPE) === gl.VERTEX_SHADER ? 'vertex' : 'fragment';
        const declared = new Set([...gl.getShaderSource(sh).matchAll(/uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?\w+\s+(\w+)/g)].map((m) => m[1]));
        for (const [name, size] of active) {
          if (!declared.has(name.split(/[.[]/)[0])) continue;
          stage[key] += size;
          claimed.add(name);
        }
      }
      for (const [name, size] of active) if (!claimed.has(name)) stage.fragment += size;
      out.push({ name: p.name || '(unnamed)', linked, total: [...active.values()].reduce((a, b) => a + b, 0), ...stage });
    }
    return out;
  }, sc.camera);
  for (const r of rows) {
    if (!r.linked) {
      failed = true;
      console.log(`FAIL  ${sc.name}: program "${r.name}" did not link`);
    }
    const w = worst.get(r.name);
    if (!w || Math.max(r.vertex, r.fragment) > Math.max(w.vertex, w.fragment)) worst.set(r.name, { ...r, scenario: sc.name });
  }
  await page.close();
}
await browser.close();

const sorted = [...worst.values()].sort((a, b) => Math.max(b.vertex, b.fragment) - Math.max(a.vertex, a.fragment));
for (const r of sorted.slice(0, 15)) {
  const over = r.vertex > limit || r.fragment > limit;
  if (over) failed = true;
  console.log(`${over ? 'FAIL' : 'ok  '}  ${r.name.padEnd(28)} vertex ${String(r.vertex).padStart(2)}  fragment ${String(r.fragment).padStart(2)}  (total ${r.total}, ${r.scenario})`);
}
console.log(failed ? `\nGLCHECK FAILED (limit ${limit} samplers per stage)` : `\nGLCHECK PASSED (limit ${limit} samplers per stage)`);
process.exit(failed ? 1 : 0);
