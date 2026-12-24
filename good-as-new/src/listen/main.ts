/**
 * The listening room: every sound of the game by itself, for the one person on this street who can
 * hear. The voices, their levels, the room and the limiter are those of the game; this page only
 * decides which of them has its turn.
 */
import { Loop } from '../app/loop.ts';
import { AudioGraph } from '../audio/graph.ts';
import { EARS, MARKS, NEIGHBOURS, PAGE, SHELVES } from '../content/listen.ts';
import type { Both, EarId, Lang, MarkId, Shelf, Tape, TapeId } from '../content/listen.ts';
import { installTestApi, provide, whenReady } from '../test/api.ts';
import { KEYS, Notes, keyOf } from './notes.ts';
import { cutOut, dusty, penFor, teaRing } from './paint.ts';
import type { Playing, Setting, Side } from './play.ts';
import { Rack, looks, make, press, sign } from './rack.ts';
import { Recorder } from './recorder.ts';
import { SOURCES, prepare } from './sources.ts';

const TAPES: readonly Tape[] = SHELVES.flatMap(({ tapes }) => tapes as readonly Tape[]);
const shelfOf = (tape: Tape): number => (SHELVES as readonly Shelf[]).findIndex(({ tapes }) => tapes.includes(tape));

const graph = new AudioGraph();
const notes = new Notes();

// Whoever has to listen here speaks Turkish. The button turns it into English.
let lang: Lang = 'tr';
let tape: Tape = TAPES[0]!;
let playing: Playing | null = null;
/** Counts what somebody asked for, so that a slow start doesn't play what nobody wants any more. */
let asked = 0;
const choices = new Map<string, string>();
const setting: Setting = { choice: '', side: 0, ear: 'front', dial: 0, touched: false };

// ---------------------------------------------------------------------------------------------
// Playing
// ---------------------------------------------------------------------------------------------

function hush(): void {
  asked++;
  playing?.stop();
  playing = null;
}

function begin(): void {
  playing?.stop();
  playing = SOURCES[tape.id as TapeId](graph, setting);
  recorder.peak = 0;
  notes.hear(key());
  stick(tape);
  show();
}

function play(): void {
  const mine = ++asked;
  if (graph.state === 'running') {
    void graph.unlock();
    begin();
    return;
  }
  show();
  void graph.unlock().then((works) => {
    if (works && mine === asked) begin();
    else show();
  });
}

function stop(): void {
  hush();
  show();
}

function choose(next: Tape): void {
  if (next === tape) return;
  hush();
  tape = next;
  Object.assign(setting, {
    choice: choices.get(tape.id) ?? tape.first ?? '', side: 0, ear: tape.ears?.[0] ?? 'front', dial: tape.dial?.at ?? 0, touched: false,
  } satisfies Setting);
  deal();
}

function pick(next: Tape): void {
  if (next === tape && playing) return stop();
  choose(next);
  play();
  // On a phone the card lies above the rack, out of sight.
  if (matchMedia('(max-width: 940px)').matches) desk.scrollIntoView({ behavior: 'smooth' });
}

function vary(choice: string): void {
  choices.set(tape.id, choice);
  setting.choice = choice;
  play();
}

function change(side: Side): void {
  setting.side = side;
  if (playing) show();
  else play();
}

const key = (): string => keyOf(tape, setting.choice);

// ---------------------------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------------------------

/** Everything that is written in two languages, and how to write it again. */
const words: [HTMLElement, Both][] = [];
const say = <T extends HTMLElement>(element: T, both: Both): T => {
  words.push([element, both]);
  element.textContent = both[lang];
  return element;
};
const button = (into: HTMLElement, name: string, act: () => void): HTMLButtonElement => {
  const it = make('button', into, name);
  it.type = 'button';
  press(it, act);
  return it;
};

