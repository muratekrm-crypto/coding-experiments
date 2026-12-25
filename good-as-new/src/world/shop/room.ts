/**
 * No. 14 with everything that stands in it, merged by what can be seen from where: the shell with the
 * bay and the office, the dark bay, the loft. What moves, gives light or can be taken stays by itself.
 *
 *     const room = await Room.load(stage, models);
 *     room.lit = lightAt(minute);              // the clock says so
 *     room.open = 0.4;                         // the shutter, 0 to 1
 *     room.refine();                           // every frame, after the camera has moved
 */
import type { Mesh, Object3D } from 'three';
import { roughLight } from '../../bench/shop/rough-light.ts';
import { SHOP } from '../../content/places/shop.ts';
import type { Bunch } from '../render/bunch.ts';
import { DAYLIGHT } from '../render/daylight.ts';
import type { Daylight } from '../render/daylight.ts';
import { Sight } from '../render/detail.ts';
import type { SceneMaterial } from '../render/materials.ts';
import type { Model, Models, Mould, PackPart } from '../render/model.ts';
import { Place } from '../render/place.ts';
import { Regions } from '../render/regions.ts';
import type { Opening } from '../render/regions.ts';
import type { Stage } from '../render/stage.ts';
import { gather } from './gather.ts';
import type { Gathered } from './gather.ts';
import { isDark } from './hours.ts';
import { Shutter } from './shutter.ts';

export const PACKS = ['shop_building', 'shop_things', 'shop_small'] as const;
export type RegionName = 'shop' | 'dark' | 'loft' | 'street';

/** How thick the front is. */
export const FRONT = 0.27;
const [LEFT, RIGHT, BACK, DOOR] = SHOP.bay;
const [DARK_LEFT, , DARK_BACK] = SHOP.dark;

/** What burns: the part of the light it belongs to, and how bright its glass is to an eye that is used to the day. */
const LAMPS = {
  'lamp:tube_1': ['tubes', 5], 'lamp:tube_2': ['tubes', 5], 'lamp:tube_office': ['tubes', 5],
  'lamp:bulb_bench': ['fire', 12], 'lamp:bulb_loft': ['fire', 12], 'lamp:pit': ['fire', 8], 'bench-lamp-bulb': ['fire', 12], 'lamp:desk-glass': ['fire', 7],
} as const;
export type LampName = keyof typeof LAMPS;
export const LAMP_NAMES = Object.keys(LAMPS) as LampName[];
/** Nobody lets a light burn in the pit or in the loft. */
const SELDOM: ReadonlySet<LampName> = new Set(['lamp:pit', 'lamp:bulb_loft']);
/** What all of them together give when somebody switches them on by day. */
const BY_DAY = { tubes: 0.35, fire: 1.2 } as const;
/** Metres the shutter moves before the light is made anew: that draws every still shadow and mirror again. */
const NOTCH = 0.03;
/** Panes the sun shines through. */
const PANES = ['skylight-milky', 'office-panes', 'dark_wall-panes', 'office-door_glass'];
const SUNLIT = 1;
/** Share of the daylight in here that comes in by the roof and the back windows. */
const ABOVE = 0.12;
/** What is moved by hand or by a clock, and so isn't merged with the rest. */
const APART = ['take:job_card', 'trolley', 'telephone-handset', 'clock-hour', 'clock-minute', 'calendar-leaf', 'lamp:desk-glass', 'lamp:telephone', 'scribbler-paper', 'scribbler-needle', 'scribbler-drum'];
const ELSEWHERE: Readonly<Record<string, RegionName>> = { bicycle: 'dark', 'take:ball': 'dark', 'door:dark': 'dark', 'dark_wall-panes': 'dark', suitcase: 'loft', wedding_photo: 'loft', 'lamp:bulb_loft': 'loft' };

const regionOf = ({ name }: PackPart): RegionName => (/^(dark|tarp)[_-]/.test(name) ? 'dark' : /^loft-(?!joists|railing)/.test(name) ? 'loft' : 'shop');

/** How far the eye opens when everything is off at night. */
const DARKEST = DAYLIGHT.lamp.exposure.inside;

