/** Bench page for the band and the radio: pieces, players, dial, and the score that goes along. */
import { Loop } from '../app/loop.ts';
import { AudioGraph } from '../audio/graph.ts';
import type { Spot } from '../audio/graph.ts';
import { TUNES, Music, seats } from '../audio/music/music.ts';
import type { Performance } from '../audio/music/player.ts';
import { RadioSet } from '../audio/music/radio.ts';
import type { Note } from '../audio/music/score.ts';
import { BAND_OUTPUTS } from '../audio/music/take.ts';
import type { Deed, Move, PartId } from '../audio/music/take.ts';
import { OLD_SONG } from '../content/music/old-song.ts';
import { SKETCHES } from '../content/music/sketches.ts';
import { STATIONS } from '../content/music/stations.ts';
import { installTestApi, provide } from '../test/api.ts';
import { Strip } from './engine-strip.ts';

const find = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no #${id}`);
  return element as T;
};

const EAR: Spot = [0, 1.6, 0];
const AHEAD: Spot = [0, 0, -1];
const SEATS = seats([0, 1.25, 0], AHEAD);
const SHELF: Spot = [1.15, 1.75, -0.75];

const graph = new AudioGraph();
graph.listen(EAR, AHEAD);
graph.place('shop');
const music = new Music(graph);
const speaker = graph.voice('radio', { spots: { radio: SHELF } });

const NAMES: Readonly<Record<PartId, string>> = { saz: 'Bağlama', reed: 'Clarinet', bass: 'Bass', organ: 'Organ', drum: 'Darbuka', metal: 'Spanners' };
const players = new Set<PartId>(BAND_OUTPUTS);
let evening = 1;

/** What the band plays now. `since` in milliseconds of the page. */
let now: { title: string; score: string; show: Performance; since: number } | null = null;

const seconds = (): number => (now ? (performance.now() - now.since) / 1000 : 0);

function play(title: string, score: string, from = 0): void {
  power(false);
  const show = music.play(score, { seed: evening, spots: SEATS, parts: [...players], from });
  now = { title, score, show, since: performance.now() - from * 1000 };
  form();
}

function stop(): void {
  music.stop();
  now = null;
  form();
}

/** The very first press also has to wake the sound. */
function sounding(act: () => void): void {
  if (graph.state === 'running') act();
  else void graph.unlock().then(act);
}

function press(text: string, act: () => void, into: HTMLElement): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', () => sounding(act));
  into.append(button);
  return button;
}

const pieces = find('pieces');
press('Title, four seconds', () => play('Title', TUNES.title), pieces);
press('The theme', () => play('The theme', TUNES.theme), pieces);
press('The theme, slowly', () => play('The theme, slowly', TUNES.slow), pieces);
press('The old song in the studio', () => play('The old song', OLD_SONG), pieces);
press('Stop', stop, pieces);

for (const part of BAND_OUTPUTS) {
  const button = press(NAMES[part], () => {
    if (!players.delete(part)) players.add(part);
    button.setAttribute('aria-pressed', String(players.has(part)));
    if (now) play(now.title, now.score, seconds());
  }, find('players'));
  button.setAttribute('aria-pressed', 'true');
}

function sayEvening(): void {
  find('which').textContent = `Evening ${evening}. The same notes, played by the same people on another day.`;
}
find('evening').addEventListener('click', () => sounding(() => {
  evening++;
  sayEvening();
  if (now) play(now.title, now.score);
}));
sayEvening();

// Single notes and strokes.

const LA = 246.9;
const RE = LA * 2 ** (-702 / 1200);
const SOL = LA * 2 ** (-204 / 1200);
const at = (time: number, move: Move): Deed => ({ at: time, ...move });
const pluck = (time: number, course: number, hz: number, force = 0.75): Deed =>
  at(time, { do: 'pluck', who: 'saz', course, hz, force, place: 0.13, up: false });
const fret = (time: number, hz: number, slow: number, force: number): Deed =>
  at(time, { do: 'fret', who: 'saz', course: 0, hz, seconds: slow, force });
const blow = (time: number, hz: number, slide: number, scoop: number, force: number, swell: number): Deed =>
  at(time, { do: 'blow', hz, force, slide, scoop, shake: 30, swell });