const root = document.getElementById('room')!;
const top = make('header', root);
const title = make('div', top, 'title');
say(make('h1', title), PAGE.title);
const intro = make('div', top, 'intro');
say(make('p', intro, 'how'), PAGE.how);
say(make('p', intro, 'honest'), PAGE.honest);
// The door this room has in common with the shop: the title of the game leads here.
const back = say(make('a', top, 'door'), PAGE.back);
back.href = 'index.html';
const other = button(top, 'language', () => speak(lang === 'tr' ? 'en' : 'tr'));
say(other, PAGE.other);

const rack = new Rack(root, { pick, near: (one) => prepare(one.id as TapeId) });
const desk = make('aside', root, 'desk');

const recorder = new Recorder(make('canvas', desk, 'recorder'));
const keys = make('div', desk, 'keys');
const start = button(keys, 'start', () => (playing ? stop() : play()));
const now = make('div', keys, 'now');
now.setAttribute('role', 'status');

const card = make('section', desk, 'card');
const paper = make('canvas', card, 'paper');
const name = make('h2', card, 'name');
const sense = make('p', card, 'sense');
const mind = make('p', card, 'mind');
const doubt = make('p', card, 'doubt');
const versions = make('div', card, 'versions');
const sides = make('div', card, 'sides');
const stands = make('div', card, 'stands');
const turning = make('div', card, 'dial');
const opinion = make('div', card, 'opinion');
const stamps = {} as Record<MarkId, HTMLButtonElement>;
for (const mark of ['right', 'nearly', 'wrong'] as const) {
  const stamp = stamps[mark] = button(opinion, `stamp ${mark}`, () => judge(mark));
  sign(mark, stamp);
  say(make('span', stamp), MARKS[mark]);
}
const line = make('input', card, 'line');
Object.assign(line, { type: 'text', maxLength: 200, spellcheck: false, autocomplete: 'off' });
line.addEventListener('input', () => {
  notes.write(key(), { line: line.value });
  count();
});

const foot = make('div', desk, 'foot');
const copy = make('button', foot, 'copy');
copy.type = 'button';
// Only when the button has come up again: until then the browser would take the selection away from the text.
copy.addEventListener('click', () => void send());
say(copy, PAGE.copy);
const tally = make('span', foot, 'tally');
say(make('p', desk, 'shortcuts'), PAGE.keys);

const sheet = make('div', root, 'sheet');
sheet.hidden = true;
const verdict = make('p', sheet);
verdict.setAttribute('role', 'status');
const written = make('textarea', sheet);
written.readOnly = true;
say(button(sheet, 'close', () => { sheet.hidden = true; }), PAGE.close);

function judge(mark: MarkId): void {
  notes.write(key(), { mark: notes.of(key()).mark === mark ? null : mark });
  stick(tape);
  show();
}

/** To the clipboard, and always onto the paper as well: not every place this page lives in allows the first. */
async function send(): Promise<void> {
  const text = notes.text(lang);
  sheet.hidden = false;
  written.value = text;
  written.hidden = notes.marked === 0;
  if (notes.marked === 0) {
    verdict.textContent = PAGE.nothing[lang];
    return;
  }
  written.focus();
  written.select();
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    copied = document.execCommand('copy');
  }
  verdict.textContent = (copied ? PAGE.copied : PAGE.refused)[lang];
}

/** The stickers on a spine. */
function stick(one: Tape): void {
  const versionsOf = one.choices?.map(({ id }) => keyOf(one, id)) ?? [keyOf(one, '')];
  rack.mark(one.id, versionsOf.map((each) => notes.of(each).mark ?? (notes.wasHeard(each) ? 'heard' : null)));
}

function count(): void {
  tally.textContent = `${PAGE.heard[lang]} ${notes.heard}/${KEYS.length} · ${PAGE.marked[lang]} ${notes.marked}`;
}

let slider: HTMLInputElement | null = null;

