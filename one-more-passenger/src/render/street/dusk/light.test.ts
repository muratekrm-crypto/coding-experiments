import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { CityGlance, Place } from '../../../core/index.ts';
import { TRIP_SECONDS } from '../trip.ts';
import { cityLight, CityRide, DISTRICT_IDS, WINDOWS } from './light.ts';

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
