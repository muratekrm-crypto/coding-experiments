import tabela from '../../assets/font/TabelaDisplay.woff2';
import { SCENARIOS, type Stage } from '../../tools/audio/scenarios.ts';
import { airflow, AudioEngine, BUSES, lungs, type VolumeId } from '../audio/engine.ts';
import { defaults } from '../audio/sfx/catalogue.ts';
import { Sfx, SOUNDS, type SoundInfo } from '../audio/sfx/index.ts';
import type { Squeeze } from '../audio/sfx/loops.ts';
import { browserClock } from '../engine/clock.ts';
import { css, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';

// A page for ears (T13): every sound on a pad, a shove to play with, and one whole round. Not part of the game.

const audio = new AudioEngine().listen();
const sfx = new Sfx(audio);
const clock = browserClock();

const root = document.getElementById('game')!;
const style = document.createElement('style');
style.textContent = `
@font-face { font-family: Tabela; src: url(${tabela}); }
#game { overflow: auto; background: ${css(PAPER)}; color: ${css(INK)}; font: 14px/1.35 system-ui, sans-serif; }
main { max-width: 1240px; margin: 0 auto; padding: 20px 20px 60px; }
h1, h2 { font-family: Tabela, sans-serif; font-weight: 400; margin: 0; }
h1 { font-size: 40px; line-height: 1.1; } h2 { font-size: 25px; margin: 28px 0 10px; }
p { margin: 6px 0 14px; max-width: 75ch; }
.top { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(280px, 1fr); gap: 16px; }
.box, .pad { background: ${css(mix(PAPER, SUNFLOWER, 0.22))}; border: 3px solid ${css(INK)}; border-radius: 14px; padding: 12px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(218px, 1fr)); gap: 12px; }
button { font: 19px Tabela, sans-serif; color: ${css(INK)}; background: ${css(SUNFLOWER)}; border: 3px solid ${css(INK)}; border-radius: 12px; padding: 9px 12px;
  width: 100%; cursor: pointer; box-shadow: 0 4px 0 ${css(INK)}; touch-action: none; user-select: none; -webkit-user-select: none; }
button:hover { background: ${css(mix(SUNFLOWER, PAPER, 0.3))}; }
button.down, button.on { transform: translateY(4px); box-shadow: none; background: ${css(TOMATO)}; color: ${css(PAPER)}; }
button:focus-visible, input:focus-visible, select:focus-visible { outline: 3px solid ${css(TURQUOISE)}; outline-offset: 2px; }
.about { margin: 9px 0 6px; font-size: 13px; }
label { display: grid; grid-template-columns: 62px 1fr 40px; gap: 8px; align-items: center; min-height: 26px; font-size: 13px; }
label output { text-align: right; font-variant-numeric: tabular-nums; }
input[type=range] { width: 100%; accent-color: ${css(TOMATO)}; margin: 0; } select { font: inherit; grid-column: 2 / 4; } input[type=checkbox] { justify-self: start; }
#shove { font-size: 30px; height: 150px; position: relative; overflow: hidden; margin-bottom: 12px; }
#shove i { position: absolute; left: 0; bottom: 0; width: 100%; height: 100%; background: ${css(PINK)}; transform-origin: bottom; }
#shove i.out { background: ${css(TURQUOISE)}; } #shove b { position: relative; font-weight: 400; }
#shove ~ button { margin-bottom: 10px; }
#state { font-variant-numeric: tabular-nums; min-height: 38px; }
@media (max-width: 720px) { .top { grid-template-columns: 1fr; } }`;
document.head.append(style);

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}
function slider(text: string, min: number, max: number, value: number, step: number, on: (v: number) => void): HTMLLabelElement {
  const out = el('output', { textContent: `${value}` });
  const input = el('input', { type: 'range', min: `${min}`, max: `${max}`, step: `${step}` });
  input.value = `${value}`;
  input.addEventListener('input', () => {
    out.textContent = `${+Number(input.value).toFixed(2)}`;
    on(Number(input.value));
  });
  return el('label', {}, text, input, out);
}
/** A button that knows when it is held, by mouse, finger or Space/Enter. */
function held(b: HTMLButtonElement, down: () => void, up: () => void): void {
  let on = false;
  const set = (v: boolean): void => {
    if (v === on) return;
    on = v;
    b.classList.toggle('down', v);
    (v ? down : up)();
  };
  b.addEventListener('pointerdown', (e) => {
    b.setPointerCapture(e.pointerId);
    set(true);
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'] as const) b.addEventListener(t, () => set(false));
  b.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault();
    set(true);
  });
  b.addEventListener('keyup', () => set(false));
}