/** Lays out the card of another tape. */
function deal(): void {
  name.textContent = tape.name[lang];
  sense.textContent = tape.sense[lang];
  mind.replaceChildren();
  make('b', mind, '', `${PAGE.wants[lang]}: `);
  mind.append(tape.mind[lang]);
  doubt.hidden = !tape.doubt;
  doubt.textContent = tape.doubt?.[lang] ?? '';

  versions.replaceChildren();
  versions.hidden = !tape.choices;
  if (tape.choices) make('span', versions, 'of', `${PAGE.which[lang]}:`);
  for (const one of tape.choices ?? []) {
    const it = button(versions, 'version', () => vary(one.id));
    it.dataset['choice'] = one.id;
    make('span', it, '', one.name[lang]);
  }
  sides.replaceChildren();
  sides.hidden = !tape.sides;
  tape.sides?.forEach((side, k) => {
    const it = button(sides, 'side', () => change(k as Side));
    it.textContent = side[lang];
  });
  const ears = tape.ears ?? [];
  stands.replaceChildren();
  stands.hidden = ears.length < 2;
  if (ears.length > 1) make('span', stands, 'of', `${PAGE.ear[lang]}:`);
  for (const ear of ears.length > 1 ? ears : []) {
    const it = button(stands, 'stand', () => {
      setting.ear = ear;
      if (playing) show();
      else play();
    });
    it.dataset['ear'] = ear;
    it.textContent = EARS[ear][lang];
  }

  turning.replaceChildren();
  turning.hidden = !tape.dial;
  slider = null;
  if (tape.dial) {
    const { name: of, from, to, step, ends } = tape.dial;
    make('span', turning, 'of', `${of[lang]}:`);
    make('span', turning, 'end', ends[0][lang]);
    slider = make('input', turning);
    Object.assign(slider, { type: 'range', min: from, max: to, step });
    slider.value = String(setting.dial);
    slider.setAttribute('aria-label', of[lang]);
    make('span', turning, 'end', ends[1][lang]);
    const it = slider;
    it.addEventListener('input', () => {
      Object.assign(setting, { dial: Number(it.value), touched: true });
      fill();
    });
    // What happens only once has to happen again to show the difference.
    it.addEventListener('change', () => { if (!playing) play(); });
    fill();
  }
  line.placeholder = PAGE.line[lang];
  line.setAttribute('aria-label', PAGE.line[lang]);
  show();
  lay();
}

function fill(): void {
  if (!slider) return;
  const [low, high] = [Number(slider.min), Number(slider.max)];
  slider.style.setProperty('--fill', `${(100 * (Number(slider.value) - low)) / (high - low)}%`);
}

/** What changes while the same card lies there. */
function show(): void {
  const runs = playing !== null;
  rack.show(tape.id, runs);
  start.classList.toggle('runs', runs);
  start.textContent = (runs ? PAGE.stop : PAGE.play)[lang];
  for (const it of versions.querySelectorAll<HTMLElement>('.version')) {
    const id = it.dataset['choice']!;
    it.setAttribute('aria-pressed', String(id === setting.choice));
    it.querySelector('svg')?.remove();
    const { mark } = notes.of(keyOf(tape, id));
    if (mark) sign(mark, it);
  }
  [...sides.children].forEach((it, k) => it.setAttribute('aria-pressed', String(k === setting.side)));
  for (const it of stands.querySelectorAll('button')) it.setAttribute('aria-pressed', String(it.dataset['ear'] === setting.ear));
  const { mark, line: wrote } = notes.of(key());
  for (const [id, it] of Object.entries(stamps)) it.setAttribute('aria-pressed', String(id === mark));
  if (line.value !== wrote) line.value = wrote;
  count();
}

