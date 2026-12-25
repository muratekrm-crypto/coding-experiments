/**
 * Bench page for the interface: every paper and every screen over a picture of a shop.
 *
 *   ?texts=long        the longest texts
 *   ?saves=fake|real   a drawer with everything in it, or the real `Saves` on a storage that can be broken
 *   ?wrong=blocked|full|silent|…   what is the matter with that storage from the beginning
 *   ?size=0|1|2|3     how large papers and subtitles are, 1 is usual
 *   ?picture=<address> another picture behind it all, `*` stands for the light: noon or lamp
 *
 * Each paper is a "camera" for the tools: `--cam verdict,title`. The names are the keys of `SCENES`.
 */
import { Diary } from '../app/diary.ts';
import type { Look, Page } from '../app/diary.ts';
import { Loop } from '../app/loop.ts';
import { Saves } from '../app/save.ts';
import type { Entry, Notice, Slot } from '../app/save.ts';
import { Database, Settings, SmallStore } from '../app/storage.ts';
import { Bindings } from '../input/bindings.ts';
import { Input } from '../input/input.ts';
import { Pointer } from '../input/pointer.ts';
import { DEFAULT_SETTINGS, readSettings } from '../input/settings.ts';
import { installTestApi, provide, whenReady } from '../test/api.ts';
import { Ui } from '../ui/index.ts';
import type { SavesLike } from '../ui/saving.ts';
import { h } from '../ui/desk.ts';
import { hex } from '../ui/look/colours.ts';
import type { PaperSound } from '../ui/desk.ts';
import { amends, goodbyes } from '../ui/papers/door.ts';
import type { Sentence } from '../ui/papers/door.ts';
import type { Hanging } from '../ui/papers/form.ts';
import type { Board } from '../ui/papers/sentences.ts';
import type { Card } from '../ui/papers/verdict.ts';
import { OWN } from '../content/words/you.ts';
import { ComplaintsScreen } from '../ui/screens/complaints.ts';
import { ASKING, FAREWELL, NOD, SAVING, SETTINGS } from '../content/ui.ts';
import { actions, COSTS, DEAR, drawerWith, fakeSaves, JOBS, LINES, LONG_SENTENCES, PRICES, QUESTIONS, SPEECH, TOLD } from './ui/fake.ts';
import { LONGEST_WEEK, WEEKS, week } from './ui/week.ts';
import { drawShop, pictureFrom, THINGS } from './ui/world.ts';
import { disk } from '../../tests/save/host.ts';
import type { DatabaseTrouble } from '../../tests/save/host.ts';

// The fakes were written for Node.
(globalThis as { setImmediate?: unknown }).setImmediate ??= (fn: () => void) => setTimeout(fn, 0);

const query = new URLSearchParams(location.search);
const texts = query.get('texts') === 'long' ? 'long' : 'usual';
const long = texts === 'long';
const canvas = document.getElementById('world') as HTMLCanvasElement;

let light = 'noon';
let behind: HTMLImageElement | null = null;
const paint = () => drawShop(canvas, light, behind);
const look = async () => {
  behind = await pictureFrom(query.get('picture')?.replace('*', light) ?? null);
  paint();
};
window.addEventListener('resize', paint);

/** As small as `Saves` wants it, from what is behind the papers. */
function snapshot(): string {
  const small = Object.assign(document.createElement('canvas'), { width: 248, height: 156 });
  const tall = (canvas.width * 156) / 248;
  small.getContext('2d')!.drawImage(canvas, 0, Math.max(0, (canvas.height - tall) / 2), canvas.width, tall, 0, 0, 248, 156);
  return small.toDataURL('image/webp', 0.7);
}

// ---------------------------------------------------------------------------------------------
// A game that only counts, and a storage to break
// ---------------------------------------------------------------------------------------------

let game: { v: number; step: number; money: number } | null = null;
const broken = disk();
type Wrong = DatabaseTrouble | 'everything' | null;

