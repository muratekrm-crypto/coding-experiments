import { Container, Sprite, Texture } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { DISTRICTS } from '../core/data/act4.ts';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { BellyView, sizeFor, type BellyPose } from '../render/belly.ts';
import { BusView } from '../render/bus.ts';
import { CrowdView, type CrowdFrame } from '../render/crowd/index.ts';
import { GiantView, type GiantKind, type GiantPose } from '../render/giants/index.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { InkBatch, printShop } from '../render/ink.ts';
import { TOMATO } from '../render/palette.ts';
import { CityMap, MAP_KEY, OutsidePlate } from '../ui/map.ts';
import { SPOTS } from '../ui/map/spots.ts';
import { PaperCity } from './city.ts';
import { CityRide, DISTRICT_IDS, dusk, LANE, SceneView, seaside, TRIP_SECONDS, type CityLight, type DistrictId, type PlaceId, type SceneState } from '../render/scene.ts';

/**
 * Lab for T52, the street of Act IV. `?place=bazaar&gone=0.3&aboard=0.2` with `&zoom=0.35&bus=0&giant=0&hand=0`; `?from=sea` begins in Act III's street;
 * `?view=atlas&n=0..2` shows a sheet of pictures. Enter = on to the next, O = one more empties, C = across the acts.
 * For scripts: do('light', {here, aboard, gone}), do('ride', 'campus'), do('wait'), do('choose', 'campus'), do('cross'), do('pop').
 */
const KIND: Record<DistrictId, GiantKind> = { pier: 'ferry', bazaar: 'market', 'wedding-street': 'wedding', campus: 'campus', bathhouse: 'hamam', stadium: 'stadium', factory: 'factory', ministry: 'ministry', airport: 'airliner', 'high-rise': 'tower' };