// The shove toy

const lab = { strain: 0.2, people: 12, streak: 0, x: 960, perSecond: 0 };
let push: { h: Squeeze | null; t: number } | null = null;
let stage: Stage | null = null;
let toy = false;
const said = el('div', { id: 'state' });
const lung = el('i');
const shove = el('button', { id: 'shove' }, lung, el('b', { textContent: 'Hold to shove' }));
held(shove, () => {
  toy = true;
  push = { h: sfx.squeeze({ force: 0.08, strain: lab.strain, x: 700 }), t: 0 };
}, () => {
  if (!push) return;
  push.h?.release(true);
  const { phase, exhale } = audio.breath, force = Math.min(1, push.t / 0.6);
  // Perfect: let go within the first half of the exhale. Good: anywhere on it.
  const p = (phase - exhale) / (1 - exhale);
  if (p >= 0) {
    lab.streak = p < 0.5 ? lab.streak + 1 : 0;
    sfx.pop({ grade: p < 0.5 ? 'perfect' : 'good', streak: lab.streak, x: 700 });
    lab.strain = Math.min(1, lab.strain + 0.03);
  } else {
    lab.streak = 0;
    sfx.thud({ force: 0.4 + 0.6 * force, x: 700 });
    lab.strain = Math.min(1, lab.strain + 0.09);
  }
  sfx.ripple({ x: 700, force });
  lab.people += 1;
  push = null;
});
const calm = el('button', { textContent: 'Everybody out' });
calm.addEventListener('click', () => {
  if (lab.strain >= 0.98) sfx.burst({ people: lab.people });
  sfx.silence(lab.strain >= 0.98 ? 0 : 0.3);
  Object.assign(lab, { strain: 0.2, people: 12, streak: 0 });
  toy = false;
  stage = null;
  round.classList.remove('on');
  for (const s of states) s.off();
});
const round = el('button', { textContent: 'Play a whole round (40 s)' });
round.addEventListener('click', () => {
  sfx.silence(0.1);
  toy = false;
  const start = clock.time;
  const s: Stage = {
    t: 0, dt: 0, audio, sfx, mem: { start },
    at: (x) => s.t >= x && s.t - s.dt < x,
    every: (gap, from = 0, to = 1e9) => s.t >= from && s.t <= to && Math.floor((s.t - from) / gap) !== Math.floor((s.t - s.dt - from) / gap),
  };
  stage = s;
  round.classList.add('on');
});

// Pads

const states: { off(): void }[] = [];
function pad(info: SoundInfo): HTMLElement {
  const p = defaults(info), more: Record<string, unknown> = {};
  const call = (over: Record<string, unknown> = {}): unknown => (sfx[info.id] as (p: unknown) => unknown).call(sfx, { ...p, ...more, x: lab.x, ...over });
  const b = el('button', { textContent: info.label, title: info.id });
  b.dataset['sound'] = info.id;
  const knobs = Object.entries(info.params).map(([key, k]) => {
    if (k.kind === 'number') return slider(key, k.min, k.max, k.value, k.step ?? 0.01, (v) => ((p[key] = v), live?.()));
    if (k.kind === 'flag') {
      const c = el('input', { type: 'checkbox', checked: k.value });
      c.addEventListener('change', () => void (p[key] = c.checked));
      return el('label', {}, key, c);
    }
    const s = el('select', {}, ...k.options.map((o) => el('option', { textContent: o, selected: o === k.value })));
    s.addEventListener('change', () => (s.value === 'anyone' ? delete p[key] : void (p[key] = s.value)));
    return el('label', {}, key, s);
  });
  let live: (() => void) | null = null;
  if (info.kind === 'hold') {
    let h: Squeeze | null = null;
    // The harder, the longer: up to the force on the slider.
    held(b, () => {
      h = call() as Squeeze | null;
      live = () => h?.set({ force: p['force'] as number, strain: p['strain'] as number, size: p['size'] as number });
    }, () => ((live = null), h?.release(true)));
  } else if (info.kind === 'state') {
    const off = (): void => {
      if (!live) return;
      live = null;
      b.classList.remove('on');
      if (info.id === 'motor') sfx.motor(null);
      else call({ strain: 0, people: 0 });
    };
    b.addEventListener('click', () => {
      if (live) return off();
      live = () => void call();
      live();
      b.classList.add('on');
    });
    states.push({ off });
  } else if (info.id === 'coin') {
    // Runs up by itself, as a payout does.
    b.addEventListener('pointerdown', () => call());
    b.addEventListener('click', () => {
      p['step'] = ((p['step'] as number) + 1) % 40;
      const input = knobs[0]!.querySelector('input')!;
      input.value = `${p['step'] as number}`;
      input.dispatchEvent(new Event('input'));
    });
  } else if (info.id === 'press') held(b, () => call({ down: true }), () => call({ down: false }));
  else {
    b.addEventListener('pointerdown', () => call());
    b.addEventListener('keydown', (e) => (e.code === 'Space' || e.code === 'Enter') && !e.repeat && call());
  }
  return el('div', { className: 'pad' }, b, el('div', { className: 'about', textContent: info.about }), ...knobs);
}

