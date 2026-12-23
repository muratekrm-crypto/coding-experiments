/**
 * A stand-in for the game, only to prove the tools: a card that can be dragged and turned over, a button, a line to write on,
 * a lamp, a scratch that shows only in low light, a transcript. It offers the same test hooks as the game (docs/engine.md, section 4).
 */
export {};
type Side = 'front' | 'back'; type Lamp = 'high' | 'low';
interface State { x: number; y: number; side: Side; lamp: Lamp; count: number; word: string; day: string }
const START: State = { x: 960, y: 640, side: 'front', lamp: 'high', count: 0, word: '', day: 'd01' }, KEY = 'fixture-save';
const remember = (s?: State) => { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else return JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null; } catch { /* no storage here */ } return null; };
const errors: string[] = [], cv = document.createElement('canvas'), g = cv.getContext('2d')!; document.body.append(cv);
let st: State = remember() ?? { ...START }, tx = st.x, ty = st.y, grab: [number, number] | null = null, by = false, last = 0, now = 0, pressed = -999, dirty = true, shown: null | (() => void) = null;

// plates, drawn in a worker; without one the card stays plain
const plates = new Map<string, ImageBitmap>(), waiting = new Set(['front', 'back']); let done = () => {}; const loaded = new Promise<void>(r => { done = r; });
async function worker() { const url = new URL('worker.js', import.meta.url); try { return new Worker(url); } catch { return new Worker(URL.createObjectURL(await (await fetch(url)).blob())); } }
worker().then(w => { w.onmessage = e => { plates.set(e.data.id, e.data.b); waiting.delete(e.data.id); dirty = true; if (!waiting.size) done(); }; for (const id of waiting) w.postMessage({ id, w: 420, h: 280 }); }).catch(e => { errors.push(String(e)); done(); });

function fit() { cv.width = innerWidth; cv.height = innerHeight; dirty = true; }
const scale = () => Math.min(innerWidth / 1920, innerHeight / 1080), stage = (e: MouseEvent): [number, number] => { const s = scale(); return [(e.clientX - (innerWidth - 1920 * s) / 2) / s, (e.clientY - (innerHeight - 1080 * s) / 2) / s]; };
function card(x: number, y: number, side: Side, lamp: Lamp) {
  const p = plates.get(side); if (p) g.drawImage(p, x - 210, y - 140); else { g.fillStyle = '#c9b98d'; g.fillRect(x - 210, y - 140, 420, 280); }
  if (lamp === 'low' && side === 'back') { g.strokeStyle = '#15141d'; g.lineWidth = 9; g.beginPath(); g.moveTo(x - 60, y - 40); g.lineTo(x + 50, y + 45); g.moveTo(x + 50, y - 40); g.lineTo(x - 60, y + 45); g.stroke(); }
}
function draw() {
  dirty = false; const s = scale(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#15141d'; g.fillRect(0, 0, cv.width, cv.height); g.setTransform(s, 0, 0, s, (innerWidth - 1920 * s) / 2, (innerHeight - 1080 * s) / 2);
  if (shown) return shown();
  g.fillStyle = st.lamp === 'high' ? '#4b5d60' : '#26343a'; g.fillRect(0, 0, 1920, 500); g.fillStyle = '#5e4a35'; g.fillRect(0, 500, 1920, 580);
  card(st.x, st.y, st.side, st.lamp); g.fillStyle = '#d6cbaa'; g.fillRect(100, 600, 260, 90); g.fillRect(1500, 600, 340, 90); g.fillStyle = '#15141d'; g.font = '34px serif'; g.fillText(`Bell ${st.count}`, 120, 657); g.fillText(st.word || '…', 1520, 657);
}
function step(ms: number, show = true) { now += ms; if (grab || Math.hypot(tx - st.x, ty - st.y) > .5) { const k = 1 - Math.exp(-ms / 60); st.x += (tx - st.x) * k; st.y += (ty - st.y) * k; dirty = true; if (Math.hypot(tx - st.x, ty - st.y) <= .5) { st.x = tx; st.y = ty; remember(st); } } if (dirty && show) draw(); }
const idle = () => Math.hypot(tx - st.x, ty - st.y) <= .5, touch = () => { dirty = true; remember(st); };
function set(s: State) { st = { ...START, ...s }; tx = st.x; ty = st.y; shown = null; touch(); }

const over = (x: number, y: number) => Math.abs(x - st.x) < 210 && Math.abs(y - st.y) < 140;
addEventListener('pointerdown', e => { const [x, y] = stage(e); if (e.button === 2) return void (st.lamp = st.lamp === 'high' ? 'low' : 'high', touch()); if (over(x, y)) grab = [x - st.x, y - st.y]; else if (x > 100 && x < 360 && y > 600 && y < 690) { st.count++; touch(); } });
addEventListener('pointermove', e => { const [x, y] = stage(e); cv.style.cursor = over(x, y) ? 'grab' : 'default'; if (grab) { tx = x - grab[0]; ty = y - grab[1]; } }); addEventListener('pointerup', () => { grab = null; });
addEventListener('pointerdown', e => { const again = now - pressed < 350; pressed = again ? -999 : now; if (again && e.button === 0 && over(...stage(e))) { st.side = st.side === 'front' ? 'back' : 'front'; touch(); } }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('wheel', e => { st.count += Math.sign(e.deltaY); touch(); });
addEventListener('keydown', e => { if (e.key === 'Backspace') st.word = st.word.slice(0, -1); else if (e.key.length === 1) st.word += e.key; else return; touch(); }); addEventListener('resize', fit); fit();

const loop = (t: number) => { if (by) return; step(Math.min(50, t - last)); last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
if (location.hash.includes('test')) Object.assign(window, { __huc: {
  ready: () => loaded.then(() => { if (dirty) draw(); }), step: (ms: number, show?: boolean) => { by = true; step(ms, show); }, idle, errors,
  jump: (day: string) => set({ ...START, day }), state: () => ({ ...st }), load: (s: State) => set(s), text: () => `Bell ${st.count}\nWritten: ${st.word}\nThe card shows its ${st.side}.\nDay ${st.day}`,
  catalogue: () => ({ plates: ['test.card', 'test.back'], things: [{ id: 'test.card', sides: ['front', 'back'] }], people: [{ id: 'nobody', moods: ['calm', 'proud'] }] }),
  show: async (kind: string, id: string, o: { side?: string; lamp?: Lamp; mood?: string } = {}) => {
    await loaded; shown = () => { g.fillStyle = o.lamp === 'low' ? '#26343a' : '#4b5d60'; g.fillRect(0, 0, 1920, 1080); if (kind === 'people') { g.fillStyle = '#d6a988'; g.beginPath(); g.ellipse(960, 540, 160, o.mood === 'proud' ? 260 : 220, 0, 0, 7); g.fill(); } else card(960, 540, (o.side ?? (id.endsWith('back') ? 'back' : 'front')) as Side, o.lamp ?? 'high'); }; draw();
    return kind === 'people' ? [760, 260, 400, 560] : [730, 380, 460, 320];
  },
} });
