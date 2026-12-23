/** Every sound by hand, the room by its weather, and a typical minute at the desk rendered into a file. */
import { audioIds, createAudio, type Bus, type Mat } from '../src/audio/index.ts';
import cues from '../src/audio/cues.json';

const MATS: Mat[] = ['paper', 'card', 'cloth', 'leather', 'wood', 'metal', 'tin', 'silver', 'glass', 'china', 'rubber', 'keys', 'wicker', 'feather'], ON: Mat[] = ['wood', 'paper', 'cloth'];
const audio = createAudio(), said = Object.fromEntries(Object.values(cues).map(c => [c.key, c.text]));
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', to: HTMLElement = document.body) => { const e = document.createElement(tag); e.textContent = text; to.append(e); return e; };
const style = make('style', `body{font:14px/1.5 sans-serif;background:#f3efe6;color:#222;padding:16px 24px;height:auto}button{margin:2px;padding:3px 9px;font:inherit;background:#fff;border:1px solid #999;border-radius:3px;cursor:pointer}h2{font-size:15px;margin:14px 0 4px}td{padding:0 10px 0 0}.pad{display:inline-block;width:210px;height:44px;margin:3px;background:#dfd6c3;border:1px solid #999;line-height:44px;text-align:center;user-select:none;touch-action:none}label{margin-right:16px}#line{position:sticky;top:0;background:#222;color:#fff;padding:4px 10px;min-height:22px}`, document.head); style.id = 'style';
addEventListener('pointerdown', () => audio.unlock(), true); addEventListener('keydown', () => audio.unlock(), true);

const line = make('div', 'Click anything. Captions appear here.'); line.id = 'line'; audio.onCaption(k => { line.textContent = `[${said[k] ?? k}]`; });
const row = (title: string) => { make('h2', title); return make('div'); }, button = (text: string, to: HTMLElement, fn: (e: MouseEvent) => void) => { const b = make('button', text, to); b.onclick = fn; return b; };

const set = row('Room and levels'), state = { weather: 'rain', hour: 16, view: 'hall' };
const choice = (name: 'weather' | 'hour' | 'view', values: (string | number)[]) => { const l = make('label', name + ' ', set), s = make('select', '', l); for (const v of values) make('option', String(v), s); s.value = String(state[name]); s.onchange = () => { Object.assign(state, { [name]: name === 'hour' ? Number(s.value) : s.value }); audio.room(state); }; };
choice('weather', ['overcast', 'rain', 'heavy rain', 'wind', 'fog']); choice('hour', [9, 12, 16, 19, 22]); choice('view', ['hall', 'desk', 'shelves', 'window', 'door']); button('start the room', set, () => audio.room(state));
for (const b of ['all', 'hands', 'room', 'music'] as Bus[]) { const l = make('label', b + ' ', set), i = make('input', '', l); i.type = 'range'; i.max = '1'; i.step = '.01'; i.value = '1'; i.oninput = () => audio.volume(b, Number(i.value)); }

const table = make('table', '', row('Materials: take, and put, slide, tap on wood, paper, cloth'));
for (const m of MATS) { const tr = make('tr', '', table); make('td', m, tr); button('take', make('td', '', tr), () => audio.touch(m, 'take')); for (const how of ['put', 'slide', 'tap'] as const) { const td = make('td', '', tr); for (const on of ON) button(`${how} · ${on}`, td, () => audio.touch(m, how, on)); } }

const pads = row('Held sounds: move the pointer over a field, faster is louder. Ticking, purring and the line follow the height');
for (const id of audioIds.hold) { const p = make('div', id, pads); p.className = 'pad'; const steady = ['watch.tick', 'cat.purr', 'phone.line'].includes(id); p.onpointermove = e => audio.hold(id, steady ? 1 - e.offsetY / 44 : Math.min(1, Math.hypot(e.movementX, e.movementY) / 22), { stay: steady }); p.onpointerleave = () => audio.hold(id, 0); }

const pencil = row('Pencil'); let lift = () => {}; for (const t of ['Two buckles.', 'A brown leather case, two buckles, one replaced.', 'He says he left it on the 9.40. The tram was late, and it was raining, and he had a letter to read.']) button(t, pencil, () => { lift(); lift = audio.write(t, t.length * 62); }); button('lift', pencil, () => lift());
const whole = row('Several together'); for (const id of audioIds.together) button(id, whole, () => audio.play(id)); button('stamp: ink, down, up', whole, () => { audio.play('stamp.ink'); audio.play('stamp.down', { delay: 520 }); audio.play('stamp.up', { delay: 760 }); }); button('bell sticks, then rings', whole, () => { audio.play('bell.dull'); audio.play('bell.clear', { delay: 800 }); });
const groups = new Map<string, string[]>(); for (const id of audioIds.play) { const k = id.includes('.') ? id.split('.')[0]! : 'other'; groups.set(k, [...(groups.get(k) ?? []), id]); }
const every = row('Every single id. Left third of a button soft, right third hard'); for (const ids of groups.values()) { const d = make('div', '', every); for (const id of ids) button(id, d, e => { const u = e.offsetX / (e.currentTarget as HTMLElement).offsetWidth; audio.play(id, { force: u < .33 ? .25 : u > .66 ? 1 : .7 }); }); }

