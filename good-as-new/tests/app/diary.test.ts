/** What the diary counts, what it leaves out, and how it hears that something went wrong. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserOf, cardOf, Diary, ERRORS, Frames, NOTES, rateOf, SETTLE } from '../../src/app/diary.ts';
import type { Here, Look } from '../../src/app/diary.ts';

const HERE: Here = { place: 'standing', x: 1.2, z: 3.1, yaw: 40, day: 1, minute: 461 };

/** A diary with a clock and a world that are moved by hand. */
function sitting(look: Look | null = { place: 'standing', quality: 'high', sharp: 1 }) {
  const world = { look };
  const diary = new Diary({ look: () => world.look, here: () => HERE, works: () => ({ sound: 'running', trouble: null }) });
  let now = 5000;
  const frames = (count: number, ms: number) => {
    for (let i = 0; i < count; i++) diary.tick(now += ms);
  };
  return { diary, world, frames, wait: (ms: number) => { now += ms; }, settle: () => frames(Math.ceil(SETTLE / 10) + 1, 10) };
}
/** Not further off than the steps of the list are wide. */
const near = (value: number | undefined, wanted: number) => assert.ok(value !== undefined && Math.abs(value / wanted - 1) < 0.006, `${value}, not ${wanted}`);

test('middle, slowest twentieth, slowest hundredth and worst of frames made up by hand', () => {
  const list = new Frames();
  // Nine in ten are quick, and out of order.
  for (let i = 0; i < 1000; i++) list.add(i % 100 === 7 ? 70 : i % 100 === 50 ? 120 : i % 25 === 3 ? 40 : 1000 / 60);
  const smooth = list.smooth()!;
  near(smooth.middle, 1000 / 60);
  near(smooth.twentieth, 40);
  near(smooth.hundredth, 70);
  near(list.within(0.995), 120);
  assert.equal(smooth.worst, 120);
  assert.equal(smooth.long, 20, 'ten of 70 and ten of 120');
  assert.ok(Math.abs(smooth.seconds - (940 * 1000 / 60 + 40 * 40 + 700 + 1200) / 1000) < 1e-6);
  assert.equal(new Frames().smooth(), null);
  const odd = new Frames();
  for (const ms of [0.2, 9000, 60_000]) odd.add(ms);
  assert.equal(odd.smooth()!.worst, 60_000, 'nothing is too long or too short to be counted');
});

test('every place and every quality has a list of its own, and the title is not the shop', () => {
  const { diary, world, frames, settle } = sitting({ place: 'title', quality: 'high', sharp: 1 });
  frames(1, 10);
  settle();
  frames(500, 8);
  world.look = { place: 'standing', quality: 'high', sharp: 1 };
  frames(1, 8);
  frames(200, 10);
  world.look = { place: 'driver_window', quality: 'high', sharp: 0.75 };
  frames(1, 10);
  frames(300, 20);
  world.look = { place: 'driver_window', quality: 'low', sharp: 1 };
  frames(1, 20);
  frames(50, 12);
  const { places, all, played } = diary.page();
  assert.deepEqual(places.map(({ place, quality, sharp }) => [place, quality, sharp]),
    [['driver_window', 'high', 0.75], ['standing', 'high', 1], ['driver_window', 'low', 1], ['title', 'high', 1]], 'longest first, the title last');
  near(places[0]!.middle, 20);
  near(places[2]!.middle, 12);
  assert.ok(Math.abs(all!.seconds - (2 + 0.01 + 6 + 0.02 + 0.6 - 0.01)) < 0.03, `${all!.seconds}`);
  assert.ok(Math.abs(played - all!.seconds) < 0.02, 'the title is not time of play');
});

test('breaks, hidden pages and the first two seconds don’t count', () => {
  const { diary, world, frames, wait, settle } = sitting();
  frames(1, 16);
  frames(10, 190);
  assert.deepEqual([diary.page().all, diary.page().settling?.long], [null, 10], 'the first two seconds stand by themselves');
  settle();
  frames(100, 10);
  const count = () => Math.round(diary.page().all!.seconds * 100);
  const before = count();

  const { look } = world;
  world.look = null;
  frames(50, 400);
  assert.equal(count(), before, 'the shutter is down');
  world.look = look;
  frames(6, 300);
  assert.equal(count(), before, 'it has only just gone up again');
  assert.equal(diary.page().all!.long, 0);
  settle();
  const after = count();

  diary.pause();
  wait(400_000);
  diary.pause();
  frames(5, 300);
  assert.equal(count(), after, 'nobody has looked for some minutes');
  assert.equal(diary.page().all!.worst, 10);

  settle();
  wait(3_600_000);
  frames(1, 10);
  assert.ok(diary.page().all!.worst < 11, 'the computer slept for an hour');
  assert.match(diary.page().notes.at(-1)!.text, /3600 s/);
  assert.ok(diary.page().played < 30);
});