async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: TOMATO });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const q = new URLSearchParams(location.search);
  const num = (k: string, d: number): number => Number(q.get(k) ?? d);
  const sea = q.get('from') === 'sea';
  let here = (q.get('place') ?? 'pier') as PlaceId;

  // What painting costs, by looking over the shop's shoulder.
  const ms = { build: 0, update: 0, frames: 0, worst: 0, slices: [] as number[] };
  const { work } = printShop;
  printShop.work = function (limit: number): boolean {
    const t = performance.now();
    const done = work.call(printShop, limit);
    ms.slices.push(performance.now() - t);
    return done;
  };
  const t0 = performance.now();
  const street = new SceneView(app, { detail: num('detail', 1), setting: sea ? seaside : dusk });
  ms.build = performance.now() - t0;
  app.scene.addChild(street.view);

  const zoom = num('zoom', 0.35);
  street.camera.zoom = zoom;
  street.camera.x = 1330 - (920 - 565 * zoom) / zoom;
  street.camera.y = LANE - 428 / zoom;

  // -- the bus of the act, as the giants' lab has it, as large as the camera of the game wants it
  const withBus = num('bus', 1) > 0 && here !== 'last';
  const bus = new BusView();
  const belly = new BellyView({ bus });
  const crowd = new CrowdView();
  
  const rear = new Container({ children: [belly.back, crowd.view] });
  const front = new Container({ children: [belly.front] });
  const between = new Container();
  const hand = new HandView();
  street.actors.addChild(rear, between, front, hand.view);
  const strain = num('strain', 0.4);
  const bellyPose: BellyPose = { size: sizeFor(num('n', 200000)), strain, state: 'idle', plate: '', breath: 0, door: { open: 1, heat: 0 }, vents: [null, null, null, null, null] };
  const crowdFrame: CrowdFrame = { outline: belly.window, count: num('n', 200000) };
  belly.settle(bellyPose);
  // The cab stands at the right, and the door is where the hand has room: about 520 from the left.
  belly.update(bellyPose, 0);
  const S = (1880 - 565 * zoom - num('doorx', 520)) / zoom / -belly.door.x;
  const G = num('g', 0.27) / zoom / S;
  crowd.settle(crowdFrame.count);
  rear.visible = front.visible = withBus;
  let giant: GiantView | null = null;
  const pose: GiantPose = { x: 0, y: (LANE + 6) / (S * G), way: { x: 0, y: 0, angle: 0, half: 100 }, door: num('door', 0), press: num('press', 0), people: 48000, inside: 0.72 };
  const handPose: HandPose = { x: 0, y: 0, gesture: 'push', press: 0, strain: 0, angle: 0, scale: num('handk', 0.8) / zoom };
  const bring = (id: PlaceId): void => {
    giant?.destroy();
    giant = null;
    if (id === 'last' || !num('giant', 1) || !withBus) return;
    giant = new GiantView(KIND[id], { slices: true });
    while (!giant.work(50));
    between.addChild(giant.view);
  };
  if (!sea) bring(here);

  // -- the city, by hand
  const light: CityLight = { here: sea ? undefined : here, ahead: sea ? 'pier' : here, aboard: num('aboard', 0.05), dark: {} };
  const dark = light.dark as Partial<Record<DistrictId, number>>;
  const gone = (o: Partial<Record<DistrictId, number>>): void => void Object.assign(dark, o);
  const all = (share: number): void => gone(Object.fromEntries(DISTRICT_IDS.map((id) => [id, share])));
  all(num('all', 0));
  if (here !== 'last') gone({ [here]: num('gone', num('all', 0)) });
  const ride = new CityRide();
  const drive = { phase: 'doors', since: 0, choosing: null as number | null };
  const state: SceneState & { drive: number; place: number } = { place: 0, drive: 0, breath: 0, strain, city: light, tail: (1330 - 480) / zoom - 560 };

  app.clock.onFrame((dt) => {
    if (drive.phase === 'ride') {
      drive.since += dt;
      if (drive.choosing === null && drive.since >= TRIP_SECONDS) {
        drive.phase = 'doors';
        state.place++;
        here = light.ahead!;
        light.here = here;
        bring(here);
      }
    }
    if (street.crossing === null && drive.phase === 'cross') {
      drive.phase = 'doors';
      state.place++;
      light.here = here = 'pier';
      bring(here);
    }
    Object.assign(state, ride.at(drive.phase === 'cross' ? 'doors' : drive.phase, drive.since, drive.choosing));
    state.breath = (app.clock.time / 3.4) % 1;
    const { trip } = street;
    const at = 1330 + trip.busX;
    if (withBus) state.shadows = [{ x: at - 1200 * S * 0.5, y: LANE + 6, rx: 1100 * S, ry: 30 }, ...(giant && trip.speed < 0.02 ? [{ x: pose.x * S * G, y: LANE + 10, rx: 520 * S * G, ry: 24 }] : [])];
    const start = performance.now();
    street.update(dt, state);
    const took = performance.now() - start;
    ms.update += took;
    ms.worst = Math.max(ms.worst, took);
    ms.frames++;
    if (!withBus) return;
    bellyPose.breath = Math.sin(state.breath * Math.PI * 2);
    belly.update(bellyPose, dt);
    for (const c of [rear, front]) {
      c.scale.set(S);
      c.position.set(at, LANE - 4);
      c.rotation = trip.pitch * 0.4;
    }
    crowd.density = app.renderer.height / 1080;
    Object.assign(crowdFrame, { door: 'left', strain, breath: bellyPose.breath });
    crowd.update(crowdFrame, dt);
    hand.view.visible = between.visible = giant !== null && trip.speed < 0.02 && street.crossing === null;
    if (!giant || !between.visible) return;
    between.scale.set(S * G);
    const way = pose.way!;
    way.x = (rear.x + belly.door.x * S) / (S * G);
    way.y = (rear.y + belly.door.y * S) / (S * G);
    way.angle = belly.door.angle;
    way.half = belly.door.half / G;
    pose.x = giant.standAt(way, pose.folds);
    pose.breath = bellyPose.breath;
    giant.update(pose, dt);
    const { palm } = giant;
    hand.view.visible = num('hand', 1) > 0;
    Object.assign(handPose, { x: palm.x * S * G, y: palm.y * S * G, angle: Math.max(-0.8, palm.angle * 0.8), press: pose.press ?? 0, strain: 0.2 });
    hand.update(handPose, dt);
  });

  // -- the map, over it all: `?view=map&done=3`
  if (q.get('view') === 'map') {
    const city = new PaperCity();
    const t = performance.now();
    const map = new CityMap(app, { go: (id) => city.go(id), rush: () => city.rush(), sound: (what) => void city.said.push(`(${what})`) }, { patient: num('patient', 0) > 0 });
    const plate = new OutsidePlate();
    const painted = performance.now() - t;
    const corner = new InkBatch(map.art.source, 'plate');
    app.hud.addChild(corner.view, map.view);
    const order: string[] = ['pier', 'bazaar', 'campus', 'wedding-street', 'stadium', 'bathhouse', 'factory', 'airport', 'ministry'];
    for (const id of order.slice(0, num('done', 0))) city.done.push(id);
    city.at = num('done', 0) ? order[num('done', 0)] ?? 'high-rise' : 'pier';
    city.share = num('gone', 0);
    app.clock.onFrame((dt) => {
      city.update(dt);
      const g = city.glance;
      const v = app.visible;
      plate.at.scale = Math.max(1, Math.min(1.36, 2 / 3 / app.scale));
      Object.assign(plate.at, { x: v.x + 176 * plate.at.scale, y: v.y + 74 * plate.at.scale });
      map.update(dt, g);
      plate.update(dt, g);
      corner.begin();
      if (map.ready) plate.draw(corner, map.art, g);
      corner.end(app.clock.time);
      light.aboard = 1 - g.outside / 1e6;
      for (const p of g.map) dark[p.id as DistrictId] = p.aboard / p.people;
    });
    hook.action('empty', () => { const id = city.empty(); if (id) map.emptied(id); });
    hook.action('toggle', () => map.toggle());
    hook.action('share', (n: number) => void (city.share = n));
    hook.register('map', () => ({ ...map.state(), painted, said: city.said, at: city.at, choosing: city.choosing, spots: Object.fromEntries(Object.entries(SPOTS).map(([id, s]) => [id, onGlass(s.x, s.y - 40)])) }));
    /** Where a place of the sheet is on the stage, for a real mouse. */
    const onGlass = (x: number, y: number): { x: number; y: number } => {
      const { at } = map.state() as { at: { x: number; y: number; scale: number } };
      return { x: at.x + x * at.scale, y: at.y + y * at.scale };
    };
    const { events } = app.input;
    events.on('move', (p) => { plate.hot = plate.over(p.x, p.y); map.move(p.x, p.y); });
    events.on('down', (p) => void (map.down(p.x, p.y) || (plate.over(p.x, p.y) && map.toggle())));
    events.on('up', () => void map.up());
    events.on('leave', () => map.leave());
    events.on('keydown', (k) => void (map.key(k.code) || (k.code === MAP_KEY && map.toggle())));
  }

  const go = (id: PlaceId): void => {
    Object.assign(light, { here: undefined, ahead: id });
    Object.assign(drive, { phase: 'ride', since: 0, choosing: null });
  };
  hook.action('ride', go);
  /** Out of an empty district: nobody knows where to. */
  hook.action('wait', () => {
    Object.assign(light, { here: undefined, ahead: undefined });
    Object.assign(drive, { phase: 'ride', since: 0, choosing: 11 });
  });
  hook.action('choose', (id: PlaceId) => {
    light.ahead = id;
    Object.assign(drive, { since: 0, choosing: null });
  });
  hook.action('soon', (...ids: DistrictId[]) => void (light.soon = ids));
  hook.action('prepare', () => street.prepare(dusk));
  hook.action('cross', () => {
    Object.assign(light, { here: undefined, ahead: 'pier' });
    street.cross(dusk);
    drive.phase = 'cross';
  });
  hook.action('light', (o: { here?: PlaceId; aboard?: number; gone?: number; all?: number }) => {
    if (o.aboard !== undefined) light.aboard = o.aboard;
    if (o.all !== undefined) all(o.all);
    if (o.here && o.here !== here) {
      here = o.here;
      Object.assign(light, { here, ahead: here });
      bring(here);
    }
    if (o.gone !== undefined && here !== 'last') gone({ [here]: o.gone });
  });
  hook.action('giant', (o: Partial<GiantPose>) => void Object.assign(pose, o));
  hook.action('camera', (x: number, y: number, z: number) => void Object.assign(street.camera, { x, y, zoom: z }));
  for (const e of ['pop', 'honk', 'pay'] as const) hook.action(e, () => street[e]());
  hook.action('burst', () => street.burst(900));
  hook.action('atlas', (n: number, k = 0.5, x = 0, y = 0) => {
    const world = (street as unknown as { world: { extra: { quarters: Map<string, { texture: Texture }> }; textures: Texture[] } }).world;
    const list = [...world.textures, ...[...world.extra.quarters.values()].map((v) => v.texture)];
    const s = new Sprite(new Texture({ source: list[n]!.source }));
    s.scale.set(k);
    s.position.set(-x * k, -y * k);
    app.scene.removeChildren();
    app.scene.addChild(s);
  });
  hook.action('forget', () => void Object.assign(ms, { update: 0, frames: 0, worst: 0, slices: [] }));
  hook.register('street', () => {
    const { extra } = (street as unknown as { world: { extra: { cost?: () => unknown } } }).world;
    return { ...street.state(), district: extra?.cost?.(), build: Math.round(ms.build), update: ms.update / Math.max(1, ms.frames), worst: ms.worst, painted: ms.slices.reduce((a, b) => a + b, 0), slice: Math.max(0, ...ms.slices), slices: ms.slices.length, people: DISTRICTS.length };
  });
  app.input.events.on('keydown', ({ code }) => {
    const ids: PlaceId[] = [...DISTRICT_IDS, 'last'];
    if (code === 'Enter') go(ids[(ids.indexOf(here) + 1) % ids.length]!);
    if (code === 'KeyO') { light.aboard = Math.min(1, light.aboard + 0.1); if (here !== 'last') gone({ [here]: 1 }); }
    if (code === 'KeyC') { street.cross(dusk); drive.phase = 'cross'; }
    if (code === 'KeyB') street.burst(900);
    if (code === 'KeyH') street.honk();
    if (code === 'Space') street.pop();
  });
  markReady();
}
void main();