/** A typical minute: rain, somebody comes, a case is opened, the pencil writes, the tube, the telephone, the stamp. Returns 16 bit PCM in base64 and the captions. */
async function minute(sec = 66) {
  const SR = 44100, ctx = new OfflineAudioContext(2, sec * SR, SR), a = createAudio({ context: ctx, seed: 9 }), captions: string[] = [], steps: [number, () => void][] = []; await a.load(); a.onCaption(k => captions.push(`${ctx.currentTime.toFixed(1)} s  ${said[k]}`));
  const at = (t: number, fn: () => void) => steps.push([t, fn]), move = (from: number, to: number, id: string, top = .8, stay = false) => { for (let t = from; t < to; t += .02) { const u = (t - from) / (to - from); at(t, () => a.hold(id, stay ? top : top * Math.sin(Math.PI * u) ** .7 * (.75 + .25 * Math.sin(t * 17)), { stay })); } at(to, () => a.hold(id, 0)); };
  at(0, () => a.room({ weather: 'rain', hour: 16, view: 'hall' })); for (let t = 2; t < sec; t += 2) at(t + .001, () => a.pump());
  at(1, () => a.play('person.in')); at(5.6, () => a.play('bell.dull')); at(6.5, () => a.play('bell.clear')); at(8.6, () => a.touch('leather', 'put', 'wood', { force: .85 })); at(9.6, () => a.play('buckle')); at(10.4, () => a.play('clasp.open'));
  at(11.4, () => a.touch('paper', 'take')); move(11.6, 12.5, 'paper.slide'); at(12.55, () => a.touch('paper', 'put', 'cloth')); at(13.3, () => a.play('paper.unfold')); at(15, () => a.write('A brown leather case, two buckles, one replaced.', 3000));
  at(19, () => a.room({ weather: 'rain', hour: 16, view: 'desk' })); move(19.4, 20.9, 'turn', .9); at(21.3, () => a.touch('leather', 'tap')); at(22.2, () => a.play('key.turn')); at(23.2, () => a.play('tin.open')); at(24.2, () => a.touch('silver', 'take')); at(25.1, () => a.touch('silver', 'put', 'cloth'));
  at(26.4, () => a.play('watch.open')); move(26.6, 29.8, 'watch.tick', .7, true); at(29.9, () => a.play('watch.close')); at(31, () => a.play('lamp.on')); move(32, 33.2, 'lamp.arm', .7); at(33.3, () => a.play('lamp.put'));
  at(35, () => a.play('drawer.open')); at(36.1, () => a.play('coins')); at(37.1, () => a.play('drawer.close')); at(38.6, () => a.play('page.turn')); at(39.6, () => a.play('page.turn')); at(41, () => a.play('tube.come')); at(43.6, () => a.play('paper.unfold'));
  at(46, () => a.play('phone.ring')); at(48.9, () => a.play('phone.lift')); move(49.2, 53, 'phone.line', .7, true); at(50, () => a.write('No umbrella with a duck. She is sure.', 2200)); at(53.1, () => a.play('phone.down'));
  at(54.6, () => a.play('stamp.ink')); at(55.2, () => a.play('stamp.down', { force: .9 })); at(55.45, () => a.play('stamp.up')); at(56.6, () => a.touch('card', 'put')); at(57.6, () => a.play('cat.meow')); at(58.8, () => a.play('person.out'));
  // The offline context stops only at multiples of 128 samples and only once at each.
  const by = new Map<number, (() => void)[]>(); for (const [t, fn] of steps) { const k = Math.round(t * SR / 128) * 128 / SR; by.set(k, [...(by.get(k) ?? []), fn]); } for (const [t, fns] of by) { if (!t) fns.forEach(f => f()); else void ctx.suspend(t).then(() => { fns.forEach(f => f()); void ctx.resume(); }); }
  const b = await ctx.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1), pcm = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { pcm[i * 2] = Math.round(l[i]! * 32767); pcm[i * 2 + 1] = Math.round(r[i]! * 32767); }
  const bytes = new Uint8Array(pcm.buffer); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return { pcm: btoa(s), rate: SR, captions };
}
Object.assign(window, { minute, audio });
const bottom = row('A typical minute'); const go = button('render and play', bottom, async () => { go.disabled = true; const { pcm, rate } = await minute(), raw = Uint8Array.from(atob(pcm), c => c.charCodeAt(0)), head = new DataView(new ArrayBuffer(44)), w = (o: number, s: string) => [...s].forEach((c, i) => head.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); head.setUint32(4, 36 + raw.length, true); w(8, 'WAVEfmt '); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 2, true); head.setUint32(24, rate, true); head.setUint32(28, rate * 4, true); head.setUint16(32, 4, true); head.setUint16(34, 16, true); w(36, 'data'); head.setUint32(40, raw.length, true); const p = make('audio', '', bottom); p.controls = true; p.src = URL.createObjectURL(new Blob([head.buffer, raw], { type: 'audio/wav' })); void p.play(); go.disabled = false; });
