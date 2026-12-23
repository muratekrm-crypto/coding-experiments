import tabela from '../../assets/font/TabelaDisplay.woff2';
import { SCENARIOS, type Scenario, type Stage } from '../../tools/audio/scenarios.ts';
import { airflow, AudioEngine, BUSES, lungs, type VolumeId } from '../audio/engine.ts';
import { defaults } from '../audio/sfx/catalogue.ts';
import { CHAIRS, Music, type Chair, type Scene } from '../audio/music/index.ts';
import { Sfx, SOUNDS, type SoundInfo } from '../audio/sfx/index.ts';
import type { Squeeze } from '../audio/sfx/loops.ts';
import { browserClock } from '../engine/clock.ts';
import { css, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';

// A page for ears (T13, T14): every sound on a pad, the band with all its moods, a shove to play with, and whole rounds. Not part of the game.

const audio = new AudioEngine().listen();
const sfx = new Sfx(audio);
const music = new Music(audio);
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
.row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; } .row button { width: auto; flex: 1 0 auto; font-size: 17px; padding: 7px 11px; }
.beats { display: grid; grid-template-columns: repeat(9, 1fr); gap: 4px; height: 44px; margin: 4px 0 8px; } .beats i { background: ${css(mix(PAPER, INK, 0.12))}; border-radius: 6px; }
.beats i:nth-child(n+7) { background: ${css(mix(PAPER, TURQUOISE, 0.35))}; } .beats i.on { background: ${css(TOMATO)}; }
.chairs { display: flex; flex-wrap: wrap; gap: 4px 14px; } .chairs label { display: flex; min-height: 0; gap: 5px; }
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
let playing: Scenario = SCENARIOS['shift']!;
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
  music.streak(lab.streak);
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
  for (const r of rounds) r.classList.remove('on');
  for (const s of states) s.off();
});
const rounds: HTMLButtonElement[] = [];
function rounder(text: string, id: string): HTMLButtonElement {
  const b = el('button', { textContent: text });
  b.addEventListener('click', () => {
    sfx.silence(0.1);
    toy = false;
    playing = SCENARIOS[id]!;
    if (playing.music) band(null);
    stage = {
      t: 0, dt: 0, audio, sfx, music, mem: {},
      at: (x) => stage!.t >= x && stage!.t - stage!.dt < x,
      every: (gap, from = 0, to = 1e9) => stage!.t >= from && stage!.t <= to && Math.floor((stage!.t - from) / gap) !== Math.floor((stage!.t - stage!.dt - from) / gap),
    };
    for (const r of rounds) r.classList.toggle('on', r === b);
  });
  rounds.push(b);
  return b;
}
const round = rounder('Play a whole round (40 s)', 'shift');
const evening = rounder('The band in two minutes, with effects', 'evening');
const bare = rounder('The same without effects', 'band');

// The band

