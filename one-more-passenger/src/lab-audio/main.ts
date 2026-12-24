import tabela from '../../assets/font/TabelaDisplay.woff2';
import { DISTRICTS } from '../../tools/audio/scenarios-act4.ts';
import { SCENARIOS, type Scenario, type Stage } from '../../tools/audio/scenarios.ts';
import { airflow, AudioEngine, BUSES, lungs, type VolumeId } from '../audio/engine.ts';
import { defaults } from '../audio/sfx/catalogue.ts';
import { ACT_1, ACT_2, ACT_3, ACT_4, CHAIRS, Music, type Chair, type Scene } from '../audio/music/index.ts';
import { Sfx, SOUNDS, type Bubble, type Knead, type Leaving, type SoundInfo } from '../audio/sfx/index.ts';
import type { Squeeze } from '../audio/sfx/loops.ts';
import { browserClock } from '../engine/clock.ts';
import { css, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';

// A page for ears (T13, T14, T35, T44, T53): every sound on a pad, the band with all its moods, a shove and a belly to play with, and whole rounds. Not part of the game.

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
#shove ~ button { margin-bottom: 10px; } p ~ button, label ~ button { margin-bottom: 10px; }
#dough { position: relative; height: 230px; touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none; overflow: hidden; border-radius: 10px; background: ${css(mix(PAPER, TURQUOISE, 0.45))}; margin-bottom: 10px; }
#dough:focus-visible { outline: 3px solid ${css(TURQUOISE)}; }
#belly { position: absolute; left: 8%; right: 14%; top: 14%; bottom: 8%; background: ${css(PINK)}; border: 3px solid ${css(INK)}; border-radius: 46% 54% 38% 42%; transform-origin: 50% 100%; pointer-events: none; }
#vent { position: absolute; right: 9%; top: 42%; width: 9%; height: 44px; background: ${css(SUNFLOWER)}; border: 3px solid ${css(INK)}; border-radius: 6px 14px 14px 6px; pointer-events: none; }
.pocket { position: absolute; background: ${css(PAPER)}; border: 3px solid ${css(INK)}; border-radius: 50%; transform: translate(-50%, -50%); pointer-events: none; }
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
// The belly: knead it anywhere, and push the bubbles to the yellow vent. Knead for a while and new air gets in.

const belly = el('div', { id: 'belly' }), vent = el('div', { id: 'vent' });
const dough = el('div', { id: 'dough' }, belly, vent);
interface Pocket { x: number; y: number; size: number; el: HTMLElement }
const pockets: Pocket[] = [];
const hand = { on: false, x: 0, y: 0, speed: 0, work: 0, k: null as Knead | null, b: null as Bubble | null, p: null as Pocket | null };
let air: Leaving | null = null, airAt = 0, was = 1;
function addPocket(x: number, y: number, size: number): void {
  const p: Pocket = { x, y, size, el: el('div', { className: 'pocket' }) };
  Object.assign(p.el.style, { width: `${26 + 60 * size}px`, height: `${22 + 50 * size}px`, left: `${x * 100}%`, top: `${y * 100}%` });
  dough.append(p.el);
  pockets.push(p);
}
const onScreen = (x: number): number => 300 + 1300 * x;
function letGo(): void {
  hand.on = false;
  hand.k?.release();
  hand.b?.release();
  hand.k = hand.b = hand.p = null;
}
dough.addEventListener('pointerdown', (e) => {
  dough.setPointerCapture(e.pointerId);
  const r = dough.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  Object.assign(hand, { on: true, x, y, speed: 0 });
  hand.p = pockets.find((p) => Math.hypot((p.x - x) * r.width, (p.y - y) * r.height) < 24 + 34 * p.size) ?? null;
  if (hand.p) hand.b = sfx.bubble({ speed: 0, size: hand.p.size, x: onScreen(x) });
  else hand.k = sfx.knead({ pressure: 0.45, speed: 0, strain: lab.strain, height: 1 - y, x: onScreen(x) });
});
dough.addEventListener('pointermove', (e) => {
  if (!hand.on) return;
  const r = dough.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, d = Math.hypot(x - hand.x, y - hand.y);
  hand.speed = Math.min(1, hand.speed + d * 2.2);
  Object.assign(hand, { x, y });
  const { p } = hand;
  if (!p) {
    hand.work += d;
    if (hand.work > 3 && pockets.length < 4) {
      hand.work = 0;
      const size = audio.rng.range(0.1, 1);
      addPocket(audio.rng.range(0.15, 0.6), audio.rng.range(0.3, 0.8), size);
      sfx.pocket({ size, x: onScreen(x) });
    }
    return;
  }
  Object.assign(p, { x: Math.min(0.84, Math.max(0.12, x)), y: Math.min(0.88, Math.max(0.2, y)) });
  Object.assign(p.el.style, { left: `${p.x * 100}%`, top: `${p.y * 100}%` });
  if (p.x > 0.8 && Math.abs(p.y - 0.52) < 0.2) {
    hand.b?.release(true);
    hand.b = hand.p = null;
    hand.on = false;
    p.el.remove();
    pockets.splice(pockets.indexOf(p), 1);
    air = sfx.pfft({ size: p.size, through: 'vent', x: 1600 });
    airAt = audio.now;
    was = 1 + 0.16 * p.size;
  }
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) dough.addEventListener(t, letGo);
addPocket(0.35, 0.6, 0.35);
addPocket(0.55, 0.45, 0.9);

const rounds: HTMLButtonElement[] = [];
function rounder(text: string, id: string): HTMLButtonElement {
  const b = el('button', { textContent: text });
  b.addEventListener('click', () => {
    sfx.silence(0.1);
    toy = false;
    ear.at = ear.to = 0;
    sfx.dive({ depth: 0 });
    playing = SCENARIOS[id]!;
    if (playing.music) {
      band(null);
      pick(playing.song ?? ACT_1, []);
    }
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
const seaside = rounder('A round of Act II, band and effects (66 s)', 'dough');
const change = rounder('From Act I to Act II (60 s)', 'arrive');
const within = rounder('A round of Act III, in and out, bands and effects (64 s)', 'belly');
const another = rounder('From Act II to Act III (56 s)', 'arrive-3');
const downtown = rounder('A round of Act IV, band and effects (72 s)', 'city');
const avenue = rounder('From Act III to Act IV (51 s)', 'arrive-4');
const tour = rounder('Ten districts, four bars each (2 min)', 'districts');
const faster = rounder('The wedding band gets faster (42 s)', 'wedding-4');
const thinner = rounder('The city empties (84 s)', 'thin-4');
const theEnd = rounder('The ending, with the first of the credits (58 s)', 'ending');
const names = rounder('The credits (2 min)', 'credits');

// Act III: where the ear is, and how the small buses are

const ear = { at: 0, to: 0, fill: 0.5, strain: 0, third: false, inner: false };
const depthOf = slider('ear', 0, 2, 0, 0.01, (v) => void (ear.at = ear.to = v));
const go = (to: number): void => void (ear.to = Math.min(2, Math.max(0, to)));
/** As in the game: 0.9 s down, 0.7 s up, and it can turn round on the way. */
function walk(dt: number): void {
  if (ear.at !== ear.to) {
    const d = ear.to - ear.at, step = dt / (d > 0 ? 0.9 : 0.7);
    ear.at = Math.abs(d) <= step ? ear.to : ear.at + Math.sign(d) * step;
    const [input, out] = [depthOf.querySelector('input')!, depthOf.querySelector('output')!];
    input.value = `${ear.at}`;
    out.textContent = ear.at.toFixed(2);
  }
  const u = ear.at - Math.floor(Math.min(ear.at, 1.999));
  sfx.dive({ depth: Math.floor(Math.min(ear.at, 1.999)) + u * u * (3 - 2 * u) });
}
const inside = (): { fill: number; strain: number }[] => (ear.inner ? [{ fill: ear.fill, strain: ear.strain }, ...(ear.third ? [{ fill: ear.fill, strain: ear.strain }] : [])] : []);

// Act IV: which district, and how much of the city has gone

const PLACES = Object.keys(DISTRICTS);
const town = { district: PLACES[0]!, gone: 0.1 };
const cityNow = (): { district: string; gone: number } | object => (songNow === ACT_4 ? town : {});
let songNow = ACT_1;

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
  else music.set({ scene, fill: tune.fill, strain: tune.strain, inside: inside(), ...cityNow() });
}
/** Which song; `intro` as for `music.play`. */
const SONGS = [ACT_1, ACT_2, ACT_3, ACT_4];
const songs = SONGS.map((song, i) => {
  const b = el('button', { textContent: `Act ${['I', 'II', 'III', 'IV'][i]}` });
  b.addEventListener('click', () => pick(song));
  return b;
});
function pick(song: typeof ACT_1, intro?: Parameters<Music['play']>[1]): void {
  music.play(song, intro);
  ear.inner = song === ACT_3;
  songNow = song;
  songs.forEach((b, i) => b.classList.toggle('on', song === SONGS[i]));
}
songs[0]!.classList.add('on');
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
  const call = (over: Record<string, unknown> = {}): unknown => info.id === 'dive' ? go(p['depth'] as number) : (sfx[info.id] as (p: unknown) => unknown).call(sfx, { ...p, ...more, x: lab.x, ...over });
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
    let h: { set(p: Record<string, number>): void; release(through?: boolean): void } | null = null;
    // The harder, the longer: up to the force on the slider.
    held(b, () => {
      h = call() as typeof h;
      live = () => h?.set(p as Record<string, number>);
    }, () => ((live = null), h?.release(true)));
  } else if (info.kind === 'state') {
    const off = (): void => {
      if (!live) return;
      live = null;
      b.classList.remove('on');
      if (info.id === 'motor') sfx.motor(null);
      else if (info.id === 'dive') go(0);
      else call({ strain: 0, people: 0, off: true });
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
  el('h2', { textContent: 'The dough' }),
  el('div', { className: 'top' },
    el('div', { className: 'box' }, dough),
    el('div', { className: 'box' }, el('p', { textContent: 'Knead the belly: hold and move, fast or slow, high or low. After a while air gets in. Take a bubble and push it to the yellow vent. The belly sinks with the sound, and waits when it waits.' }), seaside, change)),
  el('h2', { textContent: 'The bus in the bus' }),
  el('div', { className: 'top' },
    el('div', { className: 'box' },
      el('div', { className: 'row' }, does('In', () => go(Math.floor(ear.to) + 1)), does('Out', () => go(Math.ceil(ear.to) - 1)), does('Burst in there', () => {
        sfx.burst({ people: 30, level: 1 });
        sfx.shaken({ shock: 0.16, delay: 0.05 });
        music.stumble(1);
      }), does('A whole pile of folds', () => {
        for (let k = 0; k < 10; k++) sfx.fold({ tight: audio.rng.next(), size: audio.rng.next(), streak: k, delay: 0.1 + k * 0.7 });
      })),
      depthOf, el('p', { textContent: 'Press In and Out quickly one after the other: it is one movement, and it may turn round anywhere. Sounds with a level belong to that bus; go there to hear them near.' })),
    el('div', { className: 'box' }, slider('full', 0, 1, ear.fill, 0.01, (v) => void (ear.fill = v)), slider('strain', 0, 1, 0, 0.01, (v) => void (ear.strain = v)),
      (() => {
        const c = el('input', { type: 'checkbox' });
        c.addEventListener('change', () => void (ear.third = c.checked));
        return el('label', {}, 'third', c);
      })(), within, another)),
  el('h2', { textContent: 'The city' }),
  el('div', { className: 'top' },
    el('div', { className: 'box' }, el('p', { textContent: 'The band of Act IV has a colour for every district: choose Act IV and Boarding below, then a district here. It gets thinner as the city empties.' }),
      (() => {
        const s = el('select', {}, ...PLACES.map((d) => el('option', { textContent: d })));
        s.addEventListener('change', () => void (town.district = s.value));
        return el('label', {}, 'district', s);
      })(), slider('gone', 0, 1, town.gone, 0.005, (v) => void (town.gone = v)), tour, faster, thinner),
    el('div', { className: 'box' }, el('p', { textContent: 'The ending needs a quiet room.' }), avenue, downtown, theEnd, names)),
  el('h2', { textContent: 'The band' }),
  el('div', { className: 'top' },
    el('div', { className: 'box' }, el('div', { className: 'row' }, ...songs, does('Flourish of Act II', () => (pick(ACT_2, ['open']), band('board')))), el('div', { className: 'row' }, ...sceneButtons), el('div', { className: 'beats' }, ...beats), where,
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
  if (hand.on) {
    hand.speed *= Math.exp(-dt / 0.09);
    hand.k?.set({ speed: hand.speed, pressure: 0.45 + 0.4 * hand.speed, strain: lab.strain, height: 1 - hand.y, x: onScreen(hand.x) });
    hand.b?.set({ speed: hand.speed, near: Math.max(0, (hand.x - 0.4) / 0.4), x: onScreen(hand.x) });
  }
  if (air) {
    const t = audio.now - airAt - audio.latency, f = air.flow(t);
    belly.style.transform = `scale(${1 + 0.012 * f * Math.sin(t * 190)}, ${1 + (was - 1) * (1 - air.gone(t))})`;
    vent.style.transform = `translate(${4 * f * Math.sin(t * 150)}px, ${-7 * f}px)`;
    if (t > air.length) air = null;
  } else belly.style.transform = hand.k ? `scale(${1 + 0.02 * hand.speed}, ${0.97 - 0.02 * hand.speed})` : '';
  if (!stage) walk(dt);
  if (stage) {
    if (stage.t < playing.seconds) playing.frame(stage);
    else {
      for (const r of rounds) r.classList.remove('on');
      if (playing.music) music.end();
      stage = null;
      ear.at = audio.depth;
      ear.to = 0;
    }
  } else if (toy) {
    sfx.crowd({ people: lab.people, mood: Math.max(0, lab.strain * 1.4 - 0.5) });
    sfx.kettle({ strain: Math.max(0, (lab.strain - 0.6) / 0.4) });
    sfx.tremble({ strain: Math.max(0, (lab.strain - 0.7) / 0.3) });
  }
  if (tune.scene && !(stage && playing.music)) music.set({ fill: tune.fill, strain: tune.strain, scream: tune.scream, inside: inside(), ...cityNow() });
  const s = audio.stats();
  calm.textContent = lab.strain >= 0.98 ? 'Too many: let it burst' : 'Everybody out';
  said.textContent = `${s.state === 'silent' ? 'Click anything to start the sound' : `Sound ${s.state}`}. ${s.voices} voices, ${s.nodes} nodes. ` +
    `Takes made: ${Math.round(s.made * 100)}% in ${s.cost} ms. Aboard ${lab.people}, strain ${lab.strain.toFixed(2)}, streak ${lab.streak}.`;
});
clock.start();
Object.assign(window, { __lab: { audio, sfx, music, clock, lab, ear } });