/** The card itself: from a pad with printed lines, and somebody's glass stood on it. */
function lay(): void {
  const [width, height] = [card.offsetWidth, card.offsetHeight];
  if (width === 0) return;
  const pen = penFor(paper, width + 16, height + 20);
  pen.translate(8, 6);
  pen.save();
  pen.shadowColor = 'rgba(0,0,0,.55)';
  pen.shadowBlur = 9;
  pen.shadowOffsetY = 4;
  pen.fillStyle = '#e9dfc6';
  const sheetOfPaper = cutOut(0, 0, width, height, 71, 2);
  pen.fill(sheetOfPaper);
  pen.restore();
  pen.save();
  pen.clip(sheetOfPaper);
  dusty(pen, 0, 0, width, height, 1);
  pen.fillStyle = looks(shelfOf(tape), tape).brand;
  pen.fillRect(0, 0, width, 7);
  teaRing(pen, width - 34, height - 6, 38, 12);
  pen.restore();
}

function speak(next: Lang): void {
  lang = next;
  document.documentElement.lang = lang;
  document.title = `${PAGE.title[lang]} · ${PAGE.game[lang]}`;
  for (const [element, both] of words) element.textContent = both[lang];
  rack.say(lang);
  sheet.hidden = true;
  deal();
}

// ---------------------------------------------------------------------------------------------
// Keyboard, and every frame
// ---------------------------------------------------------------------------------------------

function step(way: 1 | -1): void {
  const next = TAPES[(TAPES.indexOf(tape) + way + TAPES.length) % TAPES.length]!;
  choose(next);
  const { button: spine } = rack.slots.get(next.id)!;
  spine.focus({ preventScroll: true });
  spine.scrollIntoView({ block: 'nearest' });
  play();
}
const HANDLES: Readonly<Record<string, () => void>> = {
  ArrowDown: () => step(1), ArrowRight: () => step(1), ArrowUp: () => step(-1), ArrowLeft: () => step(-1),
  KeyS: () => { if (tape.sides) change(setting.side === 0 ? 1 : 0); },
  Digit1: () => judge('right'), Digit2: () => judge('nearly'), Digit3: () => judge('wrong'),
  Escape: () => { sheet.hidden = true; },
};
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  const { target } = event;
  if (target instanceof HTMLTextAreaElement && event.code !== 'Escape') return;
  if (target instanceof HTMLInputElement && (target.type === 'text' || event.code.startsWith('Arrow'))) return;
  if (event.code === 'Space' && !(target instanceof HTMLButtonElement)) {
    event.preventDefault();
    if (playing) stop();
    else play();
    return;
  }
  const act = HANDLES[event.code];
  if (!act) return;
  event.preventDefault();
  act();
});
document.addEventListener('visibilitychange', () => graph.pause(document.hidden));

const loop = new Loop();
installTestApi(loop);
loop.on('sim', (dt) => {
  if (!playing) return;
  if (!playing.tick(dt, setting)) stop();
  else if (slider && !setting.touched && playing.dial !== undefined) {
    slider.value = String(playing.dial);
    fill();
  }
});
loop.on('render', (dt) => {
  recorder.draw(dt, graph.tap, playing !== null, tape, looks(shelfOf(tape), tape), lang);
  const who = playing?.now ? NEIGHBOURS[playing.now]?.[lang] : null;
  const text = graph.state === 'none' ? PAGE.silent[lang] : who || (tape.sides && playing) ? `${PAGE.now[lang]}: ${who || tape.sides![setting.side][lang]}` : '';
  if (now.textContent !== text) now.textContent = text;
});
provide({
  state: () => ({
    sound: graph.state, tape: tape.id, key: key(), plays: playing !== null, side: setting.side, ear: setting.ear satisfies EarId, dial: setting.dial,
    peak: recorder.peak, level: recorder.level, heard: notes.heard, marked: notes.marked, lang, text: notes.text(lang),
  }),
});

for (const one of TAPES) stick(one);
speak(lang);
new ResizeObserver(lay).observe(card);
const letters = document.fonts.load('20px Marker').then(() => Promise.all(['20px Sign', '500 16px Print', '800 16px Print'].map((font) => document.fonts.load(font))));
whenReady(letters.then(() => {
  rack.paint();
  lay();
}), 'the letters');
loop.start();
// The first car is on its way before anybody asks.
setTimeout(() => prepare(TAPES[0]!.id as TapeId), 50);
