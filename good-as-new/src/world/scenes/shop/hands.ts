/**
 * Your two hands, on whatever car stands in the bay. What they can do is in `src/hands/`. Here they are only told
 * which car that is, that one leans in where a bonnet is up, and where the trolley stands meanwhile.
 *
 * What a hand does is a command to the rules, and it wants the answer at once. So hands hear the news first, and
 * `heard` hands it on to everybody else.
 */
import { Box3, Matrix4, Vector3 } from 'three';
import { loadModel } from '../../../hands/model.ts';
import { equip } from '../../../hands/verbs/all.ts';
import type { Parts } from '../../../hands/verbs/pull.ts';
import { CarRules } from '../../../hands/verbs/rules.ts';
import { Senses } from '../../../hands/verbs/senses.ts';
import { BESIDE, Verbs } from '../../../hands/verbs/verbs.ts';
import type { GameEvent } from '../../../sim/index.ts';
import type { Dock } from '../../camera/docks.ts';
import { sparing } from '../../fx/sparse.ts';
import type { Mould } from '../../render/model.ts';
import { Trolley } from '../../shop/trolley.ts';
import type { Shop } from '../shop.ts';
import type { Car } from './cars.ts';
import { Lid, NOSE } from './lid.ts';
import { WINDOW } from './window.ts';

/** Where an engine is under a bonnet, seen from the car. */
const ENGINE = new Box3(new Vector3(-0.62, 0.35, -1.88), new Vector3(0.62, 0.93, -0.74));
/** The driver's window is one step further than the wing beside it, or than the front of a car whose bonnet is down. */
const [WING, SHUT] = ['bay_left', [{ ...NOSE, right: WINDOW.id }, { ...WINDOW, left: NOSE.id }]] as const;
const LEFT_OF: Dock = { ...WINDOW, left: WING };
const BY_IT = new Matrix4().makeTranslation(0, 0, BESIDE);

/** What these hands have learned, and what they had in them. */
export interface KeptHands {
  readonly kinds: Readonly<Record<string, number>>;
  readonly done: number;
  readonly known: number;
}

/** As far as a bonnet is open when its sheet comes down on whatever stands under it. */
const COVERS = 0.1;
/** What lies on the sheet is as thick as a hand takes it to be, and a little of that is in the sheet, in m. */
const IN_IT = 0.05;

export class Hands {
  readonly verbs: Verbs;
  /** For whoever brings a new one in its box, or takes an old one away. */
  readonly parts: Parts;
  /** What they find out with: fingers, the rod, the bottles, the key. */
  readonly senses: Senses;
  readonly lid: Lid;
  readonly #shop: Shop;
  readonly #trolley: Trolley;
  #on: Car | null = null;
  #said: GameEvent[] = [];
  #takeDown = (): void => {};

  static async load(shop: Shop, base: string): Promise<Hands> {
    const packs = Promise.all(['hands', 'hand_first', 'tools'].map((name) => loadModel(`${base}assets/packs/${name}.wasm`)));
    const [[hands, things, tools], shelf] = await Promise.all([packs, shop.models.load('tools'), sparing]);
    return new Hands(shop, { hands: hands!, things: things!, tools: tools! }, shelf);
  }