/** `everything`: neither of the two places takes anything. The others leave the small one alone unless it can't help. */
function breakStorage(wrong: Wrong): void {
  const both = wrong === 'everything' || wrong === 'blocked';
  // Refused from the first moment on is `blocked`; `everything` also stops a database that is open already.
  broken.database.trouble = wrong === 'everything' ? 'aborts' : wrong;
  broken.small.trouble = both ? 'blocked' : wrong === 'full' || wrong === 'full-late' ? 'full' : null;
}
breakStorage(query.get('wrong') as Wrong);

/** Pours tea into the last save of a slot, or into all of them. */
function spoil(slot: Slot, how: 'last' | 'all' | 'newer'): void {
  const cells = [...broken.database.texts].filter(([key]) => key.startsWith(`${slot}/`)) as [string, string][];
  const at = (text: string) => (JSON.parse(atob(text.split('.')[3]!)) as { at: number }).at;
  cells.sort((a, b) => at(b[1]) - at(a[1]));
  for (const [key, text] of how === 'last' ? cells.slice(0, 1) : cells) {
    broken.database.texts.set(key, how === 'newer' ? text.replace(/^[^.]+/, (name) => name.replace(/\d+$/, (v) => String(Number(v) + 1))) : text.slice(0, -9));
  }
}

const real = new Saves({
  take: () => (game === null ? null : JSON.stringify(game)),
  give: (state) => { game = JSON.parse(state) as typeof game; },
  glance: () => ({ day: 1 + Math.floor(game!.step / 5), minute: 8 * 60 + (game!.step % 5) * 97, money: game!.money }),
  picture: snapshot, version: 1, every: 400, rest: 300,
  places: [new Database(broken.database.find, 120), new SmallStore(broken.small.find)],
});

const ALL: Record<Slot, Entry['is']> = { auto: 'held', 1: 'held', 2: 'empty', 3: 'held' };
const EMPTY: Record<Slot, Entry['is']> = { auto: 'empty', 1: 'empty', 2: 'empty', 3: 'empty' };
let drawer = ALL;
const useReal = query.get('saves') === 'real';
const saves: SavesLike = useReal ? real : fakeSaves(() => drawerWith(drawer, snapshot(), long));

// ---------------------------------------------------------------------------------------------
// The interface, as the game will have it
// ---------------------------------------------------------------------------------------------

const settings = useReal || query.has('keep') ? new Settings(new SmallStore(broken.small.find)) : new Settings(new SmallStore(() => null));
if (query.has('size')) settings.write('game', { paperSize: Number(query.get('size')), subtitleSize: Number(query.get('size')) });
const controls = readSettings(settings.read('controls') ?? DEFAULT_SETTINGS);
const bindings = new Bindings({ load: () => settings.read('keys'), save: (keys) => settings.write('keys', keys) });
const input = new Input({ canvas, window, document }, bindings);
const pointer = new Pointer(() => { throw new Error('nothing here has a third dimension'); });
let leaning = true;
input.wantsLock = () => controls.lockPointer && !ui.covered;

const heard: PaperSound[] = [];
const happened: string[] = [];
let turned = 0;

const make = () => new Ui({
  root: document.getElementById('ui')!, saves, settings, controls, input,
  cursor: () => pointer,
  sound: (sound) => void heard.push(sound),
  game: {
    begin() {
      game = { v: 1, step: 0, money: 400 };
      real.begin();
      happened.push('begin');
    },
    opened: () => void happened.push('opened'),
    resumed: () => void happened.push('resumed'),
    left() {
      game = null;
      happened.push('left');
    },
  },
});
let ui = make();

/** An empty desk: scenes don't tidy up after themselves. */
function tidy(): void {
  ui.dispose();
  ui = make();
  input.suspend(false);
  game = null;
  card = board = hanging = null;
}

/** One finished action in the shop: time passes, money comes in. */
function work(): void {
  if (game === null) return;
  game.step += 1;
  game.money += 45;
  real.autosave();
}

let card: Card<string> | null = null;
let board: Board<string> | null = null;
let hanging: Hanging | null = null;

