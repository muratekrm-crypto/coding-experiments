/** The views that are compared from milestone to milestone, and measured. Numbers are metres on the plan of docs/architecture.md 5. */
import { importGame } from './sim.mjs';

/** From the mat behind the door, where its leaf is out of the way. */
const DOOR = { pos: [6.75, 1.62, -1.2], look: [2.4, 1.15, -4.4], fov: 62 };

/** Of the shop as it is in the second week, unless `preset` says otherwise. `at`: which moment of the day (tools/bots/scenes.ts). */
const VIEWS = {
  door_morning: { says: 'the shop from the door, morning', at: { hour: 8.6 }, camera: DOOR },
  door_evening: { says: 'the shop from the door, evening', at: { hour: 17.6 }, camera: DOOR },
  aisle: { says: 'an aisle at eye height', at: { hour: 11, suits: 'busy' }, camera: 'aisle' },
  shelf: { says: 'a shelf from 1 m', at: { hour: 9 }, camera: 'shelf' },
  face: { says: 'a face from 1.5 m', at: { hour: 9.5, suits: 'face' }, camera: 'moment' },
  till: { says: 'the till as the player sees it', at: { hour: 10, suits: 'paying' }, camera: 'player' },
  counter: { says: 'the till as a customer sees it', at: { hour: 10, suits: 'paying' }, camera: { pos: [4.7, 1.6, -1.6], look: [6.2, 1.0, -4.1], fov: 55 } },
  street: { says: 'the street', at: { hour: 9.5 }, camera: { pos: [9.5, 1.65, 2.2], look: [-6, 1.9, 5], fov: 58 } },
  front: { says: 'the shop from across the street', at: { hour: 11, suits: 'busy' }, camera: { pos: [3, 1.65, 8.2], look: [4.6, 1.9, 0], fov: 58 } },
  street_evening: { says: 'the street, evening', at: { hour: 17.8 }, camera: { pos: [9.5, 1.65, 2.2], look: [-6, 1.9, 5], fov: 58 } },
  first_morning: { says: 'the first morning', at: { preset: 'day1', hour: 8 }, camera: DOOR },
  full_shop: { says: 'the shop with all rooms', at: { preset: 'full_shop', hour: 11, suits: 'busy' }, camera: { pos: [9, 1.62, -0.6], look: [14, 1.1, -5.4], fov: 62 } },
};
export const viewNames = Object.keys(VIEWS);

/** States and cameras of the views, made in Node. Every moment is played once. */
export async function makeViews(names = viewNames) {
  const { shopAt, camerasOf } = await importGame('tools/bots/scenes.ts');
  const found = new Map();
  return names.map((name) => {
    const view = VIEWS[name];
    if (!view) throw new Error(`There is no view called ${name}, only ${viewNames.join(', ')}`);
    const preset = view.at.preset ?? 'week2';
    const fixed = typeof view.camera === 'object' ? view.camera : view.camera === 'moment' || view.camera === 'player' ? null : camerasOf(preset)[view.camera];
    const wanted = { preset, ...view.at, ...(fixed && { from: fixed }) };
    const key = JSON.stringify(wanted);
    if (!found.has(key)) found.set(key, shopAt(wanted));
    const shot = found.get(key);
    if (!shot) throw new Error(`The moment for "${name}" does not come: ${key}`);
    const camera = fixed ?? (view.camera === 'moment' ? shot.camera : null);
    return { name, says: view.says, state: shot.state, hour: shot.hour, people: shot.people, camera };
  });
}

/** Nobody plays, so the page asks for a click: that is left out of pictures, and with `all` the whole interface. */
export function hideInterface(page, all) {
  return page.evaluate((what) => {
    let rule = document.getElementById('for-pictures');
    if (!rule) document.head.append(rule = Object.assign(document.createElement('style'), { id: 'for-pictures' }));
    rule.textContent = `${what} { visibility: hidden !important }`;
  }, all ? '.layer' : '.layer-hint, .layer-aim');
}

/** Loads a view into the page and lets hands, people and light find their places. */
export async function showView(page, { state, camera }, seconds = 0.3) {
  await hideInterface(page, camera !== null);
  await page.evaluate(async ([json, tripod, time]) => {
    window.__sc.load(json);
    window.__sc.camera(tripod);
    await window.__sc.advance(time, { fps: 10 });
    await window.__sc.settled();
  }, [state, camera, seconds]);
}

export const clock = (hour) => `${String(Math.floor(hour + 1e-6)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;