const tune = { scene: null as Scene | null, fill: 0.4, strain: 0, streak: 0, scream: false, solo: new Set<Chair>() };
const SCENES: [Scene | null, string][] = [[null, 'Silence'], ['title', 'Title'], ['board', 'Boarding'], ['ride', 'Riding'], ['shop', 'Garage']];
const sceneButtons = SCENES.map(([id, text]) => {
  const b = el('button', { textContent: text });
  b.addEventListener('click', () => band(id));
  return b;
});
function band(scene: Scene | null): void {
  tune.scene = scene;
  SCENES.forEach(([id], i) => sceneButtons[i]!.classList.toggle('on', id === scene));
  if (scene === null) music.end();
  else music.set({ scene, fill: tune.fill, strain: tune.strain });
}
const does = (text: string, fn: () => void): HTMLButtonElement => {
  const b = el('button', { textContent: text });
  b.addEventListener('click', fn);
  return b;
};
const perfect = does('Perfect shove', () => (tune.streak++, music.streak(tune.streak), sfx.pop({ grade: 'perfect', streak: tune.streak })));
const miss = does('Bad shove', () => ((tune.streak = 0), music.streak(0), sfx.thud({})));
const pay = does('Pull away', () => {
  sfx.horn();
  band('ride');
  music.payout();
});
const crash = does('Burst', () => {
  sfx.burst({ people: 40 });
  music.burst();
  tune.streak = 0;
});
const cry = el('button', { textContent: 'Last chance (hold)' });
held(cry, () => (sfx.scream({ people: 40 }), (tune.scream = true)), () => (tune.scream = false));
const beats = Array.from({ length: 9 }, () => el('i'));
const where = el('div', { textContent: ' ' });
const solos = CHAIRS.map((c) => {
  const box = el('input', { type: 'checkbox' });
  box.addEventListener('change', () => {
    if (box.checked) tune.solo.add(c);
    else tune.solo.delete(c);
    music.solo(tune.solo.size ? [...tune.solo] : null);
  });
  return el('label', {}, box, c);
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
    el('div', { className: 'box' }, shove, calm, round,
      el('p', { textContent: 'Pink rises: they breathe in, a shove thuds. Turquoise falls: they breathe out, a shove pops. Early on the turquoise is perfect, and perfect ones in a row climb.' })),
    el('div', { className: 'box' }, said, vol('master'), ...BUSES.map(vol),
      slider('muffle', 0, 1, 0, 0.01, (v) => audio.muffle(v)), slider('place', 0, 1920, 960, 10, (v) => void (lab.x = v)),
      slider('breath', 1.2, 5, 2.4, 0.1, (v) => void (audio.breath.period = v)))),
  el('h2', { textContent: 'The band' }),
  el('div', { className: 'top' },
    el('div', { className: 'box' }, el('div', { className: 'row' }, ...sceneButtons), el('div', { className: 'beats' }, ...beats), where,
      el('p', { textContent: 'One bar is one breath. The last three boxes are the long beat: shove when it lights up, or shut your eyes and wait for the big drum.' }), evening, bare),
    el('div', { className: 'box' },
      slider('full', 0, 1, tune.fill, 0.01, (v) => void (tune.fill = v)), slider('strain', 0, 1, 0, 0.01, (v) => void (tune.strain = v)),
      el('div', { className: 'row' }, perfect, miss, pay, crash, cry), el('div', { className: 'chairs' }, 'Only:', ...solos))),
  ...[...new Set(SOUNDS.map((s) => s.group))].flatMap((g) => [el('h2', { textContent: g }), el('div', { className: 'grid' }, ...SOUNDS.filter((s) => s.group === g).map(pad))]),
));

let phase = 0;
clock.onFrame((dt) => {
  const b = audio.breath;
  if (stage) {
    stage.dt = dt;
    stage.t += dt;
    const own = playing.breath?.(stage.t);
    if (own) {
      phase = own.phase!;
      b.period = own.period!;
    } else phase = (phase + dt / b.period) % 1;
  } else phase = (phase + dt / b.period) % 1;
  audio.update({ time: clock.time, breath: { phase } });
  lung.style.transform = `scaleY(${lungs(b)})`;
  lung.classList.toggle('out', airflow(b) < 0);
  const m = music.stats();
  beats.forEach((e, i) => e.classList.toggle('on', i === Math.floor(phase <= b.exhale ? (phase / b.exhale) * 6 : 6 + ((phase - b.exhale) / (1 - b.exhale)) * 3)));
  where.textContent = m.section ? `Part ${m.section}, bar ${m.at + 1}. ${m.notes} notes in the air.` : `Instruments made: ${Math.round(m.made * 100)}% in ${m.cost} ms.`;
  if (push) {
    push.t += dt;
    push.h?.set({ force: Math.min(1, 0.08 + push.t / 0.6), strain: lab.strain });
  }
  if (stage) {
    if (stage.t < playing.seconds) playing.frame(stage);
    else {
      for (const r of rounds) r.classList.remove('on');
      if (playing.music) music.end();
      stage = null;
    }
  } else if (toy) {
    sfx.crowd({ people: lab.people, mood: Math.max(0, lab.strain * 1.4 - 0.5) });
    sfx.kettle({ strain: Math.max(0, (lab.strain - 0.6) / 0.4) });
    sfx.tremble({ strain: Math.max(0, (lab.strain - 0.7) / 0.3) });
  }
  if (tune.scene && !(stage && playing.music)) music.set({ fill: tune.fill, strain: tune.strain, scream: tune.scream });
  const s = audio.stats();
  calm.textContent = lab.strain >= 0.98 ? 'Too many: let it burst' : 'Everybody out';
  said.textContent = `${s.state === 'silent' ? 'Click anything to start the sound' : `Sound ${s.state}`}. ${s.voices} voices, ${s.nodes} nodes. ` +
    `Takes made: ${Math.round(s.made * 100)}% in ${s.cost} ms. Aboard ${lab.people}, strain ${lab.strain.toFixed(2)}, streak ${lab.streak}.`;
});
clock.start();
Object.assign(window, { __lab: { audio, sfx, music, clock, lab } });