const loop = new Loop();
loop.on('input', (dt) => {
  for (const signal of input.frame(dt)) {
    if (signal.type === 'move' && !input.lock.held && signal.x !== null && signal.y !== null) pointer.place(signal.x, signal.y);
    if (signal.type === 'move' && input.lock.held) {
      if (leaning) pointer.move(signal.dx * controls.cursorSpeed, signal.dy * controls.cursorSpeed);
      else turned += Math.abs(signal.dx);
    }
    if (signal.type === 'press') {
      happened.push(signal.action);
      if (signal.action === 'pause') ui.pause();
      if (signal.action === 'act') work();
      if (signal.action === 'act') point(pointed());
      if (signal.action === 'book' && !ui.notebook.isOpen) SCENES['notebook']!();
    }
  }
  pointer.resize(window.innerWidth, window.innerHeight);
  pointer.locked = input.lock.held;
  pointer.mode = leaning ? 'hand' : 'look';
  if (!leaning) pointer.centre();
});
/** What the cursor is on, in the drawn shop. */
const pointed = (): string | null => {
  const { x, y } = pointer.ndc;
  const [across, down] = [(x + 1) / 2, (1 - y) / 2];
  return THINGS.find(({ left, right, top, bottom }) => across > left && across < right && down > top && down < bottom)?.name ?? null;
};
const point = (name: string | null): void => {
  card?.part(name, name === null ? null : COSTS[name]);
  board?.part(name);
};
loop.on('view', (dt) => {
  if (tags) ui.tag.show(pointed(), pointer.at.x, pointer.at.y);
  if (pointed() !== null) point(pointed());
  leaves?.(dt);
  ui.frame(dt);
});
let tags = query.has('tags');

// ---------------------------------------------------------------------------------------------
// Everything there is
// ---------------------------------------------------------------------------------------------

const answered = (what: Promise<unknown>) => void what.then((answer) => happened.push(`answer ${JSON.stringify(answer)}`));
/** `after`: how many lines there are on it already. */
const openCard = (after = 0) => {
  card = ui.verdict({
    job: JOBS[texts], actions: actions(texts), lines: LINES[texts].slice(0, after),
    usual: (action, grade) => (PRICES[action]! - (grade === 'original' ? 0 : 20)) * (long ? 40 : 1),
  });
  void card.done.then((result) => {
    card = null;
    happened.push(`answer ${JSON.stringify(result)}`);
  });
  return card;
};
const talk = <Id extends string>(sentences: readonly Sentence<Id>[]) => {
  const mine = ui.say<string>({ sentences: long ? LONG_SENTENCES : sentences });
  board = mine;
  answered(mine.said);
  void mine.said.then(() => { board = null; });
};
const tell = (who: keyof typeof TOLD) => answered(ui.hear({
  spoken: TOLD[who], answers: [{ id: 'nod', text: NOD }, ...(who === 'seref' ? [] : [{ id: 'own', text: OWN }])],
}).answer);
const read = (lines: readonly string[]) => void ui.theirs({ lines }).back.then(() => happened.push('given back'));
const pick = (i: number) => {
  const { finger } = ui.desk;
  const element = finger.choices()[i]!;
  finger.mark(element, false);
  finger.choose(element);
};
const pickNamed = (label: string) => pick(ui.desk.finger.choices().findIndex((one) => one.getAttribute('aria-label') === label));
const TODAY = { day: 3, weekday: 2, date: 28, month: 8 };
const chart = (tab: keyof typeof SETTINGS.tabs) => () => ui.chart(tab);
const inDrawer = (is: Record<Slot, Entry['is']>) => () => {
  drawer = is;
  ui.drawer();
};