  private constructor(shop: Shop, packs: ConstructorParameters<typeof Verbs>[0]['packs'], shelf: Mould) {
    this.#shop = shop;
    const { stage, sound, player, foley, cars, room, ground } = shop;
    const rules = new CarRules(shop.game, '', (event) => { this.#said.push(event); });
    this.verbs = new Verbs({ stage, player, foley, rules, packs, models: cars.models, view: null });
    this.parts = equip(this.verbs);
    // Whatever else they learn joins them here.
    this.senses = new Senses({ verbs: this.verbs, stage, tools: packs.tools, shelf, graph: sound });
    // Nobody takes a bottle down on the rail through the wing over it: there dish and cloth are meant, or a bolt.
    const { kit } = this.senses;
    const under = kit.under.bind(kit);
    kit.under = (ray, homes) => {
      const piece = under(ray, homes);
      const reach = (piece?.under(ray) ?? 0) - IN_IT;
      return reach > 0 && this.verbs.bench.tris.cast(ray.origin, ray.direction, reach) !== null ? null : piece;
    };
    this.#trolley = new Trolley(room, ground, stage.camera);
    this.lid = new Lid(this.verbs, this.parts, this.#trolley);
    this.#meets(null);
  }

  /** The car they are on. */
  get on(): Car | null {
    return this.#on;
  }

  /** A tool sits on a bolt and nobody pulls, or somebody does. */
  get pull(): 'waits' | 'pulls' | null {
    const { task, load } = this.verbs.work;
    if (task?.phase === 'swing') return 'pulls';
    return task?.phase === 'on' && this.#shop.player.gestures.busy && Math.abs(load) < 0.25 ? 'waits' : null;
  }

  /** Another car, another game, or nobody. Whoever leans in there straightens up. */
  #meets(car: Car | null): void {
    const { verbs } = this;
    const { player, things, game } = this.#shop;
    player.leave();
    this.#takeDown();
    this.#on = car;
    verbs.rules.game = game;
    if (car === null) verbs.on(null);
    else {
      verbs.on(car.view, car.id);
      this.#takeDown = things.add({
        name: 'engine', box: ENGINE, on: car.view.root,
        ready: () => this.lid.open && player.rig.dock === null,
        use: (ray) => {
          const at = ray.intersectBox(ENGINE.clone().applyMatrix4(car.view.root.matrixWorld), new Vector3());
          if (at !== null) player.lean({ point: at, lean: true });
        },
      });
    }
    this.lid.meets(car?.view ?? null);
    this.#leans();
  }

  /** One leans in where the bonnet is up, or before one that is down, and at the window of the driver in any case. */
  #leans(): void {
    const { player } = this.#shop;
    if (this.#on === null) player.docks = [];
    else if (!this.lid.open) player.docks = SHUT;
    else player.docks = [...this.verbs.docks.map((dock) => (dock.id === WING ? { ...dock, right: WINDOW.id } : dock)), LEFT_OF];
  }

  /** Before the cars change: nobody has anything of one that isn't there any more. */
  forget(): void {
    this.#meets(null);
    this.#said = [];
  }

  /** Everything as it is now: a game has begun, or an old one was opened. */
  recall(): void {
    this.#meets(this.#rests);
    this.#trolley.at(this.#beside, true);
  }

  /** What stands in the bay on its own wheels and isn't going anywhere. */
  get #rests(): Car | null {
    const { bay } = this.#shop.cars;
    return bay !== null && bay.rolls.going === null && !bay.rolls.goes ? bay : null;
  }

  get #beside(): Matrix4 {
    return this.verbs.surface('floor').clone().multiply(BY_IT);
  }

  // ---- Every frame

  /** Right after legs and head. */
  frame(dt: number): void {
    this.verbs.frame(dt);
  }

  /** Before the rules go on. */
  step(dt: number): void {
    const rests = this.#rests;
    if (rests !== this.#on) this.#meets(rests);
    this.lid.step(dt);
    this.#leans();
    this.verbs.step(dt);
    // Whoever goes round the car sees nothing of what goes with them, as with dish and cloth.
    const { dock, way } = this.#shop.player.rig;
    this.#trolley.at(this.#beside, dock !== null && way !== null);
  }

  /** What the rules have said while the hands worked. */
  heard(): GameEvent[] {
    return this.#said.splice(0);
  }

  /** On top of what the car looks like by itself, and with what it sounds like by now. */
  show(): void {
    this.verbs.show();
    if (this.#on === null) return;
    this.senses.hear(this.#on.signals);
    // Bottles and rod have no place on a bonnet that is shut, and none that goes through its sheet.
    const under = this.#on.view.isOpen('bonnet') < COVERS;
    for (const { object, held } of this.senses.kit.pieces.values()) object.visible = held || !under;
  }

  /** What scripts can point at. */
  point(name: string): Vector3 | null {
    return this.verbs.work.here ? this.verbs.point(name) : null;
  }

  // ---- Saves

  get kept(): KeptHands {
    const { kinds, done } = this.verbs.work;
    return { kinds: Object.fromEntries(kinds), done, known: this.parts.known };
  }

  set kept({ kinds = {}, done = 0, known = 0 }: Partial<KeptHands>) {
    const { work } = this.verbs;
    work.kinds.clear();
    for (const [kind, much] of Object.entries(kinds)) work.kinds.set(kind as never, much);
    [work.done, this.parts.known] = [done, known];
  }
}