test('what the screen can show, however much the computer has to do', () => {
  const shows = (...lists: [number, number][]) => {
    const frames = new Frames();
    for (const [count, ms] of lists) for (let i = 0; i < count; i++) frames.add(ms);
    return rateOf(frames);
  };
  assert.equal(shows([100, 1000 / 60]), 60);
  assert.equal(shows([60, 1000 / 144], [100, 3000 / 144]), 144);
  assert.equal(shows([30, 16], [70, 17]), 60, 'a browser that only says whole milliseconds');
  assert.equal(shows([200, 140]), null, 'no screen is as slow as that');
  assert.equal(shows([20, 16]), null, 'too few to say');
});

test('a thousand notes keep the last sixty, with the time of play', () => {
  const { diary, frames } = sitting();
  frames(1, 10);
  frames(500, 10);
  for (let i = 0; i < 1000; i++) diary.note(`bolt ${i} is out`);
  const { notes } = diary.page();
  assert.equal(notes.length, NOTES);
  assert.deepEqual([notes[0]!.text, notes.at(-1)!.text], ['bolt 940 is out', 'bolt 999 is out']);
  assert.ok(Math.abs(notes[0]!.at - 5) < 0.02);
  diary.note(`one\n line ${'and more '.repeat(20)}`);
  assert.match(diary.page().notes.at(-1)!.text, /^one line .{20,40}…$/);
});

test('a bolt that is still being turned is one line', () => {
  const { diary, frames } = sitting();
  frames(1, 10);
  for (let turn = 0; turn < 95; turn++) {
    frames(10, 10);
    diary.note(`bolt alt_arm ${turn / 100}`);
  }
  diary.note('bolt alt_pivot 0.5');
  frames(500, 10);
  diary.note('bolt alt_pivot 0.9');
  assert.deepEqual(diary.page().notes.map(({ text }) => text), ['bolt alt_arm 0.94', 'bolt alt_pivot 0.5', 'bolt alt_pivot 0.9'], 'but coming back to it is another');
});

test('an error that comes a thousand times is one line, and only the first ten kinds are kept', () => {
  const { diary } = sitting();
  const error = new TypeError('no such bolt');
  error.stack = 'TypeError: no such bolt\n    at turn (https://host.example/some/where/js/index-Ab12.js?v=1:3:1450)\n    at https://host.example/b.js:1:1';
  for (let i = 0; i < 1000; i++) diary.error(error);
  assert.deepEqual(diary.page().wrong, [{ what: 'TypeError: no such bolt', where: 'index-Ab12.js:3:1450', times: 1000 }], 'without the address of the page');
  for (let i = 0; i < 14; i++) diary.error(`kind ${i}`);
  const { wrong, wrongElse } = diary.page();
  assert.equal(wrong.length, ERRORS);
  assert.equal(wrong.at(-1)!.what, 'kind 8');
  assert.equal(wrongElse, 5);
});

/** As much of a page as the diary listens to. */
function fakePage() {
  const calls: FrameRequestCallback[] = [];
  const document = Object.assign(new EventTarget(), { fullscreenEnabled: true, pointerLockElement: null as unknown, fullscreenElement: null as unknown });
  const said: unknown[][] = [];
  const page = Object.assign(new EventTarget(), {
    document, console: { error: (...what: unknown[]) => void said.push(what) },
    requestAnimationFrame: (fn: FrameRequestCallback) => calls.push(fn), cancelAnimationFrame: () => { calls.length = 0; },
    navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', hardwareConcurrency: 8, deviceMemory: 16 },
    innerWidth: 1600, innerHeight: 900, devicePixelRatio: 1.25, screen: { width: 1920, height: 1080 },
    Element: class { requestPointerLock() {} },
  });
  return { page: page as unknown as Window & typeof globalThis, document, said, frame: (now: number) => calls.splice(0).forEach((fn) => fn(now)), calls };
}