type Lamp = { readonly mesh: Mesh & { material: SceneMaterial }; /** Somebody wanted it the other way than the hour does. */ other: boolean };

export class Room {
  readonly building: Model;
  readonly things: Model;
  readonly small: Model;
  readonly shutter: Shutter;
  readonly place: Place;
  readonly regions: Regions;
  readonly #stage: Stage;
  readonly #bunches: readonly Bunch[];
  readonly #lamps: ReadonlyMap<LampName, Lamp>;
  readonly #door: readonly Opening[];
  #light: Daylight;
  #notch = 0;

  static async load(stage: Stage, models: Models): Promise<Room> {
    const [building, things, small] = await Promise.all(PACKS.map((name) => models.load(name)));
    return new Room(stage, await gather(building!, stage, regionOf), await gather(things!, stage, regionOf), small!);
  }

  private constructor(stage: Stage, shell: Gathered, furniture: Gathered, small: Mould) {
    this.#stage = stage;
    this.#light = stage.light;
    // The front opens to the street, so the light of the room gives way within the thickness of that wall.
    this.place = new Place('shop', {
      low: [DARK_LEFT - 0.9, -2.5, BACK - 1], high: [RIGHT + 1, SHOP.ceiling + 1, DOOR + FRONT], fade: 0.3,
      opening: { left: SHOP.door.from, right: SHOP.door.to, bottom: 0, top: 0.02, z: DOOR + FRONT },
      mirrorAt: [-0.3, 1.5, -1], mirrorBox: [[LEFT, 0, BACK], [RIGHT, SHOP.ceiling, DOOR]],
    }, roughLight());
    stage.room = this.place;

    const front = { low: [SHOP.door.from, 0, DOOR], high: [SHOP.door.to, SHOP.door.high, DOOR + FRONT] } as const;
    const out = (between: RegionName): Opening => ({ between: [between, 'street'], ...front });
    this.#door = [out('shop')];
    this.regions = new Regions([
      { name: 'shop', low: [DARK_LEFT - 0.3, -2, BACK - 0.3], high: [RIGHT + 0.3, SHOP.ceiling + 0.3, DOOR + FRONT] },
      { name: 'dark', low: [DARK_LEFT - 0.3, -2, DARK_BACK], high: [LEFT, SHOP.ceiling + 0.3, DOOR] },
      { name: 'loft', low: [LEFT, SHOP.loft.floor, BACK - 0.3], high: [RIGHT, SHOP.ceiling + 0.3, SHOP.loft.to] },
      { name: 'street', low: [-90, -1, DOOR], high: [90, 60, 90] },
    ], [
      ...this.#door,
      { between: ['shop', 'dark'], low: [LEFT - 0.1, 0, DARK_BACK], high: [LEFT + 0.1, 3.45, DOOR] },
      { between: ['shop', 'loft'], low: [LEFT, SHOP.loft.floor, SHOP.loft.to - 0.05], high: [RIGHT, SHOP.ceiling, SHOP.loft.to + 0.05] },
    ]);
    stage.regions = this.regions;

    [this.building, this.things, this.small] = [shell.model, furniture.model, small.make()];
    this.small.bundle([...APART, ...Object.keys(ELSEWHERE).filter((name) => this.small.has(name))]);
    for (const { groups } of [shell, furniture]) {
      for (const [region, bunch] of groups) this.#put(region as RegionName, bunch);
    }
    this.#bunches = [shell, furniture].flatMap(({ groups }) => [...groups.values()]);

    this.shutter = new Shutter(this.building);
    this.#lamps = new Map(LAMP_NAMES.map((name) => {
      const mesh = [this.building, this.things, this.small].find((model) => model.has(name))!.meshOf(name) as Lamp['mesh'];
      mesh.material = stage.materials.set();
      return [name, { mesh, other: false }];
    }));
    for (const model of [this.building, this.things, this.small]) {
      stage.join(model, { still: true, mirrored: true });
      for (const child of model.children) this.regions.put(ELSEWHERE[child.name] ?? 'shop', child);
      model.traverse((child) => {
        if (child.name.startsWith('door:') || 'slide' in child.userData) this.moves(child);
      });
    }
    for (const name of PANES) this.building.meshOf(name)?.layers.enable(SUNLIT);
  }

  /** A node, whichever pack it is in. */
  find(name: string): Object3D {
    return [this.building, this.things, this.small].find((model) => model.has(name))!.find(name);
  }

  #put(region: RegionName, bunch: Bunch): void {
    this.#stage.join(bunch, { still: true, mirrored: true });
    this.regions.put(region, bunch);
  }

  /** From now on its shadow is drawn anew in every frame. */
  moves(object: Object3D): void {
    const { parent } = object;
    this.#stage.join(object);
    parent?.add(object);
  }

  // ---- Light

  /** The shutter, from 0 to 1. */
  get open(): number {
    return this.shutter.open;
  }

  set open(share: number) {
    if (share === this.shutter.open) return;
    this.shutter.open = share;
    const { gap } = this.shutter;
    this.place.opening!.top = Math.max(0.02, Math.min(SHOP.door.high, gap));
    for (const door of this.#door) door.shut = gap < 0.02;
    (this.#door[0]!.high as unknown as number[])[1] = Math.min(SHOP.door.high, gap);
    if (Math.abs(gap - this.#notch) >= NOTCH || share === 0) this.#shine();
  }

  /** What the clock and the sky say. */
  set lit(light: Daylight) {
    this.#light = light;
    this.#shine();
  }

  burns(name: LampName): boolean {
    return this.#usual(name) !== this.#lamps.get(name)!.other;
  }

  #usual(name: LampName): boolean {
    return isDark(this.#light) && !SELDOM.has(name);
  }

  switch(name: LampName, on = !this.burns(name)): void {
    this.#lamps.get(name)!.other = on !== this.#usual(name);
    this.#shine();
  }

  /** Lamps that somebody has switched the other way than the hour would have them. */
  get others(): LampName[] {
    return LAMP_NAMES.filter((name) => this.#lamps.get(name)!.other);
  }

  set others(names: readonly LampName[]) {
    for (const [name, lamp] of this.#lamps) lamp.other = names.includes(name);
    this.#shine();
  }

  /** What all lamps of a kind give together. By day nobody sees much of it. */
  #strength(part: 'tubes' | 'fire'): number {
    return Math.max(this.#light.inside[part].strength, BY_DAY[part]);
  }

  /** The hour, as much of it as gets in under the shutter, and the lamps that burn. */
  #shine(): void {
    const { inside, exposure } = this.#light;
    const { tubes, fire } = inside;
    this.#notch = this.shutter.gap;
    const gap = Math.min(1, this.#notch / SHOP.door.high);
    const [door, bounce] = [inside.door.strength * (ABOVE + (1 - ABOVE) * gap ** 0.7), inside.bounce.strength * (0.03 + 0.97 * gap)];
    const share = { tubes: 0, fire: 0 };
    const many = { tubes: 0, fire: 0 };
    for (const [name, { mesh }] of this.#lamps) {
      const [part, bright] = LAMPS[name];
      if (!SELDOM.has(name)) many[part]++;
      const strength = this.#strength(part);
      const on = this.burns(name);
      if (on) share[part] += strength;
      mesh.material.glow = on ? bright / exposure.inside : 0;
    }
    const night = isDark(this.#light) ? 1 - Math.min(1, share.tubes / many.tubes / this.#strength('tubes') + share.fire / many.fire / this.#strength('fire')) : 0;
    this.#stage.light = {
      ...this.#light, exposure: { ...exposure, inside: exposure.inside + (DARKEST - exposure.inside) * night },
      inside: {
        door: { ...inside.door, strength: door }, bounce: { ...inside.bounce, strength: bounce },
        tubes: { ...tubes, strength: share.tubes / many.tubes }, fire: { ...fire, strength: share.fire / many.fire },
      },
    };
  }

  // ---- Every frame

  refine(): void {
    const { camera, quality, renderer } = this.#stage;
    const { height } = renderer.domElement;
    for (const model of [this.building, this.things, this.small]) model.refine(camera, height, quality);
    const sight = new Sight(camera, height, quality);
    for (const bunch of this.#bunches) bunch.refine(sight);
  }
}
