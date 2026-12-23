/**
 * Everybody at the hatch, on the real stage. Click = next mood, wheel or up and down = lamp higher or lower, the pointer carries the lamp,
 * space = speak. Under the pointer stands the name of the region. #sidney shows one person in all moods, one after the other.
 * For demo/people.steps.mjs the page offers __huc.people: contact sheets and measurements.
 */
import { clock } from '../src/core/clock.ts';
import { hooks } from '../src/core/hooks.ts';
import { PEOPLE } from '../src/people/index.ts';
import { Figure } from '../src/people/figure.ts';
import { frame, type Look, type Place } from '../src/people/person.ts';
import { Kit, rect, type PlateDef } from '../src/render/kit.ts';
import { pack } from '../src/render/pack.ts';
import { definePlates } from '../src/render/registry.ts';
import { Stage, type Rect } from '../src/render/stage.ts';
import { HIGH, LOW } from '../src/desk/lamp.ts';
import { hands, POSES, studies } from './people-studies.ts';

definePlates({
  ...studies, ...hands,
  'people.hall': { w: 1920, h: 520, density: 1, draw(k) { const s = rect(0, 0, 1920, 520); k.form(s, { ink: '#34484a', cut: 'air', top: 0, bevel: 0, ang: 158 }); } },
  'people.counter': { w: 1920, h: 580, density: 1, draw(k) { const s = rect(0, 0, 1920, 580); k.form(s, { ink: '#6d4a33', cut: 'wood', top: 0, bevel: 0, ang: 0 }).grain(s, 'wood', 1.4); k.form(rect(0, 0, 1920, 16), { ink: '#7d583d', cut: 'wood', base: 2, top: 12, bevel: 7, ang: 0 }); k.line('M0 17H1920', 4); } },
});

interface Cell { id: string; mood?: string; lamp?: keyof typeof LAMPS; blink?: number; say?: number; /** Patches with other switches than their own, or none at all. */ note?: string }
const X = 905, Y = 500;
/** Places of the lamp: at home, over the head, low in front of the hands, and from both sides. */
const LAMPS = { home: { x: 1290, y: 420, ...HIGH }, high: { x: 905, y: -160, ...HIGH }, low: { x: 960, y: 690, ...LOW, z: 200 }, left: { x: 470, y: 330, ...LOW, z: 240 }, right: { x: 1350, y: 260, ...LOW, z: 220 } };

