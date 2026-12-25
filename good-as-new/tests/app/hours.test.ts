import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color } from 'three';
import { DAYLIGHT } from '../../src/world/render/daylight.ts';
import { isDark, lightAt } from '../../src/world/shop/hours.ts';
import type { Weather } from '../../src/world/shop/hours.ts';
import { HourShown, forecast } from '../../src/world/scenes/shop/hour.ts';
import { slice } from '../../src/content/days.ts';

test('somebody switches on the lamps when it gets dark, and off again in the morning', () => {
  for (const hour of [7, 8, 11, 14, 17]) assert.equal(isDark(lightAt(hour * 60)), false, `${hour} o'clock`);
  for (const hour of [0, 3, 18.5, 22, 23.9]) assert.equal(isDark(lightAt(hour * 60)), true, `${hour} o'clock`);
});

/** What comes in by the door, whether it is said by the colour or by its strength. */
const brightness = (minute: number, weather?: Weather): number => {
  const { colour, strength } = lightAt(minute, weather).inside.door;
  return strength * new Color(colour).b;
};

test('the light of a day never jumps', () => {
  const most = Math.max(...Object.values(DAYLIGHT).map(({ inside }) => inside.door.strength));
  for (let minute = 0; minute < 24 * 60; minute += 2) {
    assert.ok(Math.abs(brightness(minute + 2) - brightness(minute)) < most * 0.05, `at ${minute} minutes`);
  }
});

test('clouds make a day darker and a night no lighter', () => {
  const rain = { look: 'rain', much: 1 } as const;
  assert.ok(lightAt(12 * 60, rain).sun.strength < lightAt(12 * 60).sun.strength / 2);
  assert.ok(Math.abs(brightness(23 * 60, rain) - brightness(23 * 60)) < 0.01);
});

test('the sun goes after the clock, quickly, and through a night in some seconds', () => {
  const hour = new HourShown();
  hour.set({ day: 1, minute: 480 });
  let before = hour.shown;
  for (let i = 0; i < 60 * 12; i++) {
    hour.step(1 / 60, { day: 1, minute: 520 });
    assert.ok(hour.shown >= before);
    before = hour.shown;
  }
  assert.equal(hour.shown, 520);
  for (let i = 0; i < 60 * 12; i++) hour.step(1 / 60, { day: 2, minute: 480 });
  assert.equal(hour.shown, 480);
});

test('a week behind the shutter has all of its weather, and the rain is there before it goes up again', () => {
  const hour = new HourShown();
  hour.set({ day: 1, minute: 1070 });
  const seen = [forecast(slice, hour.day)];
  for (let day = 2; day <= 8; day++) {
    for (let i = 0; i < 60 * 2; i++) {
      const before = hour.day;
      hour.step(1 / 60, { day, minute: 465 });
      if (hour.day !== before) seen.push(forecast(slice, hour.day));
    }
  }
  assert.deepEqual(seen.map(({ look }) => look), ['sun', 'sun', 'sun', 'sun', 'grey', 'rain', 'rain', 'rain']);
  assert.deepEqual(seen.at(-1), { look: 'rain', much: 1 });
});