const NOTES: [name: string, seconds: number, deeds: Deed[]][] = [
  ['Bağlama, open strings', 9, [pluck(0, 1, RE), pluck(2, 2, SOL), pluck(4, 0, LA)]],
  ['A stroke over all', 5, [pluck(0, 1, RE, 0.5), pluck(0.0075, 2, SOL, 0.5), pluck(0.015, 0, LA, 0.85)]],
  ['Soft to hard', 5, [0.12, 0.35, 0.6, 0.8, 1].map((force, i) => pluck(i * 0.6, 0, (LA * 4) / 3, force))],
  ['Hammered on, pulled off', 4, [pluck(0, 0, LA), fret(0.3, LA * 2 ** (152 / 1200), 0.002, 0.6), fret(0.5, LA, 0.002, 0.5), fret(0.7, LA * 2 ** (152 / 1200), 0.002, 0.6), fret(0.9, LA, 0.002, 0.5)]],
  ['Slide', 4, [pluck(0, 0, LA * 2 ** (608 / 1200)), ...[702, 792, 854, 884].map((cents, i) => fret(0.14 + 0.03 * i, LA * 2 ** (cents / 1200), 0.007, 0))]],
  ['Clarinet, one breath', 5, [blow(0, 330, 0.02, 60, 0.35, 1), at(2.6, { do: 'breathe' })]],
  ['Clarinet climbs an octave', 5, [blow(0, 247, 0.02, 60, 0.5, 0.6), blow(1, 494, 0.45, 0, 0.75, 0.4), at(3, { do: 'breathe' })]],
  ['Bass', 5, [55, 61.7, 73.4, 82.4].map((hz, i) => at(i * 0.7, { do: 'pluck', who: 'bass', course: i < 2 ? 1 : 2, hz, force: 0.65, place: 0.22, up: false }))],
  ['Organ', 4, [218, 261.6, 327].map((hz) => at(0, { do: 'press', hz, force: 0.6, seconds: 2.4 }))],
];
for (const [name, long, deeds] of NOTES) press(name, () => {
  stop();
  power(false);
  music.take({ deeds, seconds: long, mix: { saz: 1.6, reed: 1.3, bass: 1.5, organ: 1.3 } }, SEATS);
}, find('notes'));

const STROKES = {
  Düm: 'dum', Tek: 'tek', Ka: 'ka', Slap: 'slap', Nail: 'flick', 'Small spanner': 'small', 'Big spanner': 'big',
  Tray: 'tray', Spoons: 'spoon', 'Tea glass': 'glass', 'Finger snap': 'snap',
} as const;
for (const [name, stroke] of Object.entries(STROKES)) press(name, () => {
  stop();
  music.take({ deeds: [0, 0.45, 0.9].map((time, i) => at(time, { do: 'strike', stroke, force: 0.5 + 0.2 * i })), seconds: 2.5, mix: { drum: 1.6, metal: 1.8 } }, SEATS);
}, find('strokes'));

for (const { name, score } of SKETCHES) press(name, () => play(name, score), find('sketches'));

// The radio.

const dial = find<HTMLInputElement>('dial');
const knob = find<HTMLInputElement>('knob');
const powerButton = find('power');
const radio = new RadioSet({ seed: 7, dial: Number(dial.value), volume: 0, send: (params) => speaker.set(params) });
let on = false;

function power(wanted: boolean): void {
  if (wanted === on) return;
  on = wanted;
  if (on) stop();
  powerButton.textContent = on ? 'Switch it off' : 'Switch it on';
  powerButton.setAttribute('aria-pressed', String(on));
  radio.turn(on ? Number(knob.value) : 0);
}
powerButton.addEventListener('click', () => sounding(() => power(!on)));

for (const { name, dial: place } of STATIONS) {
  const mark = document.createElement('span');
  mark.textContent = name;
  mark.style.left = `${place * 100}%`;
  find('marks').append(mark);
}

const fill = (input: HTMLInputElement): void => input.style.setProperty('--fill', `${Number(input.value) * 100}%`);
dial.addEventListener('input', () => {
  radio.tune(Number(dial.value));
  sounding(() => power(true));
});
knob.addEventListener('input', () => {
  fill(knob);
  if (on) radio.turn(Number(knob.value));
});
fill(knob);

const rod = find('rod');
const listening = (held: boolean): void => {
  radio.hush(held);
  rod.classList.toggle('held', held);
};
rod.addEventListener('pointerdown', () => listening(true));
rod.addEventListener('keydown', (event) => { if (event.key === ' ' || event.key === 'Enter') listening(true); });
for (const event of ['pointerup', 'pointercancel', 'keyup', 'blur'] as const) addEventListener(event, () => listening(false));
find('skip').addEventListener('click', () => radio.tick(60));