/** What the diary of somebody would say who has played for a while, on a computer that is all right or on one that isn't. */
function somebodyPlayed(): Page {
  let look: Look = { place: 'title', quality: 'high', sharp: 1 };
  let now = 0;
  const diary = new Diary({
    look: () => look, works: () => ({ sound: long ? 'none' : 'running', trouble: long ? 'full' : null }),
    here: () => ({ place: look.place, x: -1.04, z: 0.13, yaw: 212, day: 1, minute: 461 }),
  });
  diary.watch(window)();
  diary.card({ getParameter: () => long ? 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00003EA0) Direct3D11 vs_5_0 ps_5_0, D3D11)' : 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)', getExtension: () => null });
  diary.arrived('letters', 610);
  diary.shaders(2140);
  diary.arrived('title', 8230);
  const slow = long ? 2 : 1;
  const watch = (place: string, quality: string, seconds: number) => {
    look = { place, quality, sharp: long ? 0.75 : 1 };
    for (let i = 0; i < seconds * 60; i++) diary.tick(now += (1000 / 60) * (i % 90 === 41 ? 2 : i % 700 === 300 ? 7 : 1) * slow);
  };
  watch('title', 'high', 9);
  for (const [i, place] of ['standing', 'driver_window', 'front_left', 'man', 'standing', ...(long ? ['front', 'boot', 'floor', 'rear_right'] : [])].entries()) {
    watch(place, long && i > 5 ? 'low' : 'high', 11 + i * 13);
    for (const bolt of ['alt_arm', 'alt_pivot', 'alt_arm']) for (const how of long ? ['loose', 'out', 'in again'] : ['0.94']) diary.note(`bolt ${bolt} ${how}`);
  }
  if (long) {
    const shader = 'THREE.WebGLProgram: Shader Error 1282 - VALIDATE_STATUS false. Material Name: set Program Info Log: too many varyings in the fragment shader, more than this card can take';
    for (let i = 0; i < 4000; i++) diary.error(i % 3 === 0 ? shader : new TypeError('Cannot read properties of undefined (reading ‘turn’)'));
    for (let i = 0; i < 12; i++) diary.error(`A thing of kind ${i} went wrong`);
    diary.lost();
  }
  return diary.page();
}

const LETTER = 'Kaputu açınca elim bir garip duruyor, sanki başkasının eli. Üstelik kayışı sıkarken İngiliz anahtarı şöyle bir titredi, ğıcır ğıcır öttü, ama öten ben değildim. ';
/** Kept as long as the page is open, as in the game. */
const written = { text: long ? `${LETTER.repeat(10).slice(0, 1500).trim()}` : '' };
const complain = () => {
  // As the shutter would have done it, if there was one.
  input.suspend(true);
  return new ComplaintsScreen(ui.desk, { page: somebodyPlayed(), written, closed: () => {
    input.suspend(false);
    happened.push(`written ${written.text.length}`);
  } });
};

