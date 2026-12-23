/**
 * The papers of the office and of the first day under a lamp. Setting, drawing and checks work as in demo/paper.ts; here are only other papers.
 * What people write on their slips belongs to the files of the cases. Until these are there, the slips here take their words from SLIPS below.
 */
import { Kit, type PlateData } from '../src/render/kit.ts';
import { makeStrings } from '../src/core/strings.ts';
import { check, loadFonts, paper, plain, transcribe, type Doc, type RegionRect } from '../src/paper/index.ts';
import { claimSlip, form9, registryStrip, SLIP, stamp, STRIP_LETTERS, stripLines, tag, titleLabel } from '../src/things/forms.ts';
import { calendar, calendarLeaf, PAPERS as room } from '../src/rooms/office/papers.ts';
import { PAPERS as c01 } from '../src/cases/c01/papers.ts';
import { PAPERS as c02 } from '../src/cases/c02/papers.ts';
import { PAPERS as c03 } from '../src/cases/c03/papers.ts';
import { PAPERS as c04 } from '../src/cases/c04/papers.ts';
import marks from '../strings/en/mark.json';
import forms from '../strings/en/forms.json';
import office from '../strings/en/room.json';
import papers from '../strings/en/papers1.json';

/** Slips as the story bible gives them, and lines of the Registry, for trying the forms. */
const slip = (name: string, article: string, where: string, when: string, marks: string) => ({ slip: { name, article, where, when, marks } });
const SLIPS = { demo: {
  'c01.sidney': slip('Sidney Sims', 'Teeth, 1 set', 'No. 4', 'Thursday', '1 gold, upper left.'), 'c01.silas': slip('S. SIMS', 'TEETH', 'THE 4', 'THURSDAY', 'MINE.'), 'c02.tom': slip('Tom Gadd', 'Overcoat, dark blue, heavy', 'the 9', 'this morning', '2 odd buttons. Peppermints. Letter, inside pocket.'), 'c02.pruett': slip('W. Pruett', 'Coat. Blue', 'the 9', 'Sunday', 'Peppermints.'),
  'c03.violet': slip('Miss V. Strand', 'Lady’s gold ring', 'Line 2', 'Tuesday', 'Engr. N. & I., 14 June 1884.'), 'c03.nora': slip('N. Bell', 'My ring', 'the 2', 'Tuesday', 'N. & J. 15 June ’84.'),
  strip1: 'GROUND 2 DOES NOT BEAR ON IT.', strip2: 'COATS HAVE FITTED THE WRONG MAN BEFORE.', frith: { form9: { article: 'Box, wood', owner: 'E. & H. Frith', sign: 'E. & H. Frith' } },
  spectacles: { tag: { article: '1 pr spectacles, steel' } } } };
const S = makeStrings(marks, forms, office, papers, SLIPS), say = (k: string) => { const t = S.get(k); if (t == null) throw new Error(`no string ${k}`); return t; };
const slips = ['c01.sidney', 'c01.silas', 'c02.tom', 'c02.pruett', 'c03.violet', 'c03.nora'].map(id => claimSlip(id, { keys: `demo.${id}.slip` }));
const DOCS: Record<string, Doc> = { ...room, ...c01, ...c02, ...c03, ...c04, ...Object.fromEntries([
  ...slips, { ...claimSlip('c02.tom', { keys: 'demo.c02.tom.slip', more: [stamp('refused', ...SLIP.stamp)] }), id: 'slip-stamped' }, form9(), form9('demo.frith', { hand: 'frith', more: [stamp('filed', 215, 484)] }), titleLabel(), registryStrip('demo.strip1', stripLines(say('demo.strip1'))), registryStrip('demo.strip2', stripLines(say('demo.strip2'))),
  tag('demo.spectacles', { hand: 'askew', blank: ['line', 'day', 'remark'] }), { ...calendar(12), id: 'calendar-12' }, { ...calendar(7), id: 'calendar-7' }, calendarLeaf(5), calendarLeaf(31, true),
  { id: 'stamps', w: 760, h: 150, stock: 'form', body: (['released', 'refused', 'filed', 'query', 'heldOver'] as const).map((id, i) => stamp(id, [130, 360, 545, 670, 600][i]!, i === 4 ? 112 : i > 1 ? 40 : 75, { id, rot: -2 })) } satisfies Doc,
].map(d => [d.id, d])) };
for (const l of [say('demo.strip1')]) if (l.length > STRIP_LETTERS) throw new Error('the strip is too short');

