/** What is copied reads well in a chat: short, the important numbers on top, and exactly what stood on the back. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Diary, ERRORS, NOTES } from '../../src/app/diary.ts';
import type { Look, Page } from '../../src/app/diary.ts';
import { COMPLAINTS } from '../../src/content/ui.ts';
import { asText, inWords, LINES } from '../../src/ui/screens/complaints.ts';

const LETTER = 'Kaputu açınca elim bir garip duruyor, sanki başkasının eli. Üstelik kayışı sıkarken İngiliz anahtarı şöyle bir titredi, ğıcır ğıcır öttü, ama öten ben değildim. ';

/** Somebody who has been at so many places, half a minute at each, on a screen that shows sixty. */
function played(places: readonly string[], { qualities = ['high'], ms = 1000 / 60, sharp = 1 } = {}): Diary {
  let look: Look = { place: 'title', quality: 'high', sharp };
  let now = 0;
  const diary = new Diary({
    look: () => look, works: () => ({ sound: 'running', trouble: null }),
    here: () => ({ place: 'driver_window', x: -1.04, z: 0.128, yaw: -147.6, day: 1, minute: 461 }),
  });
  for (const quality of qualities) {
    for (const place of places) {
      look = { place, quality, sharp };
      for (let i = 0; i < 1800; i++) diary.tick(now += i === 900 ? 112 : ms);
    }
  }
  return diary;
}

const usual = (): Page => {
  const diary = played(['title', 'standing', 'driver_window']);
  diary.card({ getParameter: () => 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)', getExtension: () => null });
  diary.arrived('letters', 610);
  diary.arrived('title', 8230);
  diary.shaders(2140);
  diary.note('bolt alt_arm 0.94');
  return diary.page();
};

test('the first five lines say what matters', () => {
  assert.deepEqual(inWords({ ...usual(), build: '24 Dec 2026 a22d1da8' }).slice(0, 5), [
    'Good as New, build 24 Dec 2026 a22d1da8. Time in the shop: 1:00 min.',
    'Where: at the driver window, Day\u00a01, 7:41 (x -1.04, z 0.13, turned 212°).',
    'How smooth: 60 pictures a second. One in 20 took 17 ms, one in 100 took 17, the worst 112.',
    'Ready after 8.2 s: first letter 0.6 s, shaders 2.1 s.',
    'Graphics card: NVIDIA GeForce RTX 3060 Direct3D11.',
  ]);
});

test('every place says how it went there, and whether the picture had to be made smaller', () => {
  const lines = inWords(played(['title', 'standing', 'driver_window'], { sharp: 0.75, ms: 40 }).page());
  assert.ok(lines.includes('at the driver window, high, sharpness 75 %: 25 a second, 40 / 40 / 112 ms, 1 jerk, 1:12 min'), lines.join('\n'));
  assert.ok(lines.some((line) => line.startsWith('on foot, high')));
  assert.ok(lines.findIndex((line) => line.startsWith('the title')) > lines.findIndex((line) => line.startsWith('on foot')));
});

test('a computer without a graphics card can’t be overlooked', () => {
  const diary = played(['standing']);
  diary.card({ getParameter: () => 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', getExtension: () => null });
  assert.match(inWords(diary.page())[4]!, /NOT A REAL ONE/);
});

test('nobody has played yet and nothing is known: it says so, and never “undefined”', () => {
  const page = new Diary({ look: () => null, here: () => null, works: () => ({ sound: 'locked', trouble: 'blocked' }) }).page();
  const text = asText('', inWords(page));
  assert.doesNotMatch(text, /undefined|null|NaN|Infinity/);
  assert.ok(text.startsWith(COMPLAINTS.blank));
  assert.match(text, /not in the shop yet/);
  assert.match(text, /Saving doesn’t work \(blocked\)/);
});

test('the worst of all days still fits, with a long letter on top of it', () => {
  const diary = played(['title', 'standing', ...Array.from({ length: 12 }, (_, i) => `dock_${i}`)], { qualities: ['high', 'low'], sharp: 0.5 });
  for (let i = 0; i < 1000; i++) diary.note(`bolt number_${i} of the engine 0.94`);
  for (let i = 0; i < 40; i++) for (let n = 0; n < 1000; n++) diary.error(`THREE.WebGLProgram: Shader Error ${i} ${'and a long story about it '.repeat(12)}`);
  for (let i = 0; i < 3; i++) diary.lost();
  const back = inWords(diary.page());
  assert.ok(back.length <= LINES, `${back.length} lines`);
  assert.equal(back.filter((line) => line.startsWith('1000 × ')).length, ERRORS);
  assert.ok(back.includes('and 30000 × something else'));
  assert.equal(back.join('\n').match(/\d+:\d\d (?:bolt|the picture)/g)?.length, NOTES);

  const letter = Array.from({ length: 10 }, () => LETTER.repeat(2).slice(0, 150).trim()).join('\n');
  const text = asText(`\n  ${letter}\n\n`, back);
  assert.ok(text.split('\n').length <= 60, `${text.split('\n').length} lines`);
  assert.ok(text.startsWith(letter), 'every letter of it, and first');
  assert.ok(text.endsWith(back.join('\n')), 'then the back, word for word');
});

test('on a usual day no line is longer than the paper is wide', () => {
  for (const line of inWords(usual())) assert.ok(line.length <= 92, line);
});