const SCENES: Record<string, () => unknown> = {
  'nothing': () => {},
  'subtitles': () => ui.subtitles.say(SPEECH[texts]),
  'tag': () => ui.tag.show(long ? 'Belt of the alternator (Kirpi, 1300 estate)' : 'Distributor cap', window.innerWidth * 0.5, window.innerHeight * 0.55),
  'questions': () => answered(ui.ask({ questions: QUESTIONS[texts], enough: ASKING.enough }).answer),
  'verdict': () => openCard(),
  'verdict-filled': () => {
    if (long) openCard().part(LINES.long[0].part, DEAR);
    else openCard().part('Belt of the alternator', COSTS['Belt of the alternator']);
    pickNamed(actions(texts)[0]!.text);
  },
  /** Something else, while you are in there. */
  'verdict-second': () => {
    openCard(1).part(LINES[texts][1].part, long ? null : LINES.usual[1].cost);
    pickNamed(actions(texts)[long ? 3 : 0]!.text);
  },
  'verdict-third': () => {
    openCard(2).part(LINES[texts][2].part, long ? DEAR : COSTS['Distributor cap']);
    pickNamed(actions(texts)[long ? 0 : 2]!.text);
  },
  'bill': () => { hanging = ui.bill({ job: JOBS[texts], lines: LINES[texts].slice(0, 1), held: true }); },
  'bill-three': () => { hanging = ui.bill({ job: JOBS[texts], lines: LINES[texts], held: true }); },
  /** The second line was never done, so that part is still on the shelf at Nurten's. */
  'bill-owned': () => {
    SCENES['bill-three']!();
    hanging!.own(1, long ? 40 : 0, null);
  },
  'sentences': () => talk(goodbyes('replace')),
  /** After "I don't know yet, leave it with me". */
  'sentences-later': () => talk(goodbyes('later')),
  'sentences-back': () => talk(amends()),
  'own': () => {
    talk(goodbyes('replace'));
    pickNamed('That was me.');
  },
  'own-pointed': () => {
    SCENES['own']!();
    board!.part(long ? LINES.long[0].part : 'Belt of the alternator');
  },
  'old': () => answered(ui.old({ part: long ? LINES.long[0].part! : 'Belt of the alternator', cloth: true }).given),
  'old-bare': () => answered(ui.old({ part: 'Belt of the alternator', cloth: false }).given),
  ...Object.fromEntries((['a', 'b', 'c'] as const).map((name) => [`week-${name}`, () => read(long ? LONGEST_WEEK : week(WEEKS[name]))])),
  'week-light': () => {
    read(long ? LONGEST_WEEK : week(WEEKS.a));
    pickNamed('Turn it to the light');
  },
  'seref': () => tell('seref'),
  'heard': () => tell('heard'),
  'thanks': () => tell('thanks'),
  'calendar': () => answered(ui.calendar.show(TODAY, { day: 4, weekday: 3, date: 29, month: 8 }).torn),
  'sunday': () => ui.calendar.show({ day: 7, weekday: 6, date: 19, month: 3 }),
  'tin': () => void ui.tin({ money: long ? 124_350 : 1250, before: long ? 98_600 : 990, owed: [{ to: 'Hayri Bey', sum: 170, when: 'when the pension comes' }, ...(long ? [{ to: 'Gülizar Hanım', sum: 1240, when: 'she says Tuesday' }, { to: 'Şerafettin', sum: 85 }] : [])] }).shut.then(() => happened.push('the tin is shut')),
  'notebook': () => ui.notebook.show({ sections: BOOK, open: 2, turned: (page) => void happened.push(`page ${page}`) }),
  'hint-key': () => ui.hints.show({ name: 'lean', keys: bindings.keys('lean') }),
  'hint-pull': () => ui.hints.show({ name: 'pull', keys: ['Mouse0'], gesture: 'pull' }),
  'hint-walk': () => ui.hints.show({ name: 'look', keys: ['Mouse5'], gesture: 'move' }),
  'hint-tool': () => ui.hints.show({ name: 'tool', keys: ['WheelDown'], gesture: 'roll' }),
  'notices': () => {
    for (const code of ['safe', 'spare', 'full'] as const) ui.notices.tell({ code, ...SAVING[code], ...(code === 'spare' ? { text: `${SAVING.spare.text} Day 6, 9:40.` } : {}) });
  },
  'title': () => ui.title(),
  'pause': () => begin(),
  'pause-trouble': async () => {
    breakStorage('everything');
    if (useReal) await begin();
    else await begin({ code: 'full', level: 'warn', text: SAVING.full.text });
  },
  'complaints': complain,
  'complaints-back': () => {
    complain();
    pick(2);
  },
  'loading': () => ui.loading().progress(0.63),
  'picture': chart('picture'), 'sound': chart('sound'), 'mouse': chart('mouse'), 'keys': chart('keys'), 'comfort': chart('comfort'), 'reading': chart('reading'),
  'drawer': inDrawer(ALL),
  /** With a game going on, so that it can be saved here. */
  'drawer-playing': async () => {
    await begin();
    ui.drawer();
  },
  'drawer-trouble': inDrawer({ auto: 'unknown', 1: 'damaged', 2: 'newer', 3: 'empty' }),
  'begin': async () => {
    await ui.title();
    pick(1);
  },
  ...Object.fromEntries((['quiet', 'chirps', 'squeals', 'whines', 'belt', 'bolt', 'still'] as const).map((how, i) => [`farewell-${how}`, async () => {
    await playing();
    goHome(how, i);
  }])),
};