const vol = (id: VolumeId): HTMLElement => slider(id, 0, 1, audio.volume(id), 0.01, (v) => audio.setVolume(id, v));
root.append(el('main', {},
  el('h1', { textContent: 'Sound lab' }),
  el('p', { textContent: 'Pads play on press; hold the squeeze; engine, crowd, kettle and tremble switch on and off. Headphones and laptop speakers, please: both.' }),
  el('div', { className: 'top' },
    el('div', { className: 'box' }, shove, round, calm,
      el('p', { textContent: 'Pink rises: they breathe in, a shove thuds. Turquoise falls: they breathe out, a shove pops. Early on the turquoise is perfect, and perfect ones in a row climb.' })),
    el('div', { className: 'box' }, said, vol('master'), ...BUSES.map(vol),
      slider('muffle', 0, 1, 0, 0.01, (v) => audio.muffle(v)), slider('place', 0, 1920, 960, 10, (v) => void (lab.x = v)),
      slider('breath', 1.2, 5, 2.4, 0.1, (v) => void (audio.breath.period = v)))),
  ...[...new Set(SOUNDS.map((s) => s.group))].flatMap((g) => [el('h2', { textContent: g }), el('div', { className: 'grid' }, ...SOUNDS.filter((s) => s.group === g).map(pad))]),
));

let phase = 0;
clock.onFrame((dt) => {
  const b = audio.breath;
  phase = (phase + dt / b.period) % 1;
  audio.update({ time: clock.time, breath: { phase } });
  lung.style.transform = `scaleY(${lungs(b)})`;
  lung.classList.toggle('out', airflow(b) < 0);
  if (push) {
    push.t += dt;
    push.h?.set({ force: Math.min(1, 0.08 + push.t / 0.6), strain: lab.strain });
  }
  if (stage) {
    stage.dt = dt;
    stage.t += dt;
    const sc = SCENARIOS['shift']!;
    if (stage.t < sc.seconds) sc.frame(stage);
    else round.classList.remove('on'), (stage = null);
  } else if (toy) {
    sfx.crowd({ people: lab.people, mood: Math.max(0, lab.strain * 1.4 - 0.5) });
    sfx.kettle({ strain: Math.max(0, (lab.strain - 0.6) / 0.4) });
    sfx.tremble({ strain: Math.max(0, (lab.strain - 0.7) / 0.3) });
  }
  const s = audio.stats();
  calm.textContent = lab.strain >= 0.98 ? 'Too many: let it burst' : 'Everybody out';
  said.textContent = `${s.state === 'silent' ? 'Click anything to start the sound' : `Sound ${s.state}`}. ${s.voices} voices, ${s.nodes} nodes. ` +
    `Takes made: ${Math.round(s.made * 100)}% in ${s.cost} ms. Aboard ${lab.people}, strain ${lab.strain.toFixed(2)}, streak ${lab.streak}.`;
});
clock.start();
Object.assign(window, { __lab: { audio, sfx, clock, lab } });
