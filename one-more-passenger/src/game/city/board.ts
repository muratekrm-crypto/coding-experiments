import type { Command, Game, Refusal } from '../../core/index.ts';
import { approach } from '../../engine/spring.ts';
import type { GameApp } from '../../engine/app.ts';
import { InkBatch } from '../../render/ink.ts';
import { CityMap, MAP_KEY, OutsidePlate } from '../../ui/map.ts';
import type { Hud } from '../../ui/index.ts';
import type { Sound } from '../sound.ts';
import type { Spot } from '../stage.ts';

/** Seconds on the road until the map unfolds. */
const FARES = 1.9;

/** The map of the city, and the plate it folds into: who is still out there. */
export class Board {
  map: CityMap | null = null;
  private plate: OutsidePlate | null = null;
  private corner: InkBatch | null = null;
  private time = 0;
  private road = 0;
  /** The district that has just been left. */
  private gone: string | null = null;
  /** 0..1: the plate has come into the picture. It is about the street, and out there it hangs. */
  shown = 1;
  wanted = true;
  /** Say this instead of the true number; null = the true one. */
  count: number | null = null;
  /** 0..1: it is held up in the middle of the picture. */
  centre = 0;

  constructor(private readonly app: GameApp, private readonly hud: Hud, private readonly sound: Sound, private readonly give: (c: Command) => Refusal | null) {}

  /** Hang it up. `patient` = it is painted bit by bit, a little in every frame. */
  open(patient: boolean): void {
    if (this.map) return;
    const { app, sound, give } = this;
    const says = {
      unfold: () => sound.play('umbrella', { x: 960, gain: -4 }), fold: () => sound.play('flap', { x: 960, gain: -4 }), light: () => sound.play('hover', { x: 960 }),
      pick: () => sound.play('press', { down: true, x: 960, gain: 3 }), no: () => sound.play('cannotAfford', { x: 960 }), stamp: () => sound.play('stamp', { x: 960 } as never),
    };
    const map = (this.map = new CityMap(app, { go: (district) => give({ type: 'go', district }), rush: () => give({ type: 'rush' }), sound: (what) => void says[what]() }, { patient }));
    this.plate = new OutsidePlate();
    this.corner = new InkBatch(map.art.source, 'plate');
    // Over the signs, under the hand.
    app.hud.addChildAt(this.corner.view, app.hud.getChildIndex(this.hud.view));
    app.hud.addChildAt(map.view, app.hud.getChildIndex(this.hud.view) + 1);
  }
  /** It goes on from here: whoever was choosing has the map open. */
  reset(game: Game): void {
    this.gone = null;
    this.road = game.city?.choosing != null ? game.bus.since : 0;
  }
  close(): void {
    this.gone = null;
    // (The plate in the corner is printed from the map's own sheet, so it goes first.)
    this.corner?.destroy();
    this.map?.destroy();
    this.map = this.plate = this.corner = null;
  }

  emptied(district: string): void {
    [this.gone, this.road] = [district, 0];
  }
  get ready(): boolean {
    return this.map?.ready ?? false;
  }
  /** Act IV has not begun yet: it is there, and nobody sees it. */
  rest(): void {
    this.map?.update(0, null);
    if (this.corner) this.corner.view.visible = false;
  }
  get isOpen(): boolean {
    return this.map?.isOpen ?? false;
  }
  over(x: number, y: number): boolean {
    return this.shown > 0.5 && (this.plate?.over(x, y) ?? false);
  }
  move(x: number, y: number): boolean {
    if (this.plate) this.plate.hot = !this.isOpen && this.over(x, y);
    this.map?.move(x, y);
    return this.isOpen || (this.plate?.hot ?? false);
  }
  /** True: the press was for the map, or for the plate. */
  down(x: number, y: number): boolean {
    if (this.map?.down(x, y)) return true;
    if (!this.over(x, y)) return false;
    this.map?.toggle();
    return true;
  }
  key(code: string): boolean {
    if (!this.map) return false;
    if (this.map.key(code)) return true;
    if (code !== MAP_KEY) return false;
    this.map.toggle();
    return true;
  }

  /** `calm` = a frame in which painting may take a little longer. */
  frame(dt: number, game: Game): void {
    const { map, plate, corner, app, hud } = this;
    this.time += dt;
    this.shown = approach(this.shown, this.wanted ? 1 : 0, 0.07, dt);
    if (!map || !plate || !corner) return;
    const { city } = game;
    // First the fares fall into the purse, and one sees them do it.
    this.road = this.gone !== null || city?.choosing != null ? this.road + dt : 0;
    if (this.gone !== null && this.road >= FARES) {
      map.emptied(this.gone);
      this.gone = null;
    }
    map.update(dt, city && this.road > 0 && this.road < FARES ? { ...city, choosing: null } : city);
    corner.view.visible = city !== null && map.ready && this.shown > 0.01;
    if (!city || !corner.view.visible) return;
    const v = app.visible;
    const c = this.centre;
    const s = hud.scale;
    plate.at.scale = s * (1 + 1.3 * c);
    plate.at.x = v.x + 176 * s + (v.width / 2 - 176 * s) * c;
    plate.at.y = v.y + 74 * s + (v.height * 0.56 - 74 * s) * c - (200 + 700 * c) * s * (1 - this.shown);
    plate.key = c < 0.02;
    plate.update(dt, this.count === null ? city : { ...city, outside: this.count });
    corner.begin();
    plate.draw(corner, map.art, city);
    corner.end(this.time);
  }

  /** Where a district is on the screen, for a real mouse in a test. */
  state(): Record<string, unknown> | null {
    return this.map && { ...this.map.state(), open: this.isOpen, ready: this.map.ready, plate: { ...(this.plate!.at as Spot) } };
  }
}