/** A car drives home, in nobody's rules but in about the time it takes. */
let leaves: ((dt: number) => void) | null = null;
function goHome(how: keyof typeof FAREWELL.heard, nth: number): void {
  let t = 0;
  let quick = false;
  const good = how === 'quiet' || how === 'chirps';
  const screen = ui.farewell({
    plate: ['91 KL 407', '82 FD 261', '91 TS 058'][nth % 3]!, out: '8:24', seed: nth, paint: hex((['cream', 'blue_pale', 'tomato', 'green_dark'] as const)[nth % 4]!), hurry: () => { quick = true; },
    next: () => { happened.push('next'); void ui.parted('goes on'); }, enough: () => { happened.push('enough'); void ui.parted('ends'); },
  })!;
  const step = (dt: number): void => {
    t += dt;
    const gone = Math.max(0, t - 8.2);
    const far = Math.min(95, how === 'still' ? 0 : 1.6 * gone * gone * (gone < 2.6 ? 1 : 0) + (gone >= 2.6 ? 10.8 + (gone - 2.6) * 8.4 : 0));
    const runs = how !== 'still' && t > 2.4;
    const loud = 0.45 + 0.25 * Math.sin(t * 1.7) + 0.12 * Math.sin(t * 5.1);
    const way = t < 1.7 ? 'sits' : how === 'still' ? (t < 6 ? 'starts' : 'stands') : t < 3.3 ? 'starts' : t < 8.2 ? 'backs' : 'drives';
    screen.moves({
      way, back: Math.min(10.5, Math.max(0, t - 3.4) * 2.25), far, runs, lamp: how === 'belt' && runs, toots: how === 'quiet' && far > 21,
      squeal: runs && (how === 'squeals' || (how === 'chirps' && far > 6 && far < 7.6)) ? loud : 0, whine: runs && how === 'whines' ? 0.32 : 0,
    });
    if (far < 34 && !(way === 'stands' && t > 6.4)) return;
    leaves = null;
    if (how === 'bolt') screen.stayed();
    screen.ends({
      line: FAREWELL.heard[how][0], ...(good ? { thanks: { paid: how === 'quiet' ? 50 : 40, words: long ? FAREWELL.thanks.later[0] : FAREWELL.thanks.first[nth]! } } : { back: '9:10' }),
    });
  };
  leaves = (dt) => {
    if (quick) while (leaves !== null) step(1 / 30);
    else step(dt);
  };
}

const line = (text: string) => h('p', { style: 'margin:0' }, text);
const BOOK = [
  { name: 'Cars', pages: [
    { write: (page: HTMLElement) => page.append(line('Tosbağa, yellow. Fikret. Goes pat, pat, nothing, pat.'), line('Points at the edge? Look at the cap first.')) },
    { write: (page: HTMLElement) => page.append(line('Cap: a hair crack from the second tower down. Only when wet.')) },
    { write: (page: HTMLElement) => page.append(line('Serçe, green. Gülizar Hanım.'), line('Charges 11.8 at idle. Belt squeals when the lights go on, stops after a minute.')) },
    { write: (page: HTMLElement) => page.append(line('Set the belt, a thumb’s width.'), line('Told her: it’ll hold. Not forever.')) },
  ] },
  { name: 'People', pages: [{ write: (page: HTMLElement) => page.append(line('Hayri Bey: says “maybe” when he knows it for sure.')) }] },
  { name: 'Prices', pages: [{ write: () => {} }] },
];

/** Starts a game in an empty drawer. */
async function playing(): Promise<void> {
  drawer = EMPTY;
  await ui.title();
  pick(0);
  await new Promise((done) => setTimeout(done, 20));
  drawer = ALL;
}

/** The same, and stops it at once. */
async function begin(trouble: Notice | null = null): Promise<void> {
  await playing();
  if (!useReal) Object.assign(saves, { trouble });
  ui.pause();
}

function show(name: string): void {
  const scene = SCENES[name];
  if (scene === undefined) throw new Error(`No such paper: ${name}. There are ${Object.keys(SCENES).join(', ')}`);
  void scene();
}

// ---------------------------------------------------------------------------------------------
// For people and for scripts
// ---------------------------------------------------------------------------------------------