// ───────────────────────────────────────────────────────────── the worker: sets and draws
interface Ask { id: string; side: number; text: number; scale: number }
export interface Answer { ask: Ask; plate: PlateData; regions: RegionRect[]; ms: { set: number; draw: number; finish: number } }
if (typeof document === 'undefined') {
  let ready: Promise<void> | undefined;
  onmessage = async (e: MessageEvent<Ask & { base: string }>) => {
    await (ready ??= loadFonts({ from: e.data.base })); const q = e.data, t0 = performance.now(), side = paper(DOCS[q.id]!, say, { text: q.text }).sides[q.side]!, t1 = performance.now(), k = new Kit(side.w, side.h, q.scale); side.plate.draw(k, {}); const t2 = performance.now(), plate = k.finish(), t3 = performance.now();
    (postMessage as (m: unknown, t: unknown[]) => void)({ ask: q, plate, regions: side.regions, ms: { set: t1 - t0, draw: t2 - t1, finish: t3 - t2 } } satisfies Answer, [plate.height.buffer, plate.cut.buffer]);
  };
}

// ───────────────────────────────────────────────────────────── the page: lamp and checks
const VS = `#version 300 es
in vec2 a; uniform vec4 uAt; out vec2 uv; void main(){ uv=a; vec2 p=uAt.xy+a*uAt.zw; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);} `;
const FS = `#version 300 es
precision highp float; precision highp usampler2D; in vec2 uv; out vec4 o;
uniform sampler2D uCol,uKey,uH; uniform usampler2D uCut; uniform vec2 uRes,uPix; uniform vec3 uLamp; uniform float uPow,uAmb;
const vec3 INK=vec3(.085,.08,.115);
float H(vec2 p){ return texture(uH,p/uRes).r; }
void main(){ vec2 px=uv*uRes; vec4 c=texture(uCol,uv), k=texture(uKey,uv); if(c.a<.02) discard; float d=.6; // relief is read a little wider than a pixel
  float h=H(px); vec2 g=vec2(H(px+vec2(d,0))-H(px-vec2(d,0)),H(px+vec2(0,d))-H(px-vec2(0,d)))/(2.*d); vec3 N=normalize(vec3(-g,1.));
  float gl=float(texelFetch(uCut,ivec2(uv*uPix),0).g&15u)/15.;
  vec3 L=uLamp-vec3(px,h); float D=length(L); L/=D; D/=1000.; float att=uPow/(1.+D*D*1.1); float dif=max(0.,dot(N,L)), flat_=max(.02,L.z);
  // Clean paper: tone follows the lamp, no engraved lines on it. Half of the light is measured against a flat sheet, so that a low lamp does not black it out.
  float rel=dif/flat_, low=1.-smoothstep(.25,.85,flat_); float t=uAmb+att*mix(dif,(.62+.38*flat_)*mix(1.,rel,.55+.25*low),.75); t+=pow(max(0.,dot(N,normalize(L+vec3(0,0,1)))),mix(10.,60.,gl))*gl*.35*att;
  vec3 p=c.rgb/max(c.a,.001); vec3 lit=mix(vec3(.10,.10,.15),vec3(1.),clamp(t,0.,1.06)); vec3 q=mix(p,INK,k.r)*lit; o=vec4(q,1.)*c.a; }`;