if (typeof document !== 'undefined') {
  document.body.style.cssText = 'margin:0;height:100vh;overflow:hidden;background:#0c0b10';
  const stage = new Stage({ worker: 'worker.js', modules: [import.meta.url], budget: 3e8 }), all = Object.values(PEOPLE);
  stage.picture('hall', 'people.hall', { x: 960, y: 260, order: 0 }); stage.picture('counter', 'people.counter', { x: 960, y: 790, order: 0 });
  const one = location.hash.slice(1), list = PEOPLE[one] ? [PEOPLE[one]] : all, own = list.map((p, i) => new Figure(stage, p, { x: PEOPLE[one] ? X : 960 + (i - (list.length - 1) / 2) * 590, order: 100 + i * 20 }));

  // — by hand —
  const tag = Object.assign(document.createElement('div'), { textContent: '' }); tag.style.cssText = 'position:fixed;left:16px;bottom:12px;color:#e9dfc8;font:20px Georgia,serif'; document.body.append(tag);
  const near = (x: number) => own.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)); let talk = 0;
  stage.canvas.onpointermove = e => { const p = stage.toStage(e.clientX, e.clientY); stage.lamp.x = p.x; stage.lamp.y = p.y; const h = stage.pick(p.x, p.y, { layers: ['person', 'counter'] }); tag.textContent = h?.picture?.name ? `${h.picture.name}, ${near(p.x).mood}: ${h.region || '—'}` : ''; stage.invalidate(); };
  stage.canvas.onclick = e => { const f = near(stage.toStage(e.clientX, e.clientY).x), m = f.def.moods; void f.pose(m[(m.indexOf(f.mood) + 1) % m.length]!); };
  const lift = (d: number) => { stage.lamp.z = Math.max(90, Math.min(1000, stage.lamp.z + d)); stage.invalidate(); }; stage.canvas.onwheel = e => lift(-e.deltaY / 2);
  addEventListener('keydown', e => { if (e.key === 'ArrowUp') lift(60); if (e.key === 'ArrowDown') lift(-60); if (e.key === ' ' && !talk) { let n = 0; talk = window.setInterval(() => { own.forEach(f => f.say(n > 16 ? -1 : [0, 1, 2, 1, 0, 2, -1][n % 7]!)); if (n++ > 16) { clearInterval(talk); talk = 0; } }, 110); } });

  // — for the steps —
  const paper = document.createElement('canvas'), ctx = paper.getContext('2d', { willReadFrequently: true })!; paper.id = 'sheet'; paper.style.cssText = 'position:absolute;left:0;top:0;display:none'; document.body.append(paper);
  const blank = (w: number, h: number, color: string) => { paper.width = w; paper.height = h; paper.style.display = 'block'; ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); };
  const write = (t: string, x: number, y: number, size = 17, color = '#e9dfc8') => { ctx.fillStyle = color; ctx.font = `${size}px Georgia, serif`; ctx.fillText(t, x, y); };
  let guest: Figure | null = null;
  /** Puts one person alone at the hatch, in the game's own place. */
  const stand = async (c: Cell) => {
    for (const f of own.splice(0)) f.drop(); if (guest?.def.id !== c.id) { guest?.drop(); guest = new Figure(stage, PEOPLE[c.id]!, { mood: c.mood ?? PEOPLE[c.id]!.moods[0]! }); } await guest.pose(c.mood ?? guest.def.moods[0]!); guest.blink(c.blink ?? -1); guest.say(c.say ?? -1);
    Object.assign(stage.lamp, LAMPS[c.lamp ?? 'home']); await stage.plates.ready(); await stage.plates.ready();
  };
  /** Draws only a part of the stage, at once, so that the picture can be copied. */
  const print = ([x, y, w, h]: Rect): Rect => {
    const r = stage.renderer, f = stage.canvas.clientWidth / 1920, H = stage.canvas.clientHeight; r.setScissorTest(true); let k = 0;
    clock.step(0, false); // with the clock in our hand the stage keeps its full density
    do { k = stage.canvas.width; r.setScissor(x * f, H - (y + h) * f, w * f, h * f); stage.invalidate(); stage.draw(); } while (k !== stage.canvas.width); r.setScissorTest(false); k /= 1920; return [x * k, y * k, w * k, h * k];
  };
  /** The silhouette of a plate, black. */
  const cutOut = (p: Place, d = PEOPLE[p.plate.split('.')[0]!]!.plates[p.plate]!) => { const k = new Kit(d.w, d.h, 1, p.plate), c = k.col; d.draw(k, p.v ?? {}); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#15141d'; c.fillRect(0, 0, k.pw, k.ph); return { c: c.canvas, at: d.at, w: d.w, h: d.h }; };

  /** How strong a colour is, 0..255, if it is a red: hue within 15° of 0. */
  const redness = (r: number, g: number, b: number) => { const m = Math.min(g, b); return r > g && r > b && Math.abs(60 * (g - b) / (r - m)) <= 15 ? r - m : 0; };

  const people = {
    list: () => all.map(p => ({ id: p.id, moods: p.moods, regions: p.regions, plates: Object.keys(p.plates), blink: p.patches.blink.frames.length, speech: p.patches.speech.frames.length })),
    /** A contact sheet: a part of the stage for each cell. */
    async sheet(cells: Cell[], o: { cols?: number; from?: Rect; scale?: number } = {}) {
      const { cols = Math.min(4, cells.length), from = [605, -10, 600, 640], scale = 1 } = o, w = Math.round(from[2] * scale), h = Math.round(from[3] * scale); blank(w * cols, h * Math.ceil(cells.length / cols), '#0c0b10');
      for (const [i, c] of cells.entries()) { await stand(c); const x = (i % cols) * w, y = Math.floor(i / cols) * h; ctx.imageSmoothingQuality = 'high'; const p = print(from); ctx.drawImage(stage.canvas, ...p, x, y, w, h); if (scale >= .8) write(c.note ?? [c.id, c.mood ?? '', c.lamp && c.lamp !== 'home' ? c.lamp : '', c.blink != null ? `blink ${c.blink + 1}` : '', c.say != null ? `mouth ${c.say + 1}` : ''].filter(Boolean).join(' · '), x + 12, y + h - 12); }
      return [paper.width, paper.height];
    },
    /** Heads drawn with the helpers alone, under the lamp at home and a low one. */
    async studies() {
      for (const f of own.splice(0)) f.drop(); guest?.drop(); guest = null; const ids = Object.keys(studies), w = 320, h = 400; blank(w * 6, h * 2, '#0c0b10'); const pics = ids.map((id, i) => stage.picture('person', id, { x: 160 + i * w, y: 250, order: 5, light: 1.5 }));
      stage.layers.counter.root.visible = false; for (const [j, l] of (['home', 'low'] as const).entries()) for (let i = 0; i < 6; i++) { for (const p of pics) p.set({ light: l === 'low' ? 3.4 : 1.5 }); Object.assign(stage.lamp, LAMPS[l]); stage.lamp.x += 160 + i * w - X; await stage.plates.ready(); const p = print([i * w, 50, w, h]); ctx.drawImage(stage.canvas, ...p, i * w, j * h, w, h); }
      stage.layers.counter.root.visible = true; for (const p of pics) p.drop(); return [paper.width, paper.height];
    },
    /** All poses of a hand on the counter, bare and gloved. */
    async hands() {
      for (const f of own.splice(0)) f.drop(); guest?.drop(); guest = null; const n = POSES.length, w = Math.floor(1920 / n), h = 220; blank(w * n, h * 2, '#0c0b10'); Object.assign(stage.lamp, LAMPS.home);
      for (const [j, id] of ['study.bare', 'study.glove'].entries()) { const pics = POSES.map((p, i) => stage.picture('counter', `${id}.${p}.r`, { x: (i + .5) * w, y: 610, order: 5 })); await stage.plates.ready(); await stage.plates.ready(); const p = print([0, 500, w * n, h]); ctx.drawImage(stage.canvas, ...p, 0, j * h, w * n, h); for (const q of pics) q.drop(); }
      for (const [i, p] of POSES.entries()) write(p, i * w + 12, h - 10); return [paper.width, paper.height];
    },
    /** Everybody in every mood as a flat black shape. */
    async silhouettes(scale = .5) {
      const cols = Math.max(...all.map(p => p.moods.length)), w = 600 * scale, h = 640 * scale; blank(w * cols, h * all.length, '#e9dfc8');
      for (const [j, p] of all.entries()) for (const [i, m] of p.moods.entries()) for (const q of p.layout[m]!) { const o = cutOut(q); ctx.save(); ctx.beginPath(); ctx.rect(i * w, j * h, w, h); ctx.clip(); ctx.translate((i + .5) * w, j * h + 510 * scale); ctx.scale(scale, scale); if (!q.front) { ctx.beginPath(); ctx.rect(-300, -510, 600, 510); ctx.clip(); } ctx.translate(q.x, q.y); ctx.rotate((q.rot ?? 0) * Math.PI / 180); ctx.drawImage(o.c, -o.at[0], -o.at[1], o.w, o.h); ctx.restore(); }
      return [paper.width, paper.height];
    },
    /** Asks the stage itself what lies under every fourth px. Paints the answer when `draw` is set. */
    async regions(id: string, mood: string, draw = false) {
      await stand({ id, mood }); const x0 = 605, y0 = -10, w = 600, h = 640, step = draw ? 4 : 5, seen: Record<string, { n: number; x: number; y: number }> = {}, names = PEOPLE[id]!.regions; if (draw) { blank(w * 2, h, '#0c0b10'); const p = print([x0, y0, w, h]); ctx.drawImage(stage.canvas, ...p, 0, 0, w, h); ctx.drawImage(stage.canvas, ...p, w, 0, w, h); }
      for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { const g = stage.pick(x0 + x, y0 + y, { layers: ['person', 'counter'] }); if (g?.picture?.name !== id) continue; const r = g.region, s = (seen[r] ??= { n: 0, x: 0, y: 0 }); s.n++; s.x += x; s.y += y; if (draw) { ctx.fillStyle = r ? `hsla(${names.indexOf(r) * 137 % 360} 75% ${45 + names.indexOf(r) % 3 * 12}% / .75)` : 'rgba(255,255,255,.9)'; ctx.fillRect(w + x, y, step, step); } }
      for (const [n, s] of Object.entries(seen)) { s.x /= s.n; s.y /= s.n; if (draw && n) write(n, w + s.x - 20, s.y + 5, 15, '#fff'); } return seen;
    },
    /**
     * Seams along the edge of every frame of the patches, as differences of small fields of 4 × 4 px, 0..255.
     * `mean` and `worst`: against a patch that was drawn with the switches of the mood itself. That is what the drawing does wrong, and it should be nothing.
     * `grain`: that patch against the bare head. The hand's small breaks in the lines fall elsewhere on a small plate; nobody but the renderer can change that.
     */
    async seams(id: string, mood: string, lamp: keyof typeof LAMPS) {
      const out: { what: string; mean: number; worst: number; at: string; grain: number }[] = [], box: Rect = [680, -40, 450, 440]; await stand({ id, mood, lamp }); type Px = Uint8ClampedArray;
      const grab = (): Px => { const p = print(box), c = new OffscreenCanvas(box[2], box[3]), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(stage.canvas, ...p, 0, 0, box[2], box[3]); return g.getImageData(0, 0, box[2], box[3]).data; }, bare = grab(), def = PEOPLE[id]!, head = def.layout[mood]!.find(p => p.plate === def.head)!;
      for (const kind of ['blink', 'speech'] as const) {
        const { frames } = def.patches[kind], n = frames.length, d = def.plates[def.patches[kind].plate]!, [a, b, c, e] = d.show!, t = (head.rot ?? 0) * Math.PI / 180, co = Math.cos(t), si = Math.sin(t), shot = async (i: number) => { await stand({ id, mood, lamp, [kind === 'blink' ? 'blink' : 'say']: i }); return grab(); };
        const edge = (p: Px, q: Px) => {
          let sum = 0, m = 0, worst = 0, where = ''; const at = (u: number, v: number) => { const X0 = X + head.x + (u - d.at[0]) * co - (v - d.at[1]) * si - box[0], Y0 = Y + head.y + (u - d.at[0]) * si + (v - d.at[1]) * co - box[1]; let s = 0; for (let y = -2; y < 2; y++) for (let x = -2; x < 2; x++) { const j = (Math.round(Y0 + y) * box[2] + Math.round(X0 + x)) * 4; s += p[j]! + p[j + 1]! + p[j + 2]! - q[j]! - q[j + 1]! - q[j + 2]!; } s = Math.abs(s) / 48; sum += s; m++; if (s > worst) { worst = s; where = `${Math.round(u - a)},${Math.round(v - b)} of ${c - a} × ${e - b}`; } };
          for (let u = a; u <= c; u += 2) { at(u, b); at(u, e); } for (let v = b; v <= e; v += 2) { at(a, v); at(c, v); } return { mean: sum / m, worst, at: where };
        };
        frames.push({}); const own = await shot(n); frames.pop(); const grain = edge(own, bare).mean;
        for (let i = 0; i < n; i++) out.push({ what: `${id} ${mood} ${lamp} ${kind} ${i + 1}`, ...edge(await shot(i), own), grain });
      } return out;
    },
    /**
     * Red px in the last sheet: hue within 15° of 0, and a colour one can see. `dull` are the ones that are nearly grey: where a line of the black, which is a little violet,
     * is thinner than a px beside skin, the mixture has that hue. The approved portrait has them too.
     */
    red() { const d = ctx.getImageData(0, 0, paper.width, paper.height).data; let n = 0, dull = 0, at = ''; for (let i = 0; i < d.length; i += 4) { const c = redness(d[i]!, d[i + 1]!, d[i + 2]!); if (c >= 48) { n++; at ||= `${(i / 4) % paper.width},${Math.floor(i / 4 / paper.width)} rgb ${d[i]} ${d[i + 1]} ${d[i + 2]}`; } else if (c >= 12) dull++; } return { n, dull: dull / d.length * 4, at }; },
    /** The same for the flat inks of every plate in every mood, before any black is cut: the most frequent ones that are red. */
    inks(id: string) {
      const out: string[] = [], p = PEOPLE[id]!; for (const [name, d] of Object.entries(p.plates)) for (const mood of p.moods) {
        const k = new Kit(d.w, d.h, 1, name); d.draw(k, { mood }); const q = k.col.getImageData(0, 0, k.pw, k.ph).data, n = new Map<number, number>(); for (let i = 0; i < q.length; i += 4) if (q[i + 3] === 255 && redness(q[i]!, q[i + 1]!, q[i + 2]!) >= 16) { const c = q[i]! << 16 | q[i + 1]! << 8 | q[i + 2]!; n.set(c, (n.get(c) ?? 0) + 1); }
        for (const [c, m] of n) if (m > 12) out.push(`${name} ${mood}: ${m} px of #${c.toString(16).padStart(6, '0')}`);
      } return out;
    },
    /** Drawing time of every plate in this page at density 1: the best of a few, and the very first one. */
    times(id: string, rounds = 4) { const out: Record<string, { first: number; best: number }> = {}; for (const [name, d] of Object.entries(PEOPLE[id]!.plates)) { const v: Look = { mood: PEOPLE[id]!.moods[0]! }, t: number[] = []; for (let i = 0; i < rounds; i++) { const a = performance.now(), k = new Kit(d.w, d.h, 1, name); (d as PlateDef<Look>).draw(k, v); pack(k); t.push(performance.now() - a); } out[name] = { first: t[0]!, best: Math.min(...t) }; } return out; },
  };
  hooks.add({ people, demo: { stage, own } });
}