const clock = (time: number): string => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

function air(): string {
  if (!on) return 'Off. The stations play on all the same.';
  const what = radio.onAir;
  if (!what) return 'Between the stations.';
  return what.piece ? `${what.station.name}: ${what.piece.title}, at ${clock(what.at)}` : `${what.station.name} is silent for another ${clock(what.left)}. That is on purpose.`;
}

// The stand with the score.

function written({ pitches, length, marks }: Note): string {
  const tones = pitches.map(({ letter, sign, octave }) => letter + sign + (octave > 0 ? "'" : ',').repeat(Math.abs(octave)));
  const name = tones.length > 1 ? `[${tones.join(' ')}]` : tones[0] ?? 'z';
  return marks.replace(/[^~^*=]/g, '') + name + (length === 1 ? '' : length) + marks.replace(/[~^*=]/g, '');
}

const lines = new Map<PartId, readonly [HTMLElement, HTMLElement]>();
for (const part of BAND_OUTPUTS) {
  const cells = ['part', 'bar', 'bar next'].map((kind) => Object.assign(document.createElement('div'), { className: kind }));
  cells[0]!.textContent = NAMES[part];
  find('lines').append(...cells);
  lines.set(part, [cells[1]!, cells[2]!]);
}

let shown = '';
function form(): void {
  shown = '';
  find('form').replaceChildren(...(now ? now.show.bars.filter(({ index }) => index === 0).map(({ section }) =>
    Object.assign(document.createElement('span'), { textContent: section.name })) : ['The score stands here while the band plays.']));
  find('lines').hidden = !now;
}
form();

/** The bar that sounds, with the note that sounds in red, and the one after it. */
function stand(): void {
  if (!now) return;
  const { bars, take } = now.show;
  const time = seconds() - graph.latency;
  if (time > take.seconds) {
    stop();
    return;
  }
  const k = bars.findLastIndex(({ start }) => start <= Math.max(0, time));
  const bar = bars[k]!;
  const eighth = Math.max(0, bar.eighths.findLastIndex((start) => start <= time));
  if (shown === `${k} ${eighth}`) return;
  shown = `${k} ${eighth}`;
  const nth = bars.slice(0, k + 1).filter(({ index }) => index === 0).length - 1;
  [...find('form').children].forEach((name, i) => name.classList.toggle('here', i === nth));
  for (const [part, cells] of lines) [bar, bars[k + 1]].forEach((shownBar, i) => {
    const notes = shownBar && players.has(part) ? shownBar.section.parts.get(part)?.[shownBar.index] ?? [] : [];
    cells[i]!.replaceChildren(...notes.flatMap((note) => {
      const word = note.stroke || written(note);
      if (i === 1 || eighth < Math.floor(note.at) || eighth >= note.at + note.length) return [`${word} `];
      const red = document.createElement('i');
      red.textContent = word;
      return [red, ' '];
    }));
  });
}

const volume = find<HTMLInputElement>('volume');
const setVolume = (): void => {
  graph.volume(Number(volume.value));
  fill(volume);
};
volume.addEventListener('input', setVolume);
setVolume();
document.addEventListener('visibilitychange', () => graph.pause(document.hidden));

const strip = new Strip(find<HTMLCanvasElement>('strip'));
const loop = new Loop();
installTestApi(loop);
provide({
  state: () => ({ sound: graph.state, plays: now?.title ?? null, at: seconds(), radio: radio.onAir && { station: radio.onAir.station.id, piece: radio.onAir.piece?.title ?? null }, words: air() }),
  text: () => `${find('form').textContent}\n${find('lines').textContent}\n${find('air').textContent}`,
});
const SOUND = { locked: 'Quiet until you press something.', starting: 'Tuning up.', running: 'Sound is on.', none: 'This browser makes no sound.' } as const;
loop.on('sim', (dt) => radio.tick(dt));
loop.on('render', (dt) => {
  strip.draw(graph.tap, dt, 0);
  stand();
  const words = air();
  if (find('air').textContent !== words) find('air').textContent = words;
  if (find('state').textContent !== SOUND[graph.state]) find('state').textContent = SOUND[graph.state];
});
loop.start();
