import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { CityGlance, NightGlance, Place } from '../../../core/index.ts';
import { TRIP_SECONDS } from '../trip.ts';
import { cityLight, CityRide, DISTRICT_IDS, nightLight, WINDOWS } from './light.ts';

test('dusk: a window is a thousand people, and there is one for each thousand of the ten districts', () => {
  assert.equal(DISTRICT_IDS.length, 10);
  assert.ok(Object.values(WINDOWS).every((n) => n > 0));
  assert.equal(Object.values(WINDOWS).reduce((a, b) => a + b, 0), 950);
});

test('dusk: one ride out of an empty district, however long the answer takes: it never goes back, and ends at the stop', () => {
  for (const answer of [0.4, 3, 9]) {
    const ride = new CityRide();
    let last = 0;
    for (let t = 0; t < answer; t += 0.05) {
      const r = ride.at('ride', t, 11 - t);
      assert.ok(r.drive >= last && r.drive <= 0.5);
      assert.equal(r.lead, 0.5);
      last = r.drive;
    }
    for (let t = 0; t < TRIP_SECONDS; t += 0.05) {
      const r = ride.at('ride', t, null);
      assert.ok(r.drive >= last && r.lead <= 0.5);
      last = r.drive;
    }
    assert.ok(last > 0.95);
    assert.deepEqual({ ...ride.at('arriving', 0, null) }, { drive: 0, cruise: false, lead: 0 });
  }
});

test('dusk: the street hears where they are, where they go, and how many are gone', () => {
  const place = (id: string, state: Place['state'], aboard: number): Place => ({ id, name: id, kind: id, people: 1000, aboard, state, after: 0, part: null });
  const map = [place('pier', 'here', 700), place('bazaar', 'open', 0), place('campus', 'locked', 0)];
  const city = { stage: 'work', district: 'pier', next: null, outside: 250_000, map } as unknown as CityGlance;
  const light = cityLight(city, 'open')!;
  assert.deepEqual([light.here, light.ahead, light.aboard, light.dark.pier, light.soon], ['pier', 'pier', 0.75, 0.7, ['bazaar']]);
  assert.equal(cityLight({ ...city, district: null }, 'ride')!.ahead, undefined);
  assert.equal(cityLight({ ...city, district: 'bazaar' } as CityGlance, 'ride')!.ahead, 'bazaar');
  assert.equal(cityLight(null, 'open'), null);
});

test('dusk: at night whoever has been brought home turns the light on, and six is the end of it', () => {
  const city = { district: null, next: null } as CityGlance;
  const night = (home: number, clock: number): NightGlance => ({ home, clock, offers: [{ district: 'pier' }, { district: 'campus' }] }) as unknown as NightGlance;
  const [early, late] = [nightLight(city, night(0, 0), 'ride'), nightLight(city, night(190_000, 6), 'ride')];
  for (const id of DISTRICT_IDS) assert.ok(early.dark[id]! > 0.6 && late.dark[id]! < 0.1, id);
  assert.deepEqual([early.night, late.night, early.ahead], [0, 1, undefined]);
  assert.deepEqual(early.soon, ['pier', 'campus'], 'what might come is painted ahead of time');
  assert.equal(nightLight({ ...city, district: 'pier' }, night(0, 1), 'board').here, 'pier');
});
