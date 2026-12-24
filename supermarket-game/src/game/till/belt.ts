/** What lies on the belt, and the belt itself. The simulation says ten times a second where everything is; here it moves smoothly. */
import { Matrix4, Vector3 } from 'three';
import type { ProductId } from '../../data/types';
import type { Solid } from '../../render/solids/solids';
import type { TillState } from '../../sim/state/tills';
import type { EventOf } from '../../sim/types';
import type { Desk } from './desk';
import { createMover } from './mover';
import type { NewWare, Ware } from './ware';

export interface Belt {
  readonly wares: ReadonlyMap<number, Ware>;
  /** Something has been laid down. */
  lay(event: EventOf<'till.laid'>): void;
  /** It goes away from here: into the bag, or back to a shelf. */
  take(id: number): Ware | null;
  /** Back to its place on it, from wherever it is. */
  fetch(ware: Ware): void;
  /** The bar between the goods of two customers comes and goes. */
  divide(isThere: boolean): void;
  tick(till: TillState): void;
  /** All of it as it is in the state, without a movement. */
  reset(till: TillState): void;
  frame(dt: number, alpha: number): void;
  remove(): void;
}

/** Seconds until something lies on the belt as it should, once the hand of the customer lets go of it, and for every metre that an arm was too short; and if nobody sees that hand, the metres that it comes down, and the seconds. */
const SETTLES = 0.12;
const PUSHED = 0.4;
const DROPS = 0.018;
const FALLS = 0.09;
/** Seconds back from the scale. */
const COMES_BACK = 0.3;
/** The bar when nobody needs it: beside the belt, on the side of the customers. */
const BESIDE = { x: -0.86, y: 0.9205, z: 0.115 };
const BAR = { comes: 0.34, goes: 0.4, high: 0.09 };
/** Metres from one mark on the belt to the next: as far as the model can slide it. */
const MARKS = 0.1;

/** `letGo`: the hand of a customer gives such a package away, the one nearest to the place in there, and that becomes where it was. False if they cannot be seen. */
export function createBelt(desk: Desk, makeWare: (ware: NewWare) => Ware, divider: Solid, letGo: (customer: number, product: ProductId, into: Matrix4) => boolean): Belt {
  const { belt } = desk.spec;
  const wares = new Map<number, Ware>();
  const bar = createMover((place) => divider.moveTo(place));
  const run = { was: 0, now: 0 };
  const cut = { was: 0, now: 0, isThere: false };
  const matrix = new Matrix4();
  const [from, to] = [new Vector3(), new Vector3()];
  let part = 0;

  const whereIs = ({ was, now }: Pick<Ware, 'was' | 'now'>) => was + (now - was) * part;
  // Its front looks at whoever serves.
  const placeOf = (ware: Ware, into: Matrix4) => desk.lay(belt.x - whereIs(ware), belt.y, belt.z + ware.side, Math.PI + ware.turn, into);
  const placeOfBar = (into: Matrix4) => desk.lay(belt.x - whereIs(cut), belt.y, belt.z, Math.PI / 2, into);
  const beside = (into: Matrix4) => desk.lay(BESIDE.x, BESIDE.y, BESIDE.z, 0, into);

  function add(what: NewWare): Ware {
    const ware = makeWare(what);
    wares.set(ware.id, ware);
    return ware;
  }

  return {
    wares,
    lay({ unit: id, product, customer, place: { at, side }, after }) {
      const ware = add({ id, product, customer, at, side });
      placeOf(ware, matrix);
      if (letGo(customer, product, matrix)) {
        // It is all but there, and lies as the hand has left it. A child is not that tall, and pushes it.
        ware.mover.put(matrix);
        const short = from.setFromMatrixPosition(matrix).distanceTo(to.setFromMatrixPosition(placeOf(ware, matrix)));
        ware.mover.go({ to: (into) => placeOf(ware, into), seconds: SETTLES + PUSHED * short });
        return;
      }
      matrix.elements[13] = (matrix.elements[13] as number) + DROPS * (1 + after * 4);
      ware.mover.put(matrix);
      ware.mover.go({ to: (into) => placeOf(ware, into), after: after * 0.6, seconds: FALLS, falls: true });
    },
    take(id) {
      const ware = wares.get(id) ?? null;
      wares.delete(id);
      return ware;
    },
    fetch(ware) {
      ware.mover.go({ to: (into) => placeOf(ware, into), seconds: COMES_BACK, high: 0.08 });
    },
    divide(isThere) {
      if (cut.isThere === isThere) return;
      cut.isThere = isThere;
      if (isThere) bar.go({ to: placeOfBar, seconds: BAR.comes, high: BAR.high });
      else bar.go({ to: beside, seconds: BAR.goes, high: BAR.high });
    },
    tick(till) {
      [run.was, run.now] = [run.now, till.run];
      if (till.divider !== null) [cut.was, cut.now] = [cut.isThere ? cut.now : till.divider, till.divider];
      for (const { id, at, unwanted } of till.belt) {
        const ware = wares.get(id);
        if (ware) Object.assign(ware, { was: ware.now, now: at, isUnwanted: unwanted });
      }
    },
    reset(till) {
      for (const { unit } of wares.values()) unit.remove();
      wares.clear();
      for (const { id, unit: { product }, customer, at, side, unwanted } of till.belt) add({ id, product, customer, at, side, isUnwanted: unwanted });
      run.was = run.now = till.run;
      cut.isThere = till.divider !== null;
      cut.was = cut.now = till.divider ?? 0;
      bar.put(cut.isThere ? placeOfBar(matrix) : beside(matrix));
      for (const ware of wares.values()) ware.mover.put(placeOf(ware, matrix));
    },
    frame(dt, alpha) {
      part = alpha;
      desk.solid.move('belt', whereIs(run) % MARKS);
      for (const ware of wares.values()) {
        const at = whereIs(ware);
        if (ware.mover.isMoving) ware.mover.frame(dt);
        else if (at !== ware.drawn && !ware.isOnScale) ware.mover.put(placeOf(ware, matrix));
        ware.drawn = at;
      }
      if (bar.isMoving) bar.frame(dt);
      else if (cut.isThere) bar.put(placeOfBar(matrix));
    },
    remove() {
      for (const { unit } of wares.values()) unit.remove();
      wares.clear();
      divider.remove();
    },
  };
}