test('it hears what the browser has to say, and nothing more once it is told to stop', () => {
  const { diary } = sitting();
  const { page, document, said, frame, calls } = fakePage();
  const aloud = page.console.error;
  const stop = diary.watch(page);
  assert.deepEqual([diary.page().works.lock, diary.page().works.fullscreen], ['never', 'never']);

  page.dispatchEvent(Object.assign(new Event('error'), { message: 'Uncaught ReferenceError: x is not defined', filename: 'https://host.example/a/main.js', lineno: 12, colno: 4, error: null }));
  page.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new RangeError('too much') }));
  page.console.error('THREE.WebGLProgram: Shader Error 1282', '- VALIDATE_STATUS false');
  assert.equal(said.length, 1, 'whoever looks into the console still finds it there');
  const { wrong } = diary.page();
  assert.deepEqual(wrong[0], { what: 'Uncaught ReferenceError: x is not defined', where: 'main.js:12:4', times: 1 });
  assert.equal(wrong[1]!.what, 'RangeError: too much');
  assert.match(wrong[1]!.where, /^diary\.test\.ts:\d+:\d+$/);
  assert.equal(wrong[2]!.what, 'THREE.WebGLProgram: Shader Error 1282 - VALIDATE_STATUS false');

  document.dispatchEvent(new Event('pointerlockerror'));
  assert.equal(diary.page().works.lock, 'refused');
  document.pointerLockElement = {};
  document.dispatchEvent(new Event('pointerlockchange'));
  document.pointerLockElement = null;
  document.dispatchEvent(new Event('pointerlockchange'));
  document.dispatchEvent(new Event('pointerlockerror'));
  assert.equal(diary.page().works.lock, 'granted', 'once is enough');

  for (let now = 0; now < 4000; now += 10) frame(now);
  const seconds = diary.page().all!.seconds;
  assert.ok(seconds > 1.9 && seconds < 2.1);
  document.dispatchEvent(new Event('visibilitychange'));
  for (let now = 90_000; now < 91_000; now += 10) frame(now);
  assert.equal(diary.page().all!.seconds, seconds);

  const { computer } = diary.page();
  assert.deepEqual(computer, {
    card: null, soft: false, browser: 'Chrome 143', system: 'Windows', cores: 8, memory: 16, window: [1600, 900], density: 1.25, screen: [1920, 1080], screenRate: 100,
  });
  stop();
  assert.equal(page.console.error, aloud);
  assert.equal(calls.length, 0);
  page.dispatchEvent(Object.assign(new Event('error'), { message: 'late', filename: '', lineno: 0, colno: 0 }));
  assert.equal(diary.page().wrong.length, 3);
});

test('a page that knows neither mouse lock nor full screen says so', () => {
  const { diary } = sitting();
  const { page, document } = fakePage();
  Object.assign(page, { Element: class {} });
  document.fullscreenEnabled = false;
  diary.watch(page)();
  assert.deepEqual([diary.page().works.lock, diary.page().works.fullscreen], ['missing', 'missing']);
});

test('loading is timed once', () => {
  const { diary } = sitting();
  diary.arrived('letters', 600);
  diary.arrived('title', 8200);
  diary.shaders(2100);
  // The picture was lost and made again an hour later.
  diary.arrived('title', 3_600_000);
  diary.shaders(900);
  assert.deepEqual(diary.page().loading, { letters: 600, title: 8200, shaders: 2100 });
});

test('graphics cards are called what they are called in a shop', () => {
  const names: [string, string, boolean][] = [
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'NVIDIA GeForce RTX 3060 Direct3D11', false],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', 'Apple M1', false],
    ['ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6)', 'Mesa Intel(R) UHD Graphics 620 (KBL GT2)', false],
    ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'Vulkan 1.3.0 (SwiftShader Device (Subzero))', true],
    ['Radeon R9 200 Series, or similar', 'Radeon R9 200 Series, or similar', false],
  ];
  for (const [long, card, soft] of names) assert.deepEqual(cardOf(long), { card, soft });

  const { diary } = sitting();
  const shy = { getParameter: (what: number) => (what === 1 ? 'Apple GPU' : 'WebKit WebGL'), getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }) };
  diary.card(shy as unknown as WebGL2RenderingContext);
  assert.equal(diary.page().computer.card, 'Apple GPU');
});

test('browsers that all call themselves Mozilla', () => {
  const says = (agent: string) => { const { browser, system } = browserOf(agent); return `${browser} ${system}`; };
  assert.equal(says('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'), 'Edge 143 Windows');
  assert.equal(says('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Safari/605.1.15'), 'Safari 18.4 Mac');
  assert.equal(says('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0'), 'Firefox 140 Linux');
  assert.equal(says('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'), 'Safari 18.0 iOS');
  assert.equal(says(''), 'null null');
});