function strip(): void {
  const choose = (label: string, names: readonly string[], chosen: (name: string) => void) => {
    const list = document.createElement('select');
    list.ariaLabel = label;
    list.append(new Option(label, ''), ...names.map((name) => new Option(name, name)));
    list.addEventListener('change', () => {
      chosen(list.value);
      list.selectedIndex = 0;
      list.blur();
    });
    return list;
  };
  const bar = document.createElement('div');
  bar.id = 'bench';
  bar.append(choose('show', Object.keys(SCENES), (name) => {
    tidy();
    show(name);
  }), choose('light', ['noon', 'lamp'], (name) => {
    light = name;
    void look();
  }));
  const go = (change: Record<string, string>) => {
    location.search = String(new URLSearchParams({ ...Object.fromEntries(query), ...change }));
  };
  bar.append(choose('texts', ['usual', 'long'], (to) => go({ texts: to })), choose('saves', ['fake', 'real'], (to) => go({ saves: to })));
  if (useReal) bar.append(choose('storage', ['works', 'blocked', 'full', 'silent', 'private', 'aborts'], (name) => breakStorage(name === 'works' ? null : name as Wrong)));
  const told = document.createElement('output');
  loop.on('render', () => { told.value = `${heard.at(-1)?.name ?? ''} ${happened.at(-1) ?? ''}`; });
  bar.append(told);
  document.body.append(bar);
}

installTestApi(loop);
provide({
  state: () => ({
    game, happened, heard: heard.map(({ name }) => name), covered: ui.covered, busy: ui.desk.motion.busy, turned,
    marked: ui.desk.finger.marked?.getAttribute('aria-label') ?? null, own: ui.desk.finger.own, notices: ui.notices.shown.map(({ code }) => code),
    settings: ui.settings, controls, keys: bindings.keys('lean'), trouble: saves.trouble?.code ?? null, hint: ui.hints.shown,
    pointer: { x: pointer.at.x, y: pointer.at.y, locked: pointer.locked },
  }),
  send(command) {
    const { type, value } = command as { type: string; value?: unknown };
    if (type === 'show') show(value as string);
    if (type === 'break') breakStorage(value as Wrong);
    // What the small storage has kept meanwhile, so that only the one that sticks knows.
    if (type === 'forget') broken.small.texts.clear();
    if (type === 'spoil') spoil(...(value as [Slot, 'last' | 'all' | 'newer']));
    if (type === 'work') work();
    if (type === 'lean') leaning = value === true;
    if (type === 'tags') tags = value === true;
    if (type === 'hold') {
      card?.hold(value === true);
      board?.hold(value === true);
    }
    if (type === 'calm') ui.desk.motion.calm = value === true;
    if (type === 'hint') ui.hints.wait({ name: 'putdown', keys: bindings.keys('putdown') }, value as number);
    if (type === 'faces') ui.subtitles.avoid(value as { left: number; top: number; right: number; bottom: number }[]);
    return null;
  },
  cam(name) {
    if (typeof name !== 'string') throw new Error('Papers have names, not places');
    tidy();
    // Pictures of several papers in one go: no time passes between them, so nothing may be on its way.
    if (query.has('still')) ui.desk.motion.calm = true;
    show(name);
  },
  light(name) {
    light = name;
    whenReady(look(), `the picture for ${name}`);
  },
  look: () => ({ calls: 0, tris: 0, textures: 0, texMB: 0, targetMB: 0, bufferMB: 0 }),
  text: () => document.getElementById('ui')!.innerText,
  hit(name) {
    const element = ui.desk.finger.choices().find((one) => one.getAttribute('aria-label')?.startsWith(name));
    if (element === undefined) return null;
    // The name of a key over an answer is only there while the mouse turns the head.
    const words = [...element.querySelectorAll('span')].find((one) => one.offsetParent !== null);
    const box = (element.querySelector('.bar') ?? words ?? element).getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  },
});
whenReady(Promise.all([look(), ui.ready]), 'the interface');
if (query.get('test') === null) strip();
if (query.has('show')) void ui.ready.then(() => show(query.get('show')!));
if (useReal && !query.has('show')) void ui.ready.then(() => ui.title());
loop.start();