async function page() {
  const cv = document.createElement('canvas'); document.body.style.cssText = 'margin:0;background:#20302f;overflow:auto'; document.body.append(cv);
  const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: true })!, sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)!); return x; };
  const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(pr, n); gl.getExtension('OES_texture_half_float_linear');
  const worker = new Worker(new URL('main.js', location.href), { type: 'module' }), base = new URL('assets/fonts/', location.href).href; let wait: ((a: Answer) => void) | null = null; worker.onmessage = e => wait?.(e.data as Answer); worker.onerror = e => console.error('worker:', e.message);
  let now: Answer | null = null, size: [number, number] = [0, 0];
  const show = async (id: string, side = 0, text = 1, scale = 1, view = scale) => {
    const a = await new Promise<Answer>(r => { wait = r; worker.postMessage({ id, side, text, scale, base }); }); now = a; const p = a.plate, w = Math.round(p.w * p.scale), h = Math.round(p.h * p.scale), T = (i: number, name: string, near: boolean, up: () => void) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); const f = near ? gl.NEAREST : gl.LINEAR; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); up(); gl.uniform1i(U(name), i); };
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    T(0, 'uCol', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.col as TexImageSource)); T(1, 'uKey', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.key as TexImageSource)); T(2, 'uCut', true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8UI, w, h, 0, gl.RG_INTEGER, gl.UNSIGNED_BYTE, p.cut)); T(3, 'uH', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, p.height));
    const m = 24; cv.width = size[0] = Math.round((p.w + 2 * m) * view); cv.height = size[1] = Math.round((p.h + 2 * m) * view); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U('uRes'), p.w, p.h); gl.uniform2f(U('uPix'), w, h); gl.uniform4f(U('uAt'), m / (p.w + 2 * m), m / (p.h + 2 * m), p.w / (p.w + 2 * m), p.h / (p.h + 2 * m)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); lamp('high'); return { ms: a.ms, w: p.w, h: p.h };
  };
  /** high: over the middle, far up. low: beside the upper left corner, just above the desk. */
  const lamp = (l: 'high' | 'low' | [number, number, number], pow?: number, amb?: number) => { if (!now) return; const { w, h } = now.plate, R = Math.max(w, h), p = l === 'high' ? [w * .42, h * .3, 1100] : l === 'low' ? [-w * .12, -h * .06, 60 + R * .16] : l; gl.clearColor(.10, .15, .15, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform3f(U('uLamp'), p[0]!, p[1]!, p[2]!); gl.uniform1f(U('uPow'), pow ?? (l === 'high' ? 2.5 : 1.45)); gl.uniform1f(U('uAmb'), amb ?? .1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  /** Contrast between the groove and the paper beside it: spread of brightness inside a region, against an empty strip of the same size. */
  const contrast = (id: string) => { const r = now!.regions.find(q => q.id === id)!, v = size[0] / (now!.plate.w + 48), lum = (x: number, y: number, w: number, h: number) => { const W = Math.round(w * v), H = Math.round(h * v), d = new Uint8Array(W * H * 4); gl.readPixels(Math.round((x + 24) * v), size[1] - Math.round((y + 24) * v) - H, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); const L: number[] = []; for (let i = 0; i < d.length; i += 4) L.push(d[i]! * .3 + d[i + 1]! * .59 + d[i + 2]! * .11); L.sort((a, b) => a - b); const q = (t: number) => L[Math.floor(t * (L.length - 1))]!; return (q(.97) - q(.03)) / (q(.5) + 1); }; return lum(r.x + 8, r.y + 4, r.w - 16, r.h - 14); };
  await loadFonts({ from: base });
  /** Points all over a region, also if it stands askew. */
  const spots = (r: RegionRect) => { const a = (r.rot ?? 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), out: [number, number][] = []; for (const v of [.5, .2, .8, .02, .98]) for (let i = 0; i <= 40; i++) { const x = (i / 40 * .98 - .49) * r.w, y = (v - .5) * r.h; out.push([r.x + r.w / 2 + x * c - y * n, r.y + r.h / 2 + x * n + y * c]); } return out; };
  const tests = (id: string) => {
    const doc = DOCS[id]!, fails: string[] = []; for (const i of check(doc, say)) fails.push(`${i.at * 100}% ${i.side} ${i.id}: ${i.kind} by ${i.by} "${i.text}"`);
    const flat = (t: string) => t.replace(/\s+/g, ' ').trim(), script = flat(transcribe(doc, say, { low: true })), keys = new Set<string>(); JSON.stringify(doc, (k, v) => { if (['key', 'field', 'value', 'head'].includes(k) && typeof v === 'string') keys.add(v); return v; });
    for (const k of keys) for (const line of say(k).split(/\{~\|[^}]*\}|\||\n/)) if (flat(line) && !script.includes(flat(plain(line.replace(/^([^}]*)\}/, '$1').replace(/\{[a-z]+$/, ''))))) { const all = flat(plain(say(k))); if (!script.replace(/\[[^:\]]*: ([^\]]*)\]/g, '$1').includes(all)) fails.push(`transcript lacks ${k}: ${line}`); }
    let hits = 0; for (const text of [1, 2]) for (const s of paper(doc, say, { text }).sides) for (const id of new Set(s.regions.map(r => r.id))) { if (s.regions.some(r => r.id === id && spots(r).some(([x, y]) => s.pick(x, y) === id))) hits++; else fails.push(`${text * 100}% ${s.name}: ${id} cannot be hit`); }
    return { fails, hits, script };
  };
  /** The map inside the plate must agree with the rectangles. */
  const plateHits = () => { const m = now!.plate.regions, names = new Set<string>(m.names), all = now!.regions; return [...new Set(all.map(r => r.id))].filter(id => { const want = names.has(id) ? id : id.replace(/\.\d+$/, ''); return !all.some(r => r.id === id && spots(r).some(([x, y]) => m.names[m.map[(y >> 1) * m.w + (x >> 1)]!] === want)); }); };
  Object.assign(window, { demo: { ids: Object.keys(DOCS), sides: (id: string) => paper(DOCS[id]!, say).sides.map(s => s.name), has: (k: string) => S.has(k), keys: () => [...S.keys()], regionsOf: (id: string) => paper(DOCS[id]!, say).sides.flatMap(q => q.regions.map(r => r.id)), spot: (id: string, n: string) => S.has(`${id}.${n}`) || S.keys().some(k => k.startsWith(`${id}.`) && (S.get(k) ?? '').includes(`{${n}|`)), script: (id: string) => transcribe(DOCS[id]!, say), show, lamp, contrast, tests, plateHits, regions: () => now!.regions } }); (window as { __huc?: unknown }).__huc ??= { ready: async () => {} }; const at = location.hash.slice(1); await show(DOCS[at] ? at : 'room.sample'); document.title = 'ready';
}
if (typeof document !== 'undefined') void page();
